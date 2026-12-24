/** The client's session cookie. No server-only imports: proxy.ts uses it too. */

export const PORTAL_COOKIE = "sx_portal_token";
export const TOKEN = /^[A-Za-z0-9_-]{16}$/;

/** Counted from the last visit: proxy.ts renews it each time the portal opens. */
const SESSION_SECONDS = 90 * 24 * 60 * 60;

/**
 * Two cookies of the same name, one for the page and one for its API. The paths
 * keep portals apart, so opening one does not sign you out of another.
 */
export function withSession<T extends Response>(response: T, slug: string, token: string | null): T {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  const age = token ? SESSION_SECONDS : 0;
  for (const path of [`/portal/${slug}`, `/api/portal/${slug}`]) {
    response.headers.append(
      "Set-Cookie",
      `${PORTAL_COOKIE}=${token ?? ""}; Path=${path}; Max-Age=${age}; HttpOnly; SameSite=Lax${secure}`
    );
  }
  return response;
}
