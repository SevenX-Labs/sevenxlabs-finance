import { portalPath } from "@/lib/portal";
import { adminRoute, signIn } from "@/lib/portal-auth";

/** Lets the admin look at the portal as the client sees it, without the password. */
export const GET = adminRoute(async (portal) =>
  signIn(
    new Response(null, {
      status: 302,
      headers: { Location: portalPath(portal.slug), "Cache-Control": "no-store" },
    }),
    portal,
    "admin"
  )
);
