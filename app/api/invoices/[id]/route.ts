import { NextRequest, NextResponse } from "next/server";
import { authorize } from "@/lib/auth/guard";
import { sendPaymentReceipt } from "@/lib/portal-notify";
import { prisma } from "@/lib/prisma";

function formatShortDate(date: Date): string {
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    timeZone: "UTC",
  });
}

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
      status?: "Paid" | "Unpaid";
      dueAt?: Date | null;
      paidAt?: Date | null;
      client?: string;
      description?: string;
      amount?: number;
      issuedAt?: Date;
    } = {};

    if (body.status === "Paid" || body.status === "Unpaid") {
      data.status = body.status;
      if (body.status === "Paid") {
        data.paidAt = body.paidAt
          ? new Date(`${String(body.paidAt).slice(0, 10)}T12:00:00Z`)
          : new Date();
      } else {
        data.paidAt = null;
      }
    }

    if (typeof body.client === "string" && body.client.trim()) {
      data.client = body.client.trim();
    }
    if (typeof body.description === "string" && body.description.trim()) {
      data.description = body.description.trim();
    }
    if (body.amount !== undefined) {
      const amount = Math.round(Number(body.amount));
      if (!Number.isNaN(amount) && amount > 0) data.amount = amount;
    }
    if (body.issuedAt) {
      data.issuedAt = new Date(`${String(body.issuedAt).slice(0, 10)}T12:00:00Z`);
    }
    if (body.dueAt !== undefined) {
      data.dueAt = body.dueAt
        ? new Date(`${String(body.dueAt).slice(0, 10)}T12:00:00Z`)
        : null;
    }

    const updated = await prisma.invoice.update({
      where: { id },
      data,
    });

    // Two-way sync: mirror status/paidDate/amount updates into linked RetainerPayment rows
    const todayStart = new Date();
    todayStart.setUTCHours(0, 0, 0, 0);
    const refDue = updated.dueAt ?? updated.issuedAt;
    await prisma.retainerPayment.updateMany({
      where: {
        referenceNumber: { equals: updated.invoiceNumber, mode: "insensitive" },
      },
      data: {
        amount: updated.amount,
        dueDate: refDue,
        paidDate: updated.paidAt,
        status:
          updated.status === "Paid"
            ? "paid"
            : refDue.getTime() < todayStart.getTime()
              ? "overdue"
              : "pending",
        notes: updated.description,
      },
    });

    const referenceDate = updated.dueAt ?? updated.issuedAt;
    const daysOutstanding =
      updated.status === "Unpaid"
        ? Math.max(
            0,
            Math.floor(
              (Date.now() - referenceDate.getTime()) / (1000 * 60 * 60 * 24)
            )
          )
        : 0;

    const receiptSent =
      body.sendReceipt === true && updated.status === "Paid"
        ? await sendPaymentReceipt({ invoiceId: id, origin: request.nextUrl.origin })
        : undefined;

    return NextResponse.json({
      receiptSent,
      id: updated.id,
      invoiceNumber: updated.invoiceNumber,
      date: formatShortDate(updated.issuedAt),
      issuedAt: updated.issuedAt.toISOString(),
      dueAt: updated.dueAt ? updated.dueAt.toISOString() : null,
      paidAt: updated.paidAt ? updated.paidAt.toISOString() : null,
      client: updated.client,
      description: updated.description,
      amount: updated.amount,
      status: updated.status,
      daysOutstanding,
    });
  } catch (error) {
    console.error("PATCH /api/invoices/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to update invoice" },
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
    await prisma.invoice.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/invoices/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to delete invoice" },
      { status: 500 }
    );
  }
}
