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
      name?: string;
      description?: string;
      color?: string;
      kind?: "client" | "internal" | "custom";
      retainerAmount?: number;
      retainerCurrency?: string;
      retainerDueDay?: number;
      retainerCycle?: "monthly" | "quarterly" | "yearly";
    } = {};

    if (typeof body.name === "string" && body.name.trim()) {
      data.name = body.name.trim();
    }
    if (typeof body.description === "string") {
      data.description = body.description.trim();
    }
    if (typeof body.color === "string" && body.color.trim()) {
      data.color = body.color.trim();
    }
    if (
      body.kind === "client" ||
      body.kind === "internal" ||
      body.kind === "custom"
    ) {
      data.kind = body.kind;
    }
    if (body.retainerAmount !== undefined) {
      data.retainerAmount = Math.max(0, Math.round(Number(body.retainerAmount) || 0));
    }
    if (typeof body.retainerCurrency === "string" && body.retainerCurrency.trim()) {
      data.retainerCurrency = body.retainerCurrency.trim().toUpperCase();
    }
    if (body.retainerDueDay !== undefined) {
      data.retainerDueDay = Math.max(
        1,
        Math.min(31, Math.round(Number(body.retainerDueDay) || 1))
      );
    }
    if (
      body.retainerCycle === "monthly" ||
      body.retainerCycle === "quarterly" ||
      body.retainerCycle === "yearly"
    ) {
      data.retainerCycle = body.retainerCycle;
    }

    const updated = await prisma.collection.update({ where: { id }, data });
    return NextResponse.json({
      id: updated.id,
      name: updated.name,
      description: updated.description,
      color: updated.color,
      kind: updated.kind,
      retainerAmount: updated.retainerAmount,
      retainerCurrency: updated.retainerCurrency,
      retainerDueDay: updated.retainerDueDay,
      retainerCycle: updated.retainerCycle,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    });
  } catch (error) {
    console.error("PATCH /api/workspace/collections/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to update collection" },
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
    await prisma.collection.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/workspace/collections/[id] failed:", error);
    return NextResponse.json(
      { error: "Failed to delete collection" },
      { status: 500 }
    );
  }
}
