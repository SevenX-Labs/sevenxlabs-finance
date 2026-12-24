import { cleanText, LIMITS } from "@/lib/portal";
import { adminRoute, fail, readBody, reply } from "@/lib/portal-auth";
import { notifyClient } from "@/lib/portal-notify";
import { prisma } from "@/lib/prisma";

/** Opening the thread marks the client's messages as read. */
export const GET = adminRoute(async (portal) => {
  const messages = await prisma.portalMessage.findMany({
    where: { portalId: portal.id },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  // Only what is being returned: one may have arrived since
  const unread = messages.filter((m) => m.sender === "client" && !m.isRead);
  if (unread.length > 0) {
    await prisma.portalMessage.updateMany({
      where: { id: { in: unread.map((m) => m.id) } },
      data: { isRead: true },
    });
  }
  return reply(messages.reverse());
});

export const POST = adminRoute(async (portal, request) => {
  const message = cleanText((await readBody(request)).message, LIMITS.message);
  if (!message) return fail(400, "Please write a message.");
  const created = await prisma.portalMessage.create({
    data: { portalId: portal.id, sender: "admin", message },
  });
  if (portal.allowMessages) {
    notifyClient(portal, "messages", new URL(request.url).origin, {
      heading: "New message from SevenX Labs",
      lines: [message],
      action: "Read and reply",
    });
  }
  return reply(created, 201);
});
