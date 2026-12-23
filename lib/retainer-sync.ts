import "server-only";
import type { Prisma } from "@/lib/generated/prisma/client";

/**
 * Two-way sync: if this payment is linked to a Finance invoice, mirror its
 * status and paid date there.
 */
export async function mirrorPaymentToInvoice(
  db: Prisma.TransactionClient,
  payment: { referenceNumber: string; status: string; paidDate: Date | null }
): Promise<void> {
  const invoiceNumber = payment.referenceNumber.trim();
  if (!invoiceNumber) return;
  const linked = await db.invoice.findFirst({
    where: { invoiceNumber: { equals: invoiceNumber, mode: "insensitive" } },
    select: { id: true },
  });
  if (!linked) return;
  const paid = payment.status === "paid";
  await db.invoice.update({
    where: { id: linked.id },
    data: {
      status: paid ? "Paid" : "Unpaid",
      paidAt: paid ? (payment.paidDate ?? new Date()) : null,
    },
  });
}
