import { portalPath } from "@/lib/portal";
import { adminRoute, withSession } from "@/lib/portal-auth";

/** Lets the admin look at the portal as the client sees it, without the code. */
export const GET = adminRoute(async (portal) =>
  withSession(
    new Response(null, {
      status: 302,
      headers: { Location: portalPath(portal.slug), "Cache-Control": "no-store" },
    }),
    portal.slug,
    portal.token
  )
);
