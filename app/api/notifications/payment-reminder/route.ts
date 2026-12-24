import { NextResponse, type NextRequest } from "next/server";
import { logAudit } from "@/lib/audit";
import { authorize } from "@/lib/auth/guard";
import type { ReminderInvoice } from "@/lib/email-templates";
import { cleanText, isEmail, LIMITS, todayIST } from "@/lib/portal";
import { fail, readBody, reply, withinRateLimit } from "@/lib/portal-auth";
import { emailEnabled, findClientPortal, sendPaymentReminder } from "@/lib/portal-notify";
import { prisma } from "@/lib/prisma";

/** Who a reminder or receipt for this client would go to. */
export async function GET(request: NextRequest) {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;
  const portal = await findClientPortal(
    cleanText(request.nextUrl.searchParams.get("client"), 200)
  );
  return reply({ email: portal?.clientEmail ?? "", emailEnabled: emailEnabled() });
}

const ids = (value: unknown) =>
  Array.isArray(value) ? value.filter((v) => typeof v === "string").slice(0, 100) : [];

function daysOverdue(due: Date | null): number {
  if (!due) return 0;
  const days = (Date.parse(todayIST()) - Date.parse(due.toISOString().slice(0, 10))) / 86_400_000;
  return Math.max(0, Math.round(days));
}

/**
 * Emails one client about what they owe: invoices from Finance (`invoiceIds`) or
 * retainer payments (`retainerPaymentIds`), which need not have an invoice.
 */
export async function POST(request: NextRequest) {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;
  try {
    const body = await readBody(request);
    const client = cleanText(body.client, 200);
    const invoiceIds = ids(body.invoiceIds);
    const paymentIds = ids(body.retainerPaymentIds);
    if (!client || invoiceIds.length + paymentIds.length === 0) {
      return fail(400, "Choose at least one unpaid invoice.");
    }
    if (!emailEnabled()) return fail(400, "Email is not set up yet.");

    const [portal, invoices, payments] = await Promise.all([
      findClientPortal(client),
      prisma.invoice.findMany({
        where: { id: { in: invoiceIds }, status: "Unpaid" },
        orderBy: { issuedAt: "asc" },
      }),
      prisma.retainerPayment.findMany({
        where: { id: { in: paymentIds }, status: { in: ["pending", "overdue"] } },
        include: { collection: { select: { name: true } } },
        orderBy: { dueDate: "asc" },
      }),
    ]);
    // One client must never see what another one owes
    const same = (name: string) => name.trim().toLowerCase() === client.toLowerCase();
    if (
      invoices.length + payments.length !== new Set([...invoiceIds, ...paymentIds]).size ||
      !invoices.every((i) => same(i.client)) ||
      !payments.every((p) => same(p.collection.name))
    ) {
      return fail(409, "Some of these are already paid or have changed. Reload and try again.");
    }
    const currencies = new Set([...invoices.map(() => "INR"), ...payments.map((p) => p.currency)]);
    if (currencies.size > 1) return fail(400, "Send one reminder for each currency.");

    const to = cleanText(body.toEmail, 200) || portal?.clientEmail || "";
    if (!isEmail(to)) return fail(400, "Please enter the client's email address.");
    if (!(await withinRateLimit("payment-reminder", 60))) {
      return fail(429, "Too many reminders. Please try again in an hour.");
    }

    const lines: ReminderInvoice[] = [
      ...invoices.map((i) => ({
        invoiceNumber: i.invoiceNumber,
        description: i.description,
        amount: i.amount,
        dueDate: i.dueAt?.toISOString() ?? null,
        daysOverdue: daysOverdue(i.dueAt),
      })),
      ...payments.map((p) => ({
        invoiceNumber: p.referenceNumber || "Retainer",
        description: p.notes,
        amount: p.amount,
        dueDate: p.dueDate.toISOString(),
        daysOverdue: daysOverdue(p.dueDate),
      })),
    ];
    const sent = await sendPaymentReminder({
      to,
      client,
      portal,
      invoices: lines,
      currency: [...currencies][0],
      note: cleanText(body.customNote, LIMITS.reason),
      origin: request.nextUrl.origin,
    });
    if (!sent) return fail(502, "The email could not be sent. Please try again.");
    await logAudit(auth.userId, "payment.reminder.sent", { client, count: lines.length });
    return reply({ ok: true, to });
  } catch (error) {
    console.error("Payment reminder failed:", error);
    return fail(500, "Something went wrong. Please try again.");
  }
}
