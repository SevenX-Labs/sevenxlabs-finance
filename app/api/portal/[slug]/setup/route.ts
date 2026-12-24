import { requestMeta } from "@/lib/audit";
import { cleanPassword, cleanText, isEmail, LIMITS, passwordError } from "@/lib/portal";
import {
  createToken,
  fail,
  findPortalBySlug,
  hashPassword,
  isAvailable,
  isSetupKey,
  logPortalActivity,
  readBody,
  reply,
  signIn,
  withinRateLimit,
} from "@/lib/portal-auth";
import { getClientName } from "@/lib/portal-data";
import { notifyAdmin } from "@/lib/portal-notify";
import { prisma } from "@/lib/prisma";

/** First visit: whoever has the full link chooses the email and password, once. */
export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const portal = await findPortalBySlug((await params).slug);
    if (!portal) return fail(404, "Portal not found.");
    if (!isAvailable(portal)) return fail(403, "This portal is paused.");
    const { ipAddress } = await requestMeta();
    if (!(await withinRateLimit(`setup:${portal.id}:${ipAddress || "unknown"}`, 20, 15))) {
      return fail(429, "Too many attempts. Please try again in 15 minutes.");
    }

    const body = await readBody(request);
    if (portal.passwordHash) {
      return fail(409, "This portal is already set up. Reload the page to log in.");
    }
    if (!isSetupKey(body.key, portal)) {
      return fail(403, "This link is no longer valid. Please ask SevenX Labs for a new one.");
    }
    const clientEmail = cleanText(body.email, 200);
    if (!isEmail(clientEmail)) return fail(400, "Please enter a valid email address.");
    const password = cleanPassword(body.password);
    const problem = passwordError(password);
    if (problem) return fail(400, problem);

    const changes = {
      clientName: cleanText(body.name, LIMITS.name) || portal.clientName,
      clientEmail,
      claimedAt: new Date(),
      passwordHash: await hashPassword(password),
      token: createToken(), // the link cannot be used to register again
    };
    // Only one of two people registering at the same moment can win
    const { count } = await prisma.portal.updateMany({
      where: { id: portal.id, token: portal.token, passwordHash: null },
      data: changes,
    });
    if (count === 0) {
      return fail(409, "This portal is already set up. Reload the page to log in.");
    }
    await logPortalActivity(portal.id, "registered");
    // The name we know them by, not the one they just typed
    const client = await getClientName(portal);
    notifyAdmin(
      `${client} portal claimed by ${clientEmail}`,
      [
        ["Client", client],
        ...(changes.clientName ? [["Name", changes.clientName] as const] : []),
        ["Email", clientEmail],
      ],
      { label: "Open SevenX Workspace", url: `${new URL(request.url).origin}/` },
      "They chose their password and can now log in."
    );
    return signIn(
      reply({ ok: true }, 201),
      { ...portal, ...changes },
      body.remember === true ? "kept" : "tab"
    );
  } catch (error) {
    console.error("Portal setup failed:", error);
    return fail(500, "Something went wrong. Please try again.");
  }
}
