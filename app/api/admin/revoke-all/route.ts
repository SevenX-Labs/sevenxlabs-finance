import { NextResponse } from "next/server";
import { authorize } from "@/lib/auth/guard";
import { revokeSessionsWhere } from "@/lib/auth/sessions";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

/** Signs out every other device of every user. */
export async function POST() {
  const auth = await authorize({ admin: true });
  if (auth instanceof NextResponse) return auth;
  try {
    // authorize() already implies this; without it the delete would hit all rows
    if (!auth.deviceId) throw new Error("Admin session without a device");
    // By session, not by device: some sessions may have no device
    await revokeSessionsWhere({ id: { not: auth.sessionId } });
    await prisma.trustedDevice.deleteMany({
      where: { id: { not: auth.deviceId } },
    });
    await logAudit(auth.userId, "sessions.revoked", { scope: "all-devices" });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("POST /api/admin/revoke-all failed:", error);
    return NextResponse.json({ error: "Failed to sign out devices" }, { status: 500 });
  }
}
