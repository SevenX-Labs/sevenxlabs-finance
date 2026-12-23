import "server-only";
import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import type { Portal } from "@/lib/generated/prisma/client";
import { authorize, type AuthContext } from "@/lib/auth/guard";
import type { PortalAction, PortalPermission } from "@/lib/portal";
import { prisma } from "@/lib/prisma";

const TOKEN = /^[A-Za-z0-9_-]{16}$/;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export const createToken = () => randomBytes(16).toString("base64url").slice(0, 16);

/** Postgres raises on a malformed uuid, so check ids that come from outside. */
export const isUuid = (v: unknown): v is string =>
  typeof v === "string" && UUID.test(v);

/**
 * The token is the only credential. A slug is made from the client's name, so
 * anyone could guess it, and the page behind it shows bank details.
 */
export async function findPortalByToken(
  token: unknown
): Promise<{ portal: Portal; available: boolean } | null> {
  if (typeof token !== "string" || !TOKEN.test(token)) return null;
  const portal = await prisma.portal.findUnique({ where: { token } });
  if (!portal) return null;
  const expired = portal.expiresAt !== null && portal.expiresAt < new Date();
  return { portal, available: portal.isActive && !expired };
}

/** Never throws: a logging failure must not break the action being logged. */
export async function logPortalActivity(
  portalId: string,
  action: PortalAction,
  details: Record<string, string | number> = {}
): Promise<void> {
  try {
    await prisma.portalActivity.create({ data: { portalId, action, details } });
  } catch (error) {
    console.error(`Portal activity write failed for ${action}:`, error);
  }
}

/** Counts this call and returns false once `limit` per hour is passed. */
export async function withinRateLimit(key: string, limit: number): Promise<boolean> {
  // One statement, so parallel requests cannot slip past the count
  const [row] = await prisma.$queryRaw<{ count: number }[]>`
    INSERT INTO "portal_rate_limits" AS r ("key") VALUES (${key})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN r."window_start" < now() - interval '1 hour'
        THEN 1 ELSE r."count" + 1 END,
      "window_start" = CASE WHEN r."window_start" < now() - interval '1 hour'
        THEN now() ELSE r."window_start" END
    RETURNING "count"`;
  return row.count <= limit;
}

const NO_STORE = { "Cache-Control": "no-store" };

export const reply = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: NO_STORE });
export const fail = (status: number, error: string) => reply({ error }, status);
export const tooMany = () =>
  fail(429, "Too many requests. Please try again in an hour.");

export async function readBody(request: Request): Promise<Record<string, unknown>> {
  const body: unknown = await request.json().catch(() => null);
  return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
}

type Result = Promise<Response>;

/** Wraps a public portal route: checks the token, then each permission. */
export function clientRoute(
  permissions: PortalPermission[],
  handler: (portal: Portal, request: Request) => Result
) {
  return async (
    request: Request,
    context: { params: Promise<{ token: string }> }
  ): Result => {
    try {
      const found = await findPortalByToken((await context.params).token);
      if (!found?.available) return fail(404, "This portal is not available.");
      if (!permissions.every((p) => found.portal[p])) {
        return fail(403, "This is turned off for your portal.");
      }
      return await handler(found.portal, request);
    } catch (error) {
      // The path holds the client's token: keep it out of the logs
      console.error(`Portal ${request.method} failed:`, error);
      return fail(500, "Something went wrong. Please try again.");
    }
  };
}

/** Wraps an admin route for one portal: authorize() first, then load it. */
export function adminRoute(
  handler: (portal: Portal, request: Request, auth: AuthContext) => Result
) {
  return async (
    request: Request,
    context: { params: Promise<{ portalId: string }> }
  ): Result => {
    const auth = await authorize();
    if (auth instanceof NextResponse) return auth;
    try {
      const { portalId } = await context.params;
      const portal = isUuid(portalId)
        ? await prisma.portal.findUnique({ where: { id: portalId } })
        : null;
      if (!portal) return fail(404, "Portal not found.");
      return await handler(portal, request, auth);
    } catch (error) {
      console.error(`Portal admin ${request.method} failed:`, error);
      return fail(500, "Something went wrong. Please try again.");
    }
  };
}
