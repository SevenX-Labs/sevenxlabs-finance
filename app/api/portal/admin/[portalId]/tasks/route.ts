import { cleanText, LIMITS } from "@/lib/portal";
import { adminRoute, fail, isUuid, readBody, reply } from "@/lib/portal-auth";
import { prisma } from "@/lib/prisma";

export const GET = adminRoute(async (portal) =>
  reply(
    await prisma.portalTaskRequest.findMany({
      where: { portalId: portal.id },
      orderBy: { createdAt: "desc" },
      omit: { attachmentPath: true },
    })
  )
);

/** Accepting a request creates a real task on the Kanban board. */
export const PATCH = adminRoute(async (portal, request) => {
  const body = await readBody(request);
  if (!isUuid(body.requestId)) return fail(400, "Invalid request.");
  const where = { id: body.requestId, portalId: portal.id };
  const handled = () => fail(409, "This request was already handled.");

  if (body.status === "declined") {
    const { count } = await prisma.portalTaskRequest.updateMany({
      where: { ...where, status: "pending_review" },
      data: {
        status: "declined",
        declineReason: cleanText(body.declineReason, LIMITS.reason),
      },
    });
    return count ? reply({ ok: true }) : handled();
  }
  if (body.status !== "accepted") return fail(400, "Invalid status.");

  const taskId = await prisma.$transaction(async (tx) => {
    // Claim it first, so a double click cannot create two tasks
    const { count } = await tx.portalTaskRequest.updateMany({
      where: { ...where, status: "pending_review" },
      data: { status: "accepted" },
    });
    if (count === 0) return null;
    const item = await tx.portalTaskRequest.findUniqueOrThrow({ where: { id: where.id } });
    const task = await tx.workspaceTask.create({
      data: {
        collectionId: portal.collectionId,
        title: item.title,
        priority:
          item.priority === "high" ? "high" : item.priority === "low" ? "low" : "medium",
      },
    });
    await tx.portalTaskRequest.update({
      where: { id: item.id },
      data: { linkedTaskId: task.id },
    });
    return task.id;
  });
  return taskId ? reply({ ok: true, taskId }) : handled();
});
