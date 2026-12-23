import { NextResponse } from "next/server";
import { authorize } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Counts behind the in-app alerts. Preferences are applied on the client. */
export async function GET() {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;
  try {
    const now = Date.now();
    const cutoff = new Date(now - 60 * DAY_MS);
    // Due today is not overdue
    const startOfToday = new Date(new Date(now).setUTCHours(0, 0, 0, 0));
    const [invoices, overdueTasks] = await Promise.all([
      prisma.invoice.aggregate({
        where: {
          status: "Unpaid",
          OR: [
            { dueAt: { lt: cutoff } },
            { dueAt: null, issuedAt: { lt: cutoff } },
          ],
        },
        _count: true,
        _sum: { amount: true },
      }),
      prisma.workspaceTask.count({
        where: { status: { not: "done" }, dueDate: { lt: startOfToday } },
      }),
    ]);
    return NextResponse.json(
      {
        overdueInvoices: invoices._count,
        overdueAmount: invoices._sum.amount ?? 0,
        overdueTasks,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("GET /api/alerts failed:", error);
    return NextResponse.json({ error: "Failed to load alerts" }, { status: 500 });
  }
}
