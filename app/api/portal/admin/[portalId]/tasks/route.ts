import { cleanText, LIMITS, pick, REQUEST_FLOW, REQUEST_STATUS_IDS } from "@/lib/portal";
import { adminRoute, fail, isUuid, readBody, reply } from "@/lib/portal-auth";
import { requestFiles } from "@/lib/portal-files";
import { notifyRequestStatus } from "@/lib/portal-notify";
import { prisma } from "@/lib/prisma";

export const GET = adminRoute(async (portal) =>
  reply(
    (
      await prisma.portalTaskRequest.findMany({
        where: { portalId: portal.id },
        orderBy: { createdAt: "desc" },
      })
    ).map(({ attachments, attachmentPath, attachmentName, ...rest }) => ({
      ...rest,
      // Names only: the file route finds the path by position
      attachmentNames: requestFiles({ attachments, attachmentPath, attachmentName }).map(
        (f) => f.name
      ),
    }))
  )
);

const TASK_STATUS = { accepted: "todo", in_progress: "in_progress", done: "done" } as const;

/** Moves a request along REQUEST_FLOW, and its task on the board with it. */
export const PATCH = adminRoute(async (portal, request) => {
  const body = await readBody(request);
  const status = pick(REQUEST_STATUS_IDS, body.status);
  if (!isUuid(body.requestId) || !status) return fail(400, "Invalid request.");
  const id = body.requestId;
  const declineReason =
    status === "declined" ? cleanText(body.declineReason, LIMITS.reason) : "";
  if (status === "declined" && !declineReason) {
    return fail(400, "Please give the client a reason.");
  }

  const updated = await prisma.$transaction(async (tx) => {
    // Claim it first, so a double click cannot create two tasks
    const { count } = await tx.portalTaskRequest.updateMany({
      where: {
        id,
        portalId: portal.id,
        status: { in: REQUEST_STATUS_IDS.filter((s) => REQUEST_FLOW[s].includes(status)) },
      },
      data: { status, declineReason },
    });
    if (count === 0) return null;
    const item = await tx.portalTaskRequest.findUniqueOrThrow({ where: { id } });
    if (status === "declined" || status === "pending_review") return item;
    // A request that was declined and accepted again still has its first task
    if (item.linkedTaskId) {
      await tx.workspaceTask.update({
        where: { id: item.linkedTaskId },
        data: { status: TASK_STATUS[status] },
      });
      return item;
    }
    if (status !== "accepted") return item; // its task was deleted from the board
    const task = await tx.workspaceTask.create({
      data: {
        collectionId: portal.collectionId,
        title: item.title,
        priority:
          item.priority === "high" ? "high" : item.priority === "low" ? "low" : "medium",
      },
    });
    return tx.portalTaskRequest.update({ where: { id }, data: { linkedTaskId: task.id } });
  });
  if (!updated) return fail(409, "This request has already moved on. Reload to see it.");
  notifyRequestStatus(portal, updated, new URL(request.url).origin);
  return reply({ ok: true, taskId: updated.linkedTaskId });
});
