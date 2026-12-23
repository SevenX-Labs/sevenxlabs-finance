import { NextRequest, NextResponse } from "next/server";
import { authorize } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";

function serializePayment(p: {
  id: string;
  collectionId: string;
  amount: number;
  currency: string;
  dueDate: Date;
  paidDate: Date | null;
  status: "pending" | "paid" | "overdue" | "partial";
  paymentMethod: string;
  referenceNumber: string;
  notes: string;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: p.id,
    collectionId: p.collectionId,
    amount: p.amount,
    currency: p.currency,
    dueDate: p.dueDate.toISOString(),
    paidDate: p.paidDate ? p.paidDate.toISOString() : null,
    status: p.status,
    paymentMethod: p.paymentMethod,
    referenceNumber: p.referenceNumber,
    notes: p.notes,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

export async function GET(request: NextRequest) {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;

  try {
    const collectionId = request.nextUrl.searchParams.get("collectionId");
    const payments = await prisma.retainerPayment.findMany({
      where: collectionId ? { collectionId } : undefined,
      orderBy: { dueDate: "desc" },
    });
    return NextResponse.json(payments.map(serializePayment));
  } catch (error) {
    console.error("GET /api/workspace/retainers failed:", error);
    return NextResponse.json(
      { error: "Failed to load retainer payments" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;

  try {
    const body = await request.json();
    const collectionId = String(body.collectionId ?? "").trim();
    const amount = Math.max(0, Math.round(Number(body.amount) || 0));
    const currency = String(body.currency ?? "INR").trim().toUpperCase() || "INR";
    const status: "pending" | "paid" | "overdue" | "partial" =
      body.status === "paid" ||
      body.status === "overdue" ||
      body.status === "partial"
        ? body.status
        : "paid";
    const dueDate = body.dueDate
      ? new Date(`${String(body.dueDate).slice(0, 10)}T12:00:00Z`)
      : new Date();
    const paidDate = body.paidDate
      ? new Date(`${String(body.paidDate).slice(0, 10)}T12:00:00Z`)
      : status === "paid"
        ? new Date()
        : null;
    const paymentMethod = String(body.paymentMethod ?? "bank_transfer").trim();
    const referenceNumber = String(body.referenceNumber ?? "").trim();
    const notes = String(body.notes ?? "").trim();

    if (!collectionId || amount <= 0) {
      return NextResponse.json(
        { error: "Collection and a positive amount are required." },
        { status: 400 }
      );
    }

    const created = await prisma.retainerPayment.create({
      data: {
        collectionId,
        amount,
        currency,
        dueDate,
        paidDate,
        status,
        paymentMethod,
        referenceNumber,
        notes,
      },
    });

    return NextResponse.json(serializePayment(created), { status: 201 });
  } catch (error) {
    console.error("POST /api/workspace/retainers failed:", error);
    return NextResponse.json(
      { error: "Failed to record retainer payment" },
      { status: 500 }
    );
  }
}
