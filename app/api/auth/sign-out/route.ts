import { NextRequest, NextResponse } from "next/server";
import { authorize } from "@/lib/auth/guard";
import { revokeSessions } from "@/lib/auth/sessions";
import { clearVaultUnlocked } from "@/lib/auth/vault-cookie";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { getServerSupabase } from "@/lib/supabase/server";

/** scope: "local" = this session, "others" = all but this, "global" = all */
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  const scope: "local" | "others" | "global" =
    body.scope === "others" || body.scope === "global" ? body.scope : "local";

  // A locked session may end itself, but not reach other devices
  const auth = await authorize({ allowLocked: scope === "local" });
  if (auth instanceof NextResponse) return auth;

  try {
    const { userId, sessionId } = auth;
    await logAudit(
      userId,
      scope === "local" ? "auth.logout" : "sessions.revoked",
      { scope }
    );

    const supabase = await getServerSupabase();
    const { error } = await supabase.auth.signOut({ scope });
    if (error) throw error;

    const targets =
      scope === "local"
        ? [sessionId]
        : (
            await prisma.userSession.findMany({
              where: {
                userId,
                revokedAt: null,
                ...(scope === "others" ? { id: { not: sessionId } } : {}),
              },
              select: { id: true },
            })
          ).map((s) => s.id);
    await revokeSessions(userId, targets);
    if (scope !== "others") await clearVaultUnlocked();

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("POST /api/auth/sign-out failed:", error);
    return NextResponse.json({ error: "Sign out failed" }, { status: 500 });
  }
}
