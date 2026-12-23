import { cleanText, LIMITS, MILESTONE_STATUSES, pick } from "@/lib/portal";
import { adminRoute, fail, isUuid, readBody, reply } from "@/lib/portal-auth";
import { prisma } from "@/lib/prisma";

/** Undefined when it was not sent, null to clear it, false when invalid. */
function parseDate(value: unknown): Date | null | undefined | false {
  if (value === undefined) return undefined;
  if (!value) return null;
  const date = new Date(`${String(value)}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? false : date;
}

export const GET = adminRoute(async (portal) =>
  reply(
    await prisma.portalMilestone.findMany({
      where: { portalId: portal.id },
      orderBy: [{ position: "asc" }, { createdAt: "asc" }],
    })
  )
);

export const POST = adminRoute(async (portal, request) => {
  const body = await readBody(request);
  const title = cleanText(body.title, LIMITS.title);
  const dueDate = parseDate(body.dueDate);
  if (!title) return fail(400, "Please enter a title.");
  if (dueDate === false) return fail(400, "Invalid date.");
  const { _max } = await prisma.portalMilestone.aggregate({
    where: { portalId: portal.id },
    _max: { position: true },
  });
  const created = await prisma.portalMilestone.create({
    data: {
      portalId: portal.id,
      title,
      dueDate,
      status: pick(MILESTONE_STATUSES, body.status) ?? "upcoming",
      position: (_max.position ?? -1) + 1,
    },
  });
  return reply(created, 201);
});

/** Either { order: [ids] } or { milestoneId, title?, status?, dueDate? }. */
export const PATCH = adminRoute(async (portal, request) => {
  const body = await readBody(request);
  if (Array.isArray(body.order)) {
    if (body.order.length > 200 || !body.order.every(isUuid)) {
      return fail(400, "Invalid order.");
    }
    await prisma.$transaction(
      body.order.map((id, position) =>
        prisma.portalMilestone.updateMany({
          where: { id, portalId: portal.id },
          data: { position },
        })
      )
    );
    return reply({ ok: true });
  }
  if (!isUuid(body.milestoneId)) return fail(400, "Invalid milestone.");
  const dueDate = parseDate(body.dueDate);
  if (dueDate === false) return fail(400, "Invalid date.");
  const { count } = await prisma.portalMilestone.updateMany({
    where: { id: body.milestoneId, portalId: portal.id },
    data: {
      title: cleanText(body.title, LIMITS.title) || undefined,
      status: pick(MILESTONE_STATUSES, body.status),
      dueDate,
    },
  });
  return count ? reply({ ok: true }) : fail(404, "Milestone not found.");
});

export const DELETE = adminRoute(async (portal, request) => {
  const { milestoneId } = await readBody(request);
  if (!isUuid(milestoneId)) return fail(400, "Invalid milestone.");
  await prisma.portalMilestone.deleteMany({
    where: { id: milestoneId, portalId: portal.id },
  });
  return reply({ ok: true });
});
