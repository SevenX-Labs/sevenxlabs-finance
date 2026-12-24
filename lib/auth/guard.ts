import "server-only";
import { after, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requestMeta } from "@/lib/audit";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getServerSupabase } from "@/lib/supabase/server";
import { isEmailAllowed } from "./allowlist";
import { isAdminDevice, registerDevice } from "./devices";
import { isVaultUnlocked } from "./vault-cookie";

export interface AuthContext {
  userId: string;
  email: string;
  sessionId: string;
  /** trusted_devices row id; null until the browser has a device cookie. */
  deviceId: string | null;
  /** Unix seconds of the most recent sign-in or MFA step in this session. */
  authenticatedAt: number;
  /** True once an authenticator code was entered in this session (AAL2). */
  elevated: boolean;
}

const deny = (status: number, code: string, error: string) =>
  NextResponse.json(
    { error, code },
    { status, headers: { "Cache-Control": "no-store" } }
  );

const TOUCH_INTERVAL_MS = 60_000;

/**
 * Every API route calls this first. Returns the caller, or the response to
 * send back:
 *   401 unauthenticated / revoked, 403 not on the allow-list or (with
 *   `admin`) not the admin device,
 *   423 session locked or vault locked.
 */
export async function authorize(
  options: { allowLocked?: boolean; vault?: boolean; admin?: boolean } = {}
): Promise<AuthContext | NextResponse> {
  if (!isSupabaseConfigured) {
    return deny(503, "auth_not_configured", "Sign-in is not configured.");
  }

  try {
    const supabase = await getServerSupabase();
    const { data } = await supabase.auth.getClaims();
    const claims = data?.claims;
    if (!claims?.sub || !claims.session_id) {
      return deny(401, "unauthenticated", "Please sign in.");
    }
    if (!isEmailAllowed(claims.email)) {
      return deny(403, "not_allowed", "This account does not have access.");
    }

    const userId = claims.sub;
    const sessionId = claims.session_id;
    let session = await prisma.userSession.findUnique({
      where: { id: sessionId },
    });
    if (!session) {
      const { ipAddress, deviceName } = await requestMeta();
      // The dashboard fires several first requests in parallel, and Prisma's
      // upsert is not atomic; ON CONFLICT DO NOTHING is
      await prisma.userSession.createMany({
        data: [{ id: sessionId, userId, ipAddress, deviceName }],
        skipDuplicates: true,
      });
      session = await prisma.userSession.findUniqueOrThrow({
        where: { id: sessionId },
      });
    }
    if (session.revokedAt) {
      return deny(401, "session_revoked", "This session was signed out.");
    }
    if (session.lockedAt && !options.allowLocked) {
      return deny(423, "session_locked", "Session is locked.");
    }
    // Here rather than in the sign-in handlers: passkey sign-ins go straight to
    // Supabase, and sessions from before this feature need a device too
    let deviceId = session.deviceId;
    if (!deviceId) {
      deviceId = await registerDevice(userId, claims.email ?? "");
      if (deviceId) {
        await prisma.userSession.update({
          where: { id: sessionId },
          data: { deviceId },
        });
      }
    }
    if (options.admin && !(await isAdminDevice(deviceId))) {
      return deny(403, "not_admin_device", "This is not the admin device.");
    }
    if (options.vault && !(await isVaultUnlocked(sessionId))) {
      return deny(423, "vault_locked", "Vault is locked.");
    }
    if (Date.now() - session.lastActiveAt.getTime() > TOUCH_INTERVAL_MS) {
      const data = { lastActiveAt: new Date() };
      // Nobody waits for this, so it runs once the response is on its way
      after(() =>
        Promise.all([
          prisma.userSession.updateMany({ where: { id: sessionId }, data }),
          deviceId && prisma.trustedDevice.updateMany({ where: { id: deviceId }, data }),
        ]).catch((error) => console.error("Session touch failed:", error))
      );
    }

    const amr = (claims.amr ?? []) as (string | { timestamp?: number })[];
    const authenticatedAt = Math.max(
      0,
      ...amr.map((m) => (typeof m === "object" ? (m.timestamp ?? 0) : 0))
    );
    return {
      userId,
      email: claims.email ?? "",
      sessionId,
      deviceId,
      authenticatedAt,
      elevated: claims.aal === "aal2",
    };
  } catch (error) {
    // Fail closed
    console.error("authorize() failed:", error);
    return deny(500, "auth_error", "Could not verify your session.");
  }
}
