import { adminRoute, reply } from "@/lib/portal-auth";
import { prisma } from "@/lib/prisma";

/** The latest things this client did. */
export const GET = adminRoute(async (portal) =>
  reply({
    items: await prisma.portalActivity.findMany({
      where: { portalId: portal.id },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  })
);
