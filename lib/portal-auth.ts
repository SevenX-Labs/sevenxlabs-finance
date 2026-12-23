import "server-only";
import { randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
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

// ─── Access codes ────────────────────────────────────────────────────────────

/** No 0/O or 1/I/L, which people mix up when reading a code out. */
const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const hash = promisify(scrypt) as (code: string, salt: string, size: number) => Promise<Buffer>;

export const createAccessCode = () =>
  Array.from({ length: 6 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join("");

/** Accepts lower case and stray spaces or dashes. */
export const normaliseCode = (value: unknown) =>
  typeof value === "string" ? value.toUpperCase().replace(/[\s-]/g, "").slice(0, 20) : "";

export async function hashAccessCode(code: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${(await hash(code, salt, 32)).toString("hex")}`;
}

export async function isAccessCode(code: string, stored: string | null): Promise<boolean> {
  const [salt, expected] = stored?.split(":") ?? [];
  if (!salt || !expected || code.length !== 6) return false;
  return timingSafeEqual(await hash(code, salt, 32), Buffer.from(expected, "hex"));
}

/** A new code. The new token signs out everyone who used the old one. */
export async function newAccess() {
  const code = createAccessCode();
  return { code, data: { accessCodeHash: await hashAccessCode(code), token: createToken() } };
}

// ─── Client sessions ─────────────────────────────────────────────────────────

const PORTAL_COOKIE = "sx_portal_token";
const SESSION_SECONDS = 30 * 24 * 60 * 60;

/**
 * Two cookies of the same name, one for the page and one for its API. The paths
 * keep portals apart, so opening one does not sign you out of another.
 */
export function withSession(response: Response, slug: string, token: string | null) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  const age = token ? SESSION_SECONDS : 0;
  for (const path of [`/portal/${slug}`, `/api/portal/${slug}`]) {
    response.headers.append(
      "Set-Cookie",
      `${PORTAL_COOKIE}=${token ?? ""}; Path=${path}; Max-Age=${age}; HttpOnly; SameSite=Lax${secure}`
    );
  }
  return response;
}

export const isAvailable = (portal: Portal) =>
  portal.isActive && (portal.expiresAt === null || portal.expiresAt > new Date());

export const findPortalBySlug = (slug: string) =>
  /^[a-z0-9-]{3,50}$/.test(slug) ? prisma.portal.findUnique({ where: { slug } }) : null;

/** True when this browser entered the portal's current access code. */
export async function hasSession(portal: Portal): Promise<boolean> {
  return isToken((await cookies()).get(PORTAL_COOKIE)?.value, portal);
}

export function isToken(value: unknown, portal: Portal): boolean {
  return (
    typeof value === "string" &&
    TOKEN.test(value) &&
    timingSafeEqual(Buffer.from(value), Buffer.from(portal.token))
  );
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

/** Counts this call and returns false once `limit` per window is passed. */
export async function withinRateLimit(
  key: string,
  limit: number,
  minutes = 60
): Promise<boolean> {
  // One statement, so parallel requests cannot slip past the count
  const [row] = await prisma.$queryRaw<{ count: number }[]>`
    INSERT INTO "portal_rate_limits" AS r ("key") VALUES (${key})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN r."window_start" < now() - make_interval(mins => ${minutes}::int)
        THEN 1 ELSE r."count" + 1 END,
      "window_start" = CASE WHEN r."window_start" < now() - make_interval(mins => ${minutes}::int)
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

/** Wraps a client route: checks their session, then each permission. */
export function clientRoute(
  permissions: PortalPermission[],
  handler: (portal: Portal, request: Request) => Result
) {
  return async (
    request: Request,
    context: { params: Promise<{ slug: string }> }
  ): Result => {
    try {
      const portal = await findPortalBySlug((await context.params).slug);
      if (!portal || !(await hasSession(portal))) {
        return fail(401, "Please reload the page and enter your access code again.");
      }
      if (!isAvailable(portal)) return fail(403, "This portal is paused.");
      if (!permissions.every((p) => portal[p])) {
        return fail(403, "This is turned off for your portal.");
      }
      return await handler(portal, request);
    } catch (error) {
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
