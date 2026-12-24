import { cleanPassword, portalPath } from "@/lib/portal";
import {
  adminRoute,
  fail,
  isAccessCode,
  isPassword,
  normaliseCode,
  readBody,
  reply,
} from "@/lib/portal-auth";
import { emailEnabled, sendEmail } from "@/lib/portal-notify";

/** Only hashes are stored, so the page that shows the code (and password) sends them back. */
export const POST = adminRoute(async (portal, request) => {
  const body = await readBody(request);
  const code = normaliseCode(body.code);
  const password = cleanPassword(body.password);
  if (!emailEnabled()) return fail(400, "Email is not set up yet.");
  if (!portal.clientEmail) return fail(400, "This portal has no client email.");
  if (!(await isAccessCode(code, portal.accessCodeHash))) {
    return fail(409, "This code was replaced. Generate a new one.");
  }
  if (password && !(await isPassword(password, portal.passwordHash))) {
    return fail(409, "This password was changed.");
  }
  const url = `${new URL(request.url).origin}${portalPath(portal.slug)}`;
  const sent = await sendEmail(
    portal.clientEmail,
    "Your SevenX Portal",
    [
      "Hello,",
      "Your project portal is ready. You can follow progress, see payments, send requests and share files there.",
      `Access Code: ${code}`,
      ...(password ? [`Password: ${password}`] : []),
    ],
    { label: "Open your portal", url }
  );
  return sent ? reply({ ok: true }) : fail(502, "The email could not be sent.");
});
