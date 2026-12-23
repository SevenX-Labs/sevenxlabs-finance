import { NextRequest, NextResponse } from "next/server";
import { authorize } from "@/lib/auth/guard";
import { isRemembered } from "@/lib/auth/devices";
import { revokeSessions } from "@/lib/auth/sessions";
import { clearVaultUnlocked } from "@/lib/auth/vault-cookie";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Current session state. The client uses it to restore the lock on reload. */
export async function GET() {
  const auth = await authorize({ allowLocked: true });
  if (auth instanceof NextResponse) return auth;
  const session = await prisma.userSession.findUnique({
    where: { id: auth.sessionId },
    select: { lockedAt: true },
  });
  return NextResponse.json(
    {
      sessionId: auth.sessionId,
      email: auth.email,
      locked: Boolean(session?.lockedAt),
      remembered: await isRemembered(auth.deviceId),
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

/**
 * action "lock": the API refuses this session until it is replaced.
 * action "replace": called right after a fresh passkey sign-in. That sign-in
 *   creates a new Supabase session, so the old (possibly locked) one is retired.
 */
export async function POST(request: NextRequest) {
  const auth = await authorize({ allowLocked: true });
  if (auth instanceof NextResponse) return auth;

  try {
    const body = await request.json();
    if (body.action === "lock") {
      const { count } = await prisma.userSession.updateMany({
        where: { id: auth.sessionId, lockedAt: null },
        data: { lockedAt: new Date() },
      });
      await clearVaultUnlocked();
      if (count) await logAudit(auth.userId, "auth.session.locked");
      return NextResponse.json({ ok: true });
    }
    if (body.action === "replace") {
      const previous = String(body.previousSessionId ?? "");
      if (!UUID.test(previous) || previous === auth.sessionId) {
        return NextResponse.json({ error: "Invalid session" }, { status: 400 });
      }
      const old = await prisma.userSession.findFirst({
        where: { id: previous, userId: auth.userId },
      });
      if (old) {
        await revokeSessions(auth.userId, [previous]);
        if (old.lockedAt) await logAudit(auth.userId, "auth.session.unlocked");
      }
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (error) {
    console.error("POST /api/security/session failed:", error);
    return NextResponse.json({ error: "Request failed" }, { status: 500 });
  }
}
