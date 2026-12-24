import "server-only";
import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { Portal } from "@/lib/generated/prisma/client";
import { authorize, type AuthContext } from "@/lib/auth/guard";
import { PASSWORD_MAX, type PortalAction, type PortalPermission } from "@/lib/portal";
import { prisma } from "@/lib/prisma";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export const createToken = () => randomBytes(16).toString("base64url").slice(0, 16);

/** Postgres raises on a malformed uuid, so check ids that come from outside. */
export const isUuid = (v: unknown): v is string =>
  typeof v === "string" && UUID.test(v);

// ─── Passwords ───────────────────────────────────────────────────────────────

const hash = promisify(scrypt) as (secret: string, salt: string, size: number) => Promise<Buffer>;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${(await hash(password, salt, 32)).toString("hex")}`;
}

export async function isPassword(password: string, stored: string | null): Promise<boolean> {
  const [salt, expected] = stored?.split(":") ?? [];
  if (!salt || !expected || password.length > PASSWORD_MAX) return false;
  return timingSafeEqual(await hash(password, salt, 32), Buffer.from(expected, "hex"));
}

const same = (a: unknown, b: string) =>
  typeof a === "string" &&
  Buffer.byteLength(a) === Buffer.byteLength(b) &&
  timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** The secret in the link that lets the client register. Useless afterwards. */
export const isSetupKey = (value: unknown, portal: Portal) =>
  portal.passwordHash === null && same(value, portal.token);

/** After the login changed: wrong tries at the old one no longer count. */
export const clearLoginLimits = (portalId: string) =>
  prisma.portalRateLimit.deleteMany({ where: { key: { startsWith: `login:${portalId}:` } } });

// ─── Client sessions ─────────────────────────────────────────────────────────

const HOUR = 60 * 60;
const DAY = 24 * HOUR;
/** In seconds. "kept" is "Remember me"; "tab" is without it, see TabGate. */
const SESSIONS = { kept: 30 * DAY, tab: 12 * HOUR, admin: 12 * HOUR } as const;
export type SessionKind = keyof typeof SESSIONS;
const SESSION_COOKIE = "sx_portal_token";
/** Says this browser logged in before, so the password alone will do. */
const DEVICE_COOKIE = "sx_portal_device";

const sign = (key: string, text: string) =>
  createHmac("sha256", key).update(text).digest("base64url");
/** Keyed by the portal's token: a new token ends every session. */
const sessionValue = (portal: Portal, kind: SessionKind, expires: number) =>
  `${kind}.${expires}.${sign(portal.token, `session.${kind}.${expires}`)}`;
const deviceValue = (portal: Portal) => sign(portal.passwordHash ?? "", `device.${portal.id}`);

/**
 * Two cookies of the same name, one for the page and one for its API. The paths
 * keep portals apart, so opening one does not sign you out of another.
 */
function setCookie(response: Response, slug: string, name: string, value: string, age?: number) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  const maxAge = age === undefined ? "" : `; Max-Age=${age}`; // or until the browser closes
  for (const path of [`/portal/${slug}`, `/api/portal/${slug}`]) {
    response.headers.append(
      "Set-Cookie",
      `${name}=${value}; Path=${path}${maxAge}; HttpOnly; SameSite=Lax${secure}`
    );
  }
}

export function signIn(response: Response, portal: Portal, kind: SessionKind): Response {
  const expires = Math.floor(Date.now() / 1000) + SESSIONS[kind];
  setCookie(
    response,
    portal.slug,
    SESSION_COOKIE,
    sessionValue(portal, kind, expires),
    kind === "kept" ? SESSIONS.kept : undefined
  );
  if (kind !== "admin") {
    setCookie(response, portal.slug, DEVICE_COOKIE, deviceValue(portal), 400 * DAY);
  }
  return response;
}

export function signOut(response: Response, portal: Portal): Response {
  setCookie(response, portal.slug, SESSION_COOKIE, "", 0);
  return response;
}

/** How this browser is logged in, or null. */
export async function getSession(portal: Portal): Promise<SessionKind | null> {
  const value = (await cookies()).get(SESSION_COOKIE)?.value ?? "";
  const [kind, expires] = value.split(".");
  if (!Object.hasOwn(SESSIONS, kind) || !(Number(expires) > Date.now() / 1000)) return null;
  return same(value, sessionValue(portal, kind as SessionKind, Number(expires)))
    ? (kind as SessionKind)
    : null;
}

export const isKnownDevice = async (portal: Portal) =>
  portal.passwordHash !== null &&
  same((await cookies()).get(DEVICE_COOKIE)?.value, deviceValue(portal));

export const isAvailable = (portal: Portal) =>
  portal.isActive && (portal.expiresAt === null || portal.expiresAt > new Date());

export const findPortalBySlug = (slug: string) =>
  /^[a-z0-9-]{3,50}$/.test(slug) ? prisma.portal.findUnique({ where: { slug } }) : null;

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
      if (!portal || !(await getSession(portal))) {
        return fail(401, "Please reload the page and log in again.");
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
