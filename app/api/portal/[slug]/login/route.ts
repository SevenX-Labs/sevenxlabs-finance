import { requestMeta } from "@/lib/audit";
import { cleanPassword, portalPath } from "@/lib/portal";
import {
  fail,
  findPortalBySlug,
  isAccessCode,
  isAvailable,
  isPassword,
  isToken,
  normaliseCode,
  readBody,
  reply,
  withinRateLimit,
  withSession,
} from "@/lib/portal-auth";
import { prisma } from "@/lib/prisma";

type Context = { params: Promise<{ slug: string }> };

const MINUTES = 15;

/** Trades the password or access code for a session. */
export async function POST(request: Request, { params }: Context) {
  try {
    const portal = await findPortalBySlug((await params).slug);
    if (!portal) return fail(404, "Portal not found.");
    if (!isAvailable(portal)) return fail(403, "This portal is paused.");

    // Per visitor, and a wider limit for guesses spread over many addresses
    const { ipAddress } = await requestMeta();
    const mine = `login:${portal.id}:${ipAddress || "unknown"}`;
    if (
      !(await withinRateLimit(mine, 5, MINUTES)) ||
      !(await withinRateLimit(`login:${portal.id}`, 60, MINUTES))
    ) {
      return fail(429, "Too many attempts. Please try again in 15 minutes.");
    }
    const body = await readBody(request);
    const byPassword = body.password !== undefined;
    const valid = byPassword
      ? await isPassword(cleanPassword(body.password), portal.passwordHash)
      : await isAccessCode(normaliseCode(body.code), portal.accessCodeHash);
    if (!valid) {
      return fail(
        401,
        `${byPassword ? "Wrong password" : "Invalid code"}. Please check with SevenX Labs.`
      );
    }
    await prisma.portalRateLimit.deleteMany({ where: { key: mine } });
    return withSession(reply({ ok: true }), portal.slug, portal.token);
  } catch (error) {
    console.error("Portal login failed:", error);
    return fail(500, "Something went wrong. Please try again.");
  }
}

/**
 * ?key=<token>: links sent before access codes existed. They work until the
 * portal gets its first code or password.
 */
export async function GET(request: Request, { params }: Context) {
  const { slug } = await params;
  const response = new Response(null, {
    status: 302,
    headers: { Location: portalPath(slug), "Cache-Control": "no-store" },
  });
  try {
    const portal = await findPortalBySlug(slug);
    const key = new URL(request.url).searchParams.get("key");
    return portal && !portal.accessCodeHash && !portal.passwordHash && isToken(key, portal)
      ? withSession(response, portal.slug, portal.token)
      : response;
  } catch (error) {
    console.error("Portal link failed:", error);
    return response;
  }
}
