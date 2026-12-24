import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isEmailAllowed } from "@/lib/auth/allowlist";
import {
  DEVICE_COOKIE,
  deviceCookieOptions,
  parseDeviceId,
} from "@/lib/auth/device-cookie";
import { PORTAL_COOKIE, TOKEN, withSession } from "@/lib/portal-cookie";
import {
  SUPABASE_ANON_KEY,
  SUPABASE_URL,
  isSupabaseConfigured,
} from "@/lib/supabase/config";

/**
 * First line of defence: refreshes the Supabase session cookie and turns away
 * anyone who is not signed in. API routes check again with authorize(), which
 * also handles revoked and locked sessions.
 */
const PUBLIC_API = ["/api/health", "/api/auth/magic-link"];

const isUnder = (pathname: string, base: string) =>
  pathname === base || pathname.startsWith(`${base}/`);

/** Clients have no account: portal pages and routes check their session. */
function isClientPortal(pathname: string) {
  return (
    isUnder(pathname, "/portal") ||
    (isUnder(pathname, "/api/portal") && !isUnder(pathname, "/api/portal/admin"))
  );
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (isClientPortal(pathname)) {
    // Links from before access codes: /portal/<slug>?key=<token>
    const page = /^\/portal\/([a-z0-9-]+)$/.exec(pathname);
    const key = request.nextUrl.searchParams.get("key");
    if (page && key) {
      return NextResponse.redirect(
        new URL(`/api/portal/${page[1]}/login?key=${encodeURIComponent(key)}`, request.url)
      );
    }
    // Each visit restarts the 90 days, so a regular client is never asked again.
    // The page still checks the token: renewing a stale one lets nobody in.
    const token = request.cookies.get(PORTAL_COOKIE)?.value;
    return page && token && TOKEN.test(token)
      ? withSession(NextResponse.next(), page[1], token)
      : NextResponse.next();
  }
  const isApi = pathname.startsWith("/api/");
  let response = NextResponse.next({ request });
  let signedIn = false;

  if (isSupabaseConfigured) {
    const supabase = createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    });
    const { data } = await supabase.auth.getClaims();
    signedIn = isEmailAllowed(data?.claims?.email);
  }

  // Keep refreshed (or cleared) session cookies on whatever we return
  const withCookies = (res: NextResponse) => {
    response.cookies.getAll().forEach((c) => res.cookies.set(c));
    return res;
  };

  if (isApi) {
    if (signedIn || PUBLIC_API.includes(pathname)) return response;
    return withCookies(
      NextResponse.json(
        { error: "Please sign in.", code: "unauthenticated" },
        { status: 401 }
      )
    );
  }

  const deviceId =
    parseDeviceId(request.cookies.get(DEVICE_COOKIE)?.value) ??
    crypto.randomUUID();
  response.cookies.set(DEVICE_COOKIE, deviceId, deviceCookieOptions);

  if (pathname === "/auth/callback") return response;
  if (pathname === "/auth/login") {
    return signedIn
      ? withCookies(NextResponse.redirect(new URL("/", request.url)))
      : response;
  }
  if (!signedIn) {
    return withCookies(
      NextResponse.redirect(new URL("/auth/login", request.url))
    );
  }
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|robots.txt|portal-sw.js|.*\\.(?:svg|png|ico)$).*)",
  ],
};
