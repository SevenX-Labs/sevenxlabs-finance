import "server-only";
import { Prisma } from "@/lib/generated/prisma/client";
import { emailEnabled, notifyRequestStatus } from "@/lib/portal-notify";
import { prisma } from "@/lib/prisma";

export const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";

const WAITING = {
  taskRequests: { where: { status: "pending_review" } },
  messages: { where: { sender: "client", isRead: false } },
  submissions: { where: { status: "pending_verification" } },
};

export const PORTAL_SUMMARY = {
  collection: { select: { name: true } },
  _count: { select: WAITING },
  activity: {
    where: { action: "viewed_portal" },
    orderBy: { createdAt: "desc" },
    take: 1,
    select: { createdAt: true },
  },
} satisfies Prisma.PortalInclude;

export function toSummary(
  portal: Prisma.PortalGetPayload<{ include: typeof PORTAL_SUMMARY }>
) {
  // The hashes never reach a browser, and the token only until the client registers
  const { collection, _count, activity, userId, token, accessCodeHash, passwordHash, ...rest } = portal;
  void userId;
  void accessCodeHash;
  return {
    ...rest,
    hasPassword: passwordHash !== null,
    setupKey: passwordHash === null ? token : null,
    emailEnabled: emailEnabled(),
    name: portal.clientName || collection.name,
    collectionName: collection.name,
    pendingRequests: _count.taskRequests,
    unreadMessages: _count.messages,
    pendingPayments: _count.submissions,
    lastVisitAt: activity[0]?.createdAt ?? null,
  };
}

/** Things waiting for the admin across all portals. */
export async function countWaiting(): Promise<number> {
  const counts = await Promise.all([
    prisma.portalTaskRequest.count(WAITING.taskRequests),
    prisma.portalMessage.count(WAITING.messages),
    prisma.portalPaymentSubmission.count(WAITING.submissions),
  ]);
  return counts.reduce((a, b) => a + b, 0);
}

/**
 * Keeps a client's request in step with the Kanban task made from it, and tells
 * the client. Never throws: the portal must not get in the way of moving a task.
 */
export async function syncRequestWithTask(taskId: string, taskStatus: string, origin: string) {
  const status =
    taskStatus === "done" ? "done" : taskStatus === "todo" ? "accepted" : "in_progress";
  try {
    const { count } = await prisma.portalTaskRequest.updateMany({
      // A declined request keeps its task but no longer follows it
      where: {
        linkedTaskId: taskId,
        status: { in: ["accepted", "in_progress", "done"], not: status },
      },
      data: { status },
    });
    if (count === 0) return;
    const { portal, ...request } = await prisma.portalTaskRequest.findUniqueOrThrow({
      where: { linkedTaskId: taskId },
      include: { portal: true },
    });
    notifyRequestStatus(portal, request, origin);
  } catch (error) {
    console.error("Portal request sync failed:", error);
  }
}
