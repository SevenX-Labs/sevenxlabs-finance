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

function serializeInvoice(inv: {
  id: string;
  invoiceNumber: string;
  issuedAt: Date;
  dueAt: Date | null;
  paidAt: Date | null;
  client: string;
  description: string;
  amount: number;
  status: "Paid" | "Unpaid";
}) {
  const now = new Date();
  const referenceDate = inv.dueAt ?? inv.issuedAt;
  const daysOutstanding =
    inv.status === "Unpaid"
      ? Math.max(
          0,
          Math.floor(
            (now.getTime() - referenceDate.getTime()) / (1000 * 60 * 60 * 24)
          )
        )
      : 0;

  return {
    id: inv.id,
    invoiceNumber: inv.invoiceNumber,
    date: formatShortDate(inv.issuedAt),
    issuedAt: inv.issuedAt.toISOString(),
    dueAt: inv.dueAt ? inv.dueAt.toISOString() : null,
    paidAt: inv.paidAt ? inv.paidAt.toISOString() : null,
    client: inv.client,
    description: inv.description,
    amount: inv.amount,
    status: inv.status,
    daysOutstanding,
  };
}

export async function GET(request: NextRequest) {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;

  try {
    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get("status");
    const yearParam = searchParams.get("year");
    const monthParam = searchParams.get("month");
    const clientParam = searchParams.get("client");

    const where: {
      status?: "Paid" | "Unpaid";
      client?: { equals: string; mode: "insensitive" };
      issuedAt?: { gte: Date; lt: Date };
    } = {};

    if (clientParam && clientParam.trim()) {
      where.client = { equals: clientParam.trim(), mode: "insensitive" };
    }

    if (statusParam === "Paid" || statusParam === "Unpaid") {
      where.status = statusParam;
    }

    if (yearParam) {
      const year = Number(yearParam);
      if (!Number.isNaN(year)) {
        if (monthParam !== null) {
          const month = Number(monthParam);
          if (!Number.isNaN(month) && month >= 0 && month <= 11) {
            where.issuedAt = {
              gte: new Date(Date.UTC(year, month, 1)),
              lt: new Date(Date.UTC(year, month + 1, 1)),
            };
          }
        } else {
          where.issuedAt = {
            gte: new Date(Date.UTC(year, 0, 1)),
            lt: new Date(Date.UTC(year + 1, 0, 1)),
          };
        }
      }
    }

    const invoices = await prisma.invoice.findMany({
      where,
      orderBy: [{ issuedAt: "desc" }, { invoiceNumber: "desc" }],
    });

    return NextResponse.json(invoices.map(serializeInvoice));
  } catch (error) {
    console.error("GET /api/invoices failed:", error);
    return NextResponse.json(
      {
        error: "Failed to load invoices",
        detail:
          process.env.NODE_ENV !== "production" && error instanceof Error
            ? error.message
            : undefined,
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;

  try {
    const body = await request.json();
    const client = String(body.client ?? "").trim();
    const description = String(body.description ?? "").trim() || "Service";
    const amount = Math.round(Number(body.amount));
    const status = body.status === "Paid" ? "Paid" : "Unpaid";

    if (!client || !amount || amount <= 0) {
      return NextResponse.json(
        { error: "Client name and a positive amount are required." },
        { status: 400 }
      );
    }

    const issuedAt = body.issuedAt
      ? new Date(`${String(body.issuedAt).slice(0, 10)}T12:00:00Z`)
      : new Date();
    const dueAt = body.dueAt
      ? new Date(`${String(body.dueAt).slice(0, 10)}T12:00:00Z`)
      : issuedAt;
    const paidAt =
      status === "Paid"
        ? body.paidAt
          ? new Date(`${String(body.paidAt).slice(0, 10)}T12:00:00Z`)
          : new Date()
        : null;

    let invoiceNumber = String(body.invoiceNumber ?? "").trim();
    if (!invoiceNumber) {
      const latest = await prisma.invoice.findMany({
        select: { invoiceNumber: true },
      });
      const maxNum = latest.reduce((max, row) => {
        const match = row.invoiceNumber.match(/(\d+)$/);
        const n = match ? parseInt(match[1], 10) : 0;
        return Math.max(max, n);
      }, 0);
      invoiceNumber = `SXL-INV-${String(maxNum + 1).padStart(3, "0")}`;
    }

    const created = await prisma.invoice.create({
      data: {
        invoiceNumber,
        issuedAt,
        dueAt,
        paidAt,
        client,
        description,
        amount,
        status,
      },
    });

    // Two-way sync: mirror new invoice into matching Workspace Collection retainer history
    const matchedCollection = await prisma.collection.findFirst({
      where: { name: { equals: client, mode: "insensitive" } },
      select: { id: true },
    });
    if (matchedCollection) {
      const todayStart = new Date();
      todayStart.setUTCHours(0, 0, 0, 0);
      const refDue = created.dueAt ?? created.issuedAt;
      await prisma.retainerPayment.create({
        data: {
          collectionId: matchedCollection.id,
          amount: created.amount,
          currency: "INR",
          dueDate: refDue,
          paidDate: created.paidAt,
          status:
            created.status === "Paid"
              ? "paid"
              : refDue.getTime() < todayStart.getTime()
                ? "overdue"
                : "pending",
          paymentMethod: "bank_transfer",
          referenceNumber: created.invoiceNumber,
          notes: created.description,
        },
      });
    }

    return NextResponse.json(serializeInvoice(created), { status: 201 });
  } catch (error) {
    console.error("POST /api/invoices failed:", error);
    return NextResponse.json(
      { error: "Failed to create invoice" },
      { status: 500 }
    );
  }
}
