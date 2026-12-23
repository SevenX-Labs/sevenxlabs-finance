import { NextResponse } from "next/server";
import { authorize } from "@/lib/auth/guard";
import { NOTIFY_ACTIONS } from "@/lib/portal";
import { countWaiting } from "@/lib/portal-admin";
import { fail, reply } from "@/lib/portal-auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;
  try {
    const [count, items] = await Promise.all([
      countWaiting(),
      prisma.portalActivity.findMany({
        where: { action: { in: Object.keys(NOTIFY_ACTIONS) } },
        orderBy: { createdAt: "desc" },
        take: 10,
        select: {
          id: true,
          portalId: true,
          action: true,
          details: true,
          createdAt: true,
          portal: { select: { clientName: true, collection: { select: { name: true } } } },
        },
      }),
    ]);
    return reply({
      count,
      items: items.map(({ portal, ...item }) => ({
        ...item,
        name: portal.clientName || portal.collection.name,
      })),
    });
  } catch (error) {
    console.error("GET /api/portal/admin/notifications failed:", error);
    return fail(500, "Failed to load notifications.");
  }
}
