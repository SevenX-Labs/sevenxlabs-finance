import { clientRoute, fail, readBody, reply, tooMany, withinRateLimit } from "@/lib/portal-auth";
import { isPushEndpoint } from "@/lib/portal-notify";
import { prisma } from "@/lib/prisma";

const KEY = /^[A-Za-z0-9_=-]{16,200}$/;

/** Remembers a browser that agreed to notifications. */
export const POST = clientRoute([], async (portal, request) => {
  const body = await readBody(request);
  const { p256dh, auth } = (body.keys ?? {}) as Record<string, unknown>;
  const { endpoint } = body;
  if (
    !isPushEndpoint(endpoint) ||
    typeof p256dh !== "string" ||
    typeof auth !== "string" ||
    !KEY.test(p256dh) ||
    !KEY.test(auth)
  ) {
    return fail(400, "This browser's notifications are not supported.");
  }
  if (!(await withinRateLimit(`${portal.id}:push`, 20))) return tooMany();
  const device = { portalId: portal.id, p256dh, auth };
  await prisma.portalPushDevice.upsert({
    where: { endpoint },
    create: { endpoint, ...device },
    update: device,
  });
  return reply({ ok: true }, 201);
});

export const DELETE = clientRoute([], async (portal, request) => {
  const { endpoint } = await readBody(request);
  if (typeof endpoint !== "string") return fail(400, "Invalid request.");
  await prisma.portalPushDevice.deleteMany({ where: { endpoint, portalId: portal.id } });
  return reply({ ok: true });
});
