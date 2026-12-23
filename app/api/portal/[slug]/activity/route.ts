import { pick } from "@/lib/portal";
import {
  clientRoute,
  fail,
  logPortalActivity,
  readBody,
  reply,
  withinRateLimit,
} from "@/lib/portal-auth";

/** Everything else is logged by the route that does it, so cannot be faked. */
const VIEWS = ["viewed_portal", "viewed_payment_details"] as const;

export const POST = clientRoute([], async (portal, request) => {
  const action = pick(VIEWS, (await readBody(request)).action);
  if (!action) return fail(400, "Unknown action.");
  if (await withinRateLimit(`${portal.id}:view`, 60)) {
    await logPortalActivity(portal.id, action);
  }
  return reply({ ok: true });
});
