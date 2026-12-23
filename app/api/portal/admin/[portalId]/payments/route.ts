import { logAudit } from "@/lib/audit";
import { cleanText, LIMITS, todayIST } from "@/lib/portal";
import { adminRoute, fail, isUuid, readBody, reply } from "@/lib/portal-auth";
import { prisma } from "@/lib/prisma";
import { mirrorPaymentToInvoice } from "@/lib/retainer-sync";

export const GET = adminRoute(async (portal) => {
  const rows = await prisma.portalPaymentSubmission.findMany({
    where: { portalId: portal.id },
    orderBy: { submittedAt: "desc" },
    include: { retainerPayment: { select: { dueDate: true } } },
  });
  return reply(
    rows.map(({ screenshotPath, retainerPayment, ...row }) => ({
      ...row,
      hasScreenshot: screenshotPath !== null,
      dueDate: retainerPayment?.dueDate ?? null,
    }))
  );
});

export const PATCH = adminRoute(async (portal, request, auth) => {
  const body = await readBody(request);
  if (!isUuid(body.submissionId)) return fail(400, "Invalid submission.");
  const { submissionId: id, status } = body;
  if (status !== "verified" && status !== "rejected") return fail(400, "Invalid status.");
  const rejectionReason = cleanText(body.rejectionReason, LIMITS.reason);
  if (status === "rejected" && !rejectionReason) {
    return fail(400, "Please give the client a reason.");
  }

  const row = await prisma.$transaction(async (tx) => {
    const { count } = await tx.portalPaymentSubmission.updateMany({
      where: { id, portalId: portal.id, status: "pending_verification" },
      data:
        status === "verified"
          ? { status, verifiedAt: new Date() }
          : { status, rejectionReason },
    });
    if (count === 0) return null;
    const submission = await tx.portalPaymentSubmission.findUniqueOrThrow({ where: { id } });
    if (status === "verified" && submission.retainerPaymentId) {
      // Noon UTC, like every other date the retainer routes store
      const paid = await tx.retainerPayment.updateMany({
        where: { id: submission.retainerPaymentId, status: { not: "paid" } },
        data: {
          status: "paid",
          paidDate: new Date(`${todayIST()}T12:00:00Z`),
          paymentMethod: submission.paymentMethod,
        },
      });
      if (paid.count > 0) {
        await mirrorPaymentToInvoice(
          tx,
          await tx.retainerPayment.findUniqueOrThrow({
            where: { id: submission.retainerPaymentId },
          })
        );
      }
    }
    return submission;
  });
  if (!row) return fail(409, "This payment was already handled.");
  await logAudit(
    auth.userId,
    status === "verified" ? "portal.payment.verified" : "portal.payment.rejected",
    { slug: portal.slug, amount: row.amount, currency: row.currency }
  );
  return reply({ ok: true });
});
