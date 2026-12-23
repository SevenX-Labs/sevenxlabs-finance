import { NextRequest, NextResponse } from "next/server";
import { transferAdmin } from "@/lib/auth/devices";
import { authorize } from "@/lib/auth/guard";
import { logAudit } from "@/lib/audit";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Hands the admin role to another device. This one loses it. */
export async function POST(request: NextRequest) {
  const auth = await authorize({ admin: true });
  if (auth instanceof NextResponse) return auth;
  try {
    const body = await request.json().catch(() => null);
    const target = String(body?.id ?? "");
    if (
      !auth.deviceId ||
      !UUID.test(target) ||
      !(await transferAdmin(auth.deviceId, target))
    ) {
      return NextResponse.json({ error: "Device not found" }, { status: 404 });
    }
    await logAudit(auth.userId, "admin.transferred", { to: target });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("POST /api/admin/transfer failed:", error);
    return NextResponse.json({ error: "Failed to transfer admin" }, { status: 500 });
  }
}
