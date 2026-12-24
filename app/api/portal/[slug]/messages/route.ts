import { cleanText, LIMITS } from "@/lib/portal";
import {
  clientRoute,
  fail,
  logPortalActivity,
  readBody,
  reply,
  tooMany,
  withinRateLimit,
} from "@/lib/portal-auth";
import { getPortalData } from "@/lib/portal-data";
import { notifyAdmin } from "@/lib/portal-notify";
import { prisma } from "@/lib/prisma";

export const GET = clientRoute(["allowMessages"], async (portal) =>
  reply((await getPortalData(portal)).messages)
);

export const POST = clientRoute(["allowMessages"], async (portal, request) => {
  const message = cleanText((await readBody(request)).message, LIMITS.message);
  if (!message) return fail(400, "Please write a message.");
  if (!(await withinRateLimit(`${portal.id}:message`, 20))) return tooMany();
  const { id } = await prisma.portalMessage.create({
    data: { portalId: portal.id, sender: "client", message },
  });
  await logPortalActivity(portal.id, "sent_message");
  const clientLabel = portal.clientName || portal.slug;
  const origin = new URL(request.url).origin;
  notifyAdmin(
    `New message from ${clientLabel}`,
    [`Client: ${clientLabel}`, `Message: ${message}`],
    { label: "Reply in Workspace", url: `${origin}/` }
  );
  return reply({ id }, 201);
});
