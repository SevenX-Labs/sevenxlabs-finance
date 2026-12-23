import { NextRequest, NextResponse } from "next/server";
import { authorize } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;

  try {
    const { id } = await context.params;
    const body = await request.json();
    const data: {
      amount?: number;
      currency?: string;
      dueDate?: Date;
      paidDate?: Date | null;
      status?: "pending" | "paid" | "overdue" | "partial";
      paymentMethod?: string;
      referenceNumber?: string;
      notes?: string;
    } = {};

    if (body.amount !== undefined) {
      data.amount = Math.max(0, Math.round(Number(body.amount) || 0));
    }
    if (typeof body.currency === "string" && body.currency.trim()) {
      data.currency = body.currency.trim().toUpperCase();
    }
    if (body.dueDate) {
      data.dueDate = new Date(`${String(body.dueDate).slice(0, 10)}T12:00:00Z`);
    }
    if (body.paidDate !== undefined) {
      data.paidDate = body.paidDate
        ? new Date(`${String(body.paidDate).slice(0, 10)}T12:00:00Z`)
        : null;
    }
    if (
      body.status === "pending" ||
      body.status === "paid" ||
      body.status === "overdue" ||
      body.status === "partial"
    ) {
      data.status = body.status;
    }
    if (typeof body.paymentMethod === "string") {
      data.paymentMethod = body.paymentMethod.trim();
    }
    if (typeof body.referenceNumber === "string") {
      data.referenceNumber = body.referenceNumber.trim();
    }
    if (typeof body.notes === "string") {
      data.notes = body.notes.trim();
    }

    const updated = await prisma.retainerPayment.update({
      where: { id },
      data,
    });

    // Two-way sync: if this payment is linked to a Finance Invoice, mirror status & paidDate
    if (updated.referenceNumber.trim()) {
      const linkedInv = await prisma.invoice.findFirst({
        where: {
          invoiceNumber: {
            equals: updated.referenceNumber.trim(),
            mode: "insensitive",
          },
        },
        select: { id: true },
      });
      if (linkedInv) {
        await prisma.invoice.update({
          where: { id: linkedInv.id },
          data: {
            status: updated.status === "paid" ? "Paid" : "Unpaid",
            paidAt:
              updated.status === "paid"
                ? (updated.paidDate ?? new Date())
                : null,
          },
        });
      }
    }

    return NextResponse.json({
      id: updated.id,
      collectionId: updated.collectionId,
      amount: updated.amount,
      currency: updated.currency,
      dueDate: updated.dueDate.toISOString(),
      paidDate: updated.paidDate ? updated.paidDate.toISOString() : null,
      status: updated.status,
      paymentMethod: updated.paymentMethod,
      referenceNumber: updated.referenceNumber,
      notes: updated.notes,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    });
  } catch (error) {
    console.error("PATCH /api/workspace/retainers/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to update retainer payment" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;

  try {
    const { id } = await context.params;
    await prisma.retainerPayment.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/workspace/retainers/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to delete retainer payment" },
      { status: 500 }
    );
  }
}
