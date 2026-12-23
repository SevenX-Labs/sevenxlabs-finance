import { findPortalBySlug, reply, withSession } from "@/lib/portal-auth";

export async function POST(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const portal = await findPortalBySlug((await params).slug);
  const response = reply({ ok: true });
  return portal ? withSession(response, portal.slug, null) : response;
}
