import { findPortalBySlug, reply, signOut } from "@/lib/portal-auth";

export async function POST(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const portal = await findPortalBySlug((await params).slug);
  const response = reply({ ok: true });
  return portal ? signOut(response, portal) : response;
}
