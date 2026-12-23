import { NextRequest, NextResponse } from "next/server";
import { rememberDevice } from "@/lib/auth/devices";
import { authorize } from "@/lib/auth/guard";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/**
 * Turns auto-lock off on this device for 30 days. Open to every device, but not
 * to a locked session, which could otherwise unlock itself.
 */
export async function POST() {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;
  try {
    if (!auth.deviceId) {
      return NextResponse.json({ error: "Device not registered" }, { status: 409 });
    }
    const rememberUntil = await rememberDevice(auth.deviceId);
    await logAudit(auth.userId, "device.remembered");
    return NextResponse.json({ rememberUntil });
  } catch (error) {
    console.error("POST /api/admin/remember-device failed:", error);
    return NextResponse.json({ error: "Failed to remember device" }, { status: 500 });
  }
}

/** Admin only: turn auto-lock back on for any device. */
export async function DELETE(request: NextRequest) {
  const auth = await authorize({ admin: true });
  if (auth instanceof NextResponse) return auth;
  try {
    const id = request.nextUrl.searchParams.get("id") ?? "";
    const { count } = UUID.test(id)
      ? await prisma.trustedDevice.updateMany({
          where: { id },
          data: { rememberUntil: null },
        })
      : { count: 0 };
    if (!count) {
      return NextResponse.json({ error: "Device not found" }, { status: 404 });
    }
    await logAudit(auth.userId, "admin.device.forgotten", { id });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/admin/remember-device failed:", error);
    return NextResponse.json({ error: "Failed to update device" }, { status: 500 });
  }
}
