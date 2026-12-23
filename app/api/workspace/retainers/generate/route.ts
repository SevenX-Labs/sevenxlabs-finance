import { NextResponse } from "next/server";
import { authorize } from "@/lib/auth/guard";
import { prisma } from "@/lib/prisma";

export async function POST() {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;

  try {
    const now = new Date();
    const year = now.getUTCFullYear();
    const month = now.getUTCMonth();

    const collections = await prisma.collection.findMany({
      where: { retainerAmount: { gt: 0 } },
      select: {
        id: true,
        retainerAmount: true,
        retainerCurrency: true,
        retainerDueDay: true,
      },
    });

    let createdCount = 0;

    for (const col of collections) {
      const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
      const safeDay = Math.max(1, Math.min(daysInMonth, col.retainerDueDay || 1));
      const monthStart = new Date(Date.UTC(year, month, 1, 0, 0, 0));
      const monthEnd = new Date(Date.UTC(year, month + 1, 1, 0, 0, 0));

      const existing = await prisma.retainerPayment.findFirst({
        where: {
          collectionId: col.id,
          dueDate: { gte: monthStart, lt: monthEnd },
        },
        select: { id: true },
      });

      if (!existing) {
        const dueDate = new Date(Date.UTC(year, month, safeDay, 12, 0, 0));
        const isPastDue = dueDate.getTime() < now.getTime() - 86400000;
        await prisma.retainerPayment.create({
          data: {
            collectionId: col.id,
            amount: col.retainerAmount,
            currency: col.retainerCurrency,
            dueDate,
            status: isPastDue ? "overdue" : "pending",
          },
        });
        createdCount += 1;
      }
    }

    const todayStart = new Date(Date.UTC(year, month, now.getUTCDate(), 0, 0, 0));
    const overdueResult = await prisma.retainerPayment.updateMany({
      where: { status: "pending", dueDate: { lt: todayStart } },
      data: { status: "overdue" },
    });

    return NextResponse.json({
      ok: true,
      created: createdCount,
      markedOverdue: overdueResult.count,
    });
  } catch (error) {
    console.error("POST /api/workspace/retainers/generate failed:", error);
    return NextResponse.json(
      { error: "Failed to generate monthly retainers" },
      { status: 500 }
    );
  }
}
