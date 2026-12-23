import { portalPath } from "@/lib/portal";
import { adminRoute, fail, isAccessCode, normaliseCode, readBody, reply } from "@/lib/portal-auth";
import { emailEnabled, sendEmail } from "@/lib/portal-notify";

/** Only the hash is stored, so the page that shows the code sends it back. */
export const POST = adminRoute(async (portal, request) => {
  const code = normaliseCode((await readBody(request)).code);
  if (!emailEnabled()) return fail(400, "Email is not set up yet.");
  if (!portal.clientEmail) return fail(400, "This portal has no client email.");
  if (!(await isAccessCode(code, portal.accessCodeHash))) {
    return fail(409, "This code was replaced. Generate a new one.");
  }
  const url = `${new URL(request.url).origin}${portalPath(portal.slug)}`;
  const sent = await sendEmail(
    portal.clientEmail,
    "Your SevenX Portal",
    [
      "Hello,",
      "Your project portal is ready. You can follow progress, see payments, send requests and share files there.",
      `Access Code: ${code}`,
    ],
    { label: "Open your portal", url }
  );
  return sent ? reply({ ok: true }) : fail(502, "The email could not be sent.");
});
