import { NextRequest, NextResponse } from "next/server";
import { authorize } from "@/lib/auth/guard";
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
      item?: string;
      category?: string;
      type?: "business" | "assets" | "personal";
      amount?: number;
      notes?: string;
      spentAt?: Date;
    } = {};

    if (typeof body.item === "string" && body.item.trim()) {
      data.item = body.item.trim();
    }
    if (typeof body.category === "string" && body.category.trim()) {
      data.category = body.category.trim();
    }
    if (
      body.type === "business" ||
      body.type === "assets" ||
      body.type === "personal"
    ) {
      data.type = body.type;
    }
    if (body.amount !== undefined) {
      const amount = Math.round(Number(body.amount));
      if (!Number.isNaN(amount) && amount > 0) data.amount = amount;
    }
    if (typeof body.notes === "string") {
      data.notes = body.notes.trim();
    }
    if (body.spentAt) {
      data.spentAt = new Date(`${String(body.spentAt).slice(0, 10)}T12:00:00Z`);
    }

    const updated = await prisma.expense.update({
      where: { id },
      data,
    });

    return NextResponse.json({
      id: updated.id,
      date: formatShortDate(updated.spentAt),
      spentAt: updated.spentAt.toISOString(),
      item: updated.item,
      category: updated.category,
      type: updated.type,
      amount: updated.amount,
      notes: updated.notes,
    });
  } catch (error) {
    console.error("PATCH /api/expenses/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to update expense" },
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
    await prisma.expense.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/expenses/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to delete expense" },
      { status: 500 }
    );
  }
}
