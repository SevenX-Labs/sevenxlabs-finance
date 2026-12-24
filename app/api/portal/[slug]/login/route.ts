import { requestMeta } from "@/lib/audit";
import { cleanPassword } from "@/lib/portal";
import {
  fail,
  findPortalBySlug,
  isAvailable,
  isKnownDevice,
  isPassword,
  readBody,
  reply,
  signIn,
  withinRateLimit,
} from "@/lib/portal-auth";
import { prisma } from "@/lib/prisma";

const MINUTES = 15;
const DAY = 24 * 60;

/**
 * Trades the password for a session. Passwords can be 4 digits, so the limits do
 * the protecting: a new device also needs the email, and all new devices share a
 * small number of tries a day. Devices that logged in before are counted apart,
 * so someone guessing cannot lock the client out of their own.
 */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const portal = await findPortalBySlug((await params).slug);
    if (!portal) return fail(404, "Portal not found.");
    if (!isAvailable(portal)) return fail(403, "This portal is paused.");
    if (!portal.passwordHash) return fail(409, "Please open the full link we sent you first.");

    const known = await isKnownDevice(portal);
    const { ipAddress } = await requestMeta();
    const recent = `login:${portal.id}:${known ? "known" : ipAddress || "unknown"}`;
    const today = `login:${portal.id}:${known ? "known" : "new"}:day`;
    if (!(await withinRateLimit(recent, known ? 10 : 5, MINUTES))) {
      return fail(429, "Too many attempts. Please try again in 15 minutes.");
    }
    if (!(await withinRateLimit(today, known ? 50 : 30, DAY))) {
      return fail(429, "Too many attempts today. Please ask SevenX Labs to reset your login.");
    }

    const body = await readBody(request);
    const emailOk =
      known ||
      !portal.clientEmail ||
      (typeof body.email === "string" &&
        body.email.trim().toLowerCase() === portal.clientEmail.toLowerCase());
    // Both are always checked, so the time taken does not say which was wrong
    const passwordOk = await isPassword(cleanPassword(body.password), portal.passwordHash);
    if (!emailOk || !passwordOk) {
      return fail(401, known ? "Wrong password." : "Wrong email or password.");
    }
    await prisma.portalRateLimit.deleteMany({
      where: { key: { in: known ? [recent, today] : [recent] } },
    });
    return signIn(reply({ ok: true }), portal, body.remember === true ? "kept" : "tab");
  } catch (error) {
    console.error("Portal login failed:", error);
    return fail(500, "Something went wrong. Please try again.");
  }
}
