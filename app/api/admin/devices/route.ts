import { NextRequest, NextResponse } from "next/server";
import { authorize } from "@/lib/auth/guard";
import { revokeSessionsWhere } from "@/lib/auth/sessions";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Every device of every user. */
export async function GET() {
  const auth = await authorize({ admin: true });
  if (auth instanceof NextResponse) return auth;
  try {
    const devices = await prisma.trustedDevice.findMany({
      orderBy: { lastActiveAt: "desc" },
      omit: { deviceId: true, userId: true },
    });
    return NextResponse.json(
      devices.map((d) => ({
        ...d,
        isAdmin: d.isAdmin === true,
        isCurrent: d.id === auth.deviceId,
      })),
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("GET /api/admin/devices failed:", error);
    return NextResponse.json({ error: "Failed to load devices" }, { status: 500 });
  }
}

/** Signs a device out and forgets it. Its owner can still sign in again. */
export async function DELETE(request: NextRequest) {
  const auth = await authorize({ admin: true });
  if (auth instanceof NextResponse) return auth;
  try {
    const id = request.nextUrl.searchParams.get("id") ?? "";
    if (id === auth.deviceId) {
      return NextResponse.json(
        { error: "The admin device can't remove itself." },
        { status: 400 }
      );
    }
    const target = UUID.test(id)
      ? await prisma.trustedDevice.findUnique({ where: { id } })
      : null;
    if (!target) {
      return NextResponse.json({ error: "Device not found" }, { status: 404 });
    }
    // Sessions first: deleting the row is what unlinks them
    await revokeSessionsWhere({ deviceId: id });
    await prisma.trustedDevice.deleteMany({ where: { id } });
    await logAudit(auth.userId, "admin.device.removed", {
      device: target.deviceName,
      email: target.userEmail,
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/admin/devices failed:", error);
    return NextResponse.json({ error: "Failed to remove device" }, { status: 500 });
  }
}
