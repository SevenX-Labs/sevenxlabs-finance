import { NextRequest, NextResponse } from "next/server";
import { claimAdmin, verifyAdminPin } from "@/lib/auth/devices";
import { authorize } from "@/lib/auth/guard";
import { logAudit } from "@/lib/audit";

/** The first device to send the right PIN becomes the admin device. */
export async function POST(request: NextRequest) {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;
  try {
    if (!auth.deviceId) {
      return NextResponse.json(
        { error: "This browser isn't registered yet. Reload the page and try again." },
        { status: 409 }
      );
    }
    const body = await request.json().catch(() => null);
    const result = await verifyAdminPin(auth.userId, String(body?.pin ?? ""));
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    if (!(await claimAdmin(auth.deviceId))) {
      return NextResponse.json(
        { error: "Another device is already the admin. Transfer it from there first." },
        { status: 403 }
      );
    }
    await logAudit(auth.userId, "admin.claimed");
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("POST /api/admin/verify-pin failed:", error);
    return NextResponse.json({ error: "Could not check the PIN" }, { status: 500 });
  }
}
