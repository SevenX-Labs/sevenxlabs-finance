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

function serializeExpense(exp: {
  id: string;
  spentAt: Date;
  item: string;
  category: string;
  type: "business" | "assets" | "personal";
  amount: number;
  notes: string;
}) {
  return {
    id: exp.id,
    date: formatShortDate(exp.spentAt),
    spentAt: exp.spentAt.toISOString(),
    item: exp.item,
    category: exp.category,
    type: exp.type,
    amount: exp.amount,
    notes: exp.notes,
  };
}

export async function GET(request: NextRequest) {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;

  try {
    const { searchParams } = new URL(request.url);
    const typeParam = searchParams.get("type");
    const yearParam = searchParams.get("year");
    const monthParam = searchParams.get("month");

    const where: {
      type?: "business" | "assets" | "personal";
      spentAt?: { gte: Date; lt: Date };
    } = {};

    if (
      typeParam === "business" ||
      typeParam === "assets" ||
      typeParam === "personal"
    ) {
      where.type = typeParam;
    }

    if (yearParam) {
      const year = Number(yearParam);
      if (!Number.isNaN(year)) {
        if (monthParam !== null) {
          const month = Number(monthParam);
          if (!Number.isNaN(month) && month >= 0 && month <= 11) {
            where.spentAt = {
              gte: new Date(Date.UTC(year, month, 1)),
              lt: new Date(Date.UTC(year, month + 1, 1)),
            };
          }
        } else {
          where.spentAt = {
            gte: new Date(Date.UTC(year, 0, 1)),
            lt: new Date(Date.UTC(year + 1, 0, 1)),
          };
        }
      }
    }

    const expenses = await prisma.expense.findMany({
      where,
      orderBy: [{ spentAt: "desc" }, { createdAt: "desc" }],
    });

    return NextResponse.json(expenses.map(serializeExpense));
  } catch (error) {
    console.error("GET /api/expenses failed:", error);
    return NextResponse.json(
      { error: "Failed to load expenses" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;

  try {
    const body = await request.json();
    const item = String(body.item ?? "").trim();
    const category = String(body.category ?? "").trim() || "General";
    const notes = String(body.notes ?? "").trim();
    const amount = Math.round(Number(body.amount));
    const type: "business" | "assets" | "personal" =
      body.type === "assets" || body.type === "personal"
        ? body.type
        : "business";

    if (!item || !amount || amount <= 0) {
      return NextResponse.json(
        { error: "Expense name and a positive amount are required." },
        { status: 400 }
      );
    }

    const spentAt = body.spentAt
      ? new Date(`${String(body.spentAt).slice(0, 10)}T12:00:00Z`)
      : new Date();

    const created = await prisma.expense.create({
      data: {
        spentAt,
        item,
        category,
        type,
        amount,
        notes,
      },
    });

    return NextResponse.json(serializeExpense(created), { status: 201 });
  } catch (error) {
    console.error("POST /api/expenses failed:", error);
    return NextResponse.json(
      { error: "Failed to create expense" },
      { status: 500 }
    );
  }
}
