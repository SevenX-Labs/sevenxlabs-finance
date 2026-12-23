/**
 * Identifies this browser across sign-ins. The value is a secret: together
 * with a session it is what makes a browser "the admin device", so it is
 * httpOnly and never sent to the client. Refer to devices by row id instead.
 *
 * Set by proxy.ts on page loads rather than by API routes: the dashboard fires
 * several first requests in parallel, and each would invent its own id.
 */
export const DEVICE_COOKIE = "sx_device_id";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function parseDeviceId(value: string | undefined): string | null {
  return value && UUID.test(value) ? value.toLowerCase() : null;
}

export const deviceCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  // Not "strict": opening a sign-in link from an email would then arrive
  // without the cookie, and the browser would be given a new identity
  sameSite: "lax",
  path: "/",
  // The longest browsers allow. Renewed on every page load.
  maxAge: 400 * 24 * 60 * 60,
} as const;
