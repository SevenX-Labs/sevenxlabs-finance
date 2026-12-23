import { adminRoute, reply } from "@/lib/portal-auth";
import { prisma } from "@/lib/prisma";

const PAGE_SIZE = 50;

export const GET = adminRoute(async (portal, request) => {
  const asked = Number(new URL(request.url).searchParams.get("page"));
  const page = Number.isInteger(asked) && asked > 0 && asked < 10_000 ? asked : 1;
  const rows = await prisma.portalActivity.findMany({
    where: { portalId: portal.id },
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE + 1, // one extra shows whether there is another page
  });
  return reply({ items: rows.slice(0, PAGE_SIZE), hasMore: rows.length > PAGE_SIZE });
});
