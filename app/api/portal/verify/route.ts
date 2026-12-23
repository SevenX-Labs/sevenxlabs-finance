import { requestMeta } from "@/lib/audit";
import { cleanText, portalPath } from "@/lib/portal";
import {
  fail,
  findPortalByToken,
  readBody,
  reply,
  tooMany,
  withinRateLimit,
} from "@/lib/portal-auth";

/** Public: turns a portal code into the client's portal link. */
export async function POST(request: Request) {
  try {
    const { ipAddress } = await requestMeta();
    if (!(await withinRateLimit(`verify:${ipAddress || "unknown"}`, 30))) {
      return tooMany();
    }
    const { code } = await readBody(request);
    const found = await findPortalByToken(cleanText(code, 100));
    if (!found?.available) {
      return reply({ success: false, error: "Invalid or expired portal code" }, 404);
    }
    const { slug, token } = found.portal;
    return reply({ success: true, redirect: portalPath(slug, token) });
  } catch (error) {
    console.error("POST /api/portal/verify failed:", error);
    return fail(500, "Something went wrong. Please try again.");
  }
}
