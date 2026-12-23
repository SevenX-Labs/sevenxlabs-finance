import { cleanText, PAYMENT_METHODS, pick } from "@/lib/portal";
import {
  clientRoute,
  fail,
  logPortalActivity,
  readBody,
  reply,
  tooMany,
  withinRateLimit,
} from "@/lib/portal-auth";
import { acceptUpload } from "@/lib/portal-files";
import { prisma } from "@/lib/prisma";

export const GET = clientRoute(["showPayments"], async (portal) =>
  reply(
    await prisma.portalPaymentSubmission.findMany({
      where: { portalId: portal.id },
      orderBy: { submittedAt: "desc" },
      select: {
        id: true,
        amount: true,
        currency: true,
        paymentMethod: true,
        transactionId: true,
        status: true,
        rejectionReason: true,
        submittedAt: true,
      },
    })
  )
);

export const POST = clientRoute(
  ["showPayments", "showPayButton"],
  async (portal, request) => {
    const body = await readBody(request);
    const paymentId = cleanText(body.retainerPaymentId, 60);
    const payment = await prisma.retainerPayment.findFirst({
      where: {
        id: paymentId,
        collectionId: portal.collectionId,
        status: { in: ["pending", "overdue"] },
      },
      select: {
        amount: true,
        currency: true,
        portalSubmissions: { where: { status: "pending_verification" }, take: 1 },
      },
    });
    if (!payment) return fail(404, "This payment is no longer due.");
    if (payment.portalSubmissions.length > 0) {
      return fail(409, "You have already confirmed this payment. We are verifying it.");
    }
    if (!(await withinRateLimit(`${portal.id}:payment`, 5))) return tooMany();

    const file = body.screenshot
      ? await acceptUpload(portal, "payments", body.screenshot)
      : null;
    if (file === undefined) return fail(400, "That screenshot could not be used. Try another one.");

    // The amount is what we asked for, not what the browser says was paid
    const { amount, currency } = payment;
    const { id } = await prisma.portalPaymentSubmission.create({
      data: {
        portalId: portal.id,
        retainerPaymentId: paymentId,
        amount,
        currency,
        paymentMethod: pick(PAYMENT_METHODS, body.paymentMethod) ?? "upi",
        transactionId: cleanText(body.transactionId, 100),
        screenshotPath: file?.path,
      },
    });
    await logPortalActivity(portal.id, "submitted_payment", { amount, currency });
    return reply({ id }, 201);
  }
);
