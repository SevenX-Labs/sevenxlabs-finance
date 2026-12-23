import "server-only";
import { Prisma } from "@/lib/generated/prisma/client";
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
  const { collection, _count, activity, userId, ...rest } = portal;
  void userId;
  return {
    ...rest,
    name: collection.name,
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
 * Keeps a client's request in step with the Kanban task made from it. Never
 * throws: the portal must not get in the way of moving a task.
 */
export async function syncRequestWithTask(taskId: string, status: string) {
  try {
    await prisma.portalTaskRequest.updateMany({
      where: { linkedTaskId: taskId },
      data: {
        status:
          status === "done" ? "done" : status === "todo" ? "accepted" : "in_progress",
      },
    });
  } catch (error) {
    console.error("Portal request sync failed:", error);
  }
}
