import { NextRequest, NextResponse } from "next/server";
import { authorize } from "@/lib/auth/guard";
import { revokeSessions } from "@/lib/auth/sessions";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

const LISTED_FOR_MS = 30 * 24 * 60 * 60 * 1000;

export async function GET() {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;
  try {
    const sessions = await prisma.userSession.findMany({
      where: {
        userId: auth.userId,
        revokedAt: null,
        lastActiveAt: { gt: new Date(Date.now() - LISTED_FOR_MS) },
      },
      orderBy: { lastActiveAt: "desc" },
      select: { id: true, deviceName: true, startedAt: true, lastActiveAt: true },
    });
    return NextResponse.json(
      sessions
        .map((s) => ({ ...s, isCurrent: s.id === auth.sessionId }))
        .sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent)),
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("GET /api/security/sessions failed:", error);
    return NextResponse.json({ error: "Failed to load sessions" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;
  try {
    const id = request.nextUrl.searchParams.get("id") ?? "";
    const target = await prisma.userSession.findFirst({
      where: { id, userId: auth.userId },
    });
    if (!target || id === auth.sessionId) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }
    await revokeSessions(auth.userId, [id]);
    await logAudit(auth.userId, "sessions.revoked", { device: target.deviceName });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/security/sessions failed:", error);
    return NextResponse.json({ error: "Failed to sign out session" }, { status: 500 });
  }
}
