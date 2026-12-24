import { portalPath } from "@/lib/portal";
import { adminRoute, fail, reply } from "@/lib/portal-auth";
import { emailEnabled, sendEmail } from "@/lib/portal-notify";

/** Emails the client their link: to register, or to log in once they have. */
export const POST = adminRoute(async (portal, request) => {
  if (!emailEnabled()) return fail(400, "Email is not set up yet.");
  if (!portal.clientEmail) return fail(400, "This portal has no client email.");
  const registered = portal.passwordHash !== null;
  const url = `${new URL(request.url).origin}${portalPath(
    portal.slug,
    registered ? null : portal.token
  )}`;
  const sent = await sendEmail(
    portal.clientEmail,
    "Your SevenX Portal",
    [
      "Hello,",
      "Your project portal is ready. You can follow progress, see payments, send requests and share files there.",
      registered
        ? "Log in with your password."
        : "The first time, you choose your email and password. This link is only for you, so please don't forward it.",
    ],
    { label: "Open your portal", url }
  );
  return sent ? reply({ ok: true }) : fail(502, "The email could not be sent.");
});
