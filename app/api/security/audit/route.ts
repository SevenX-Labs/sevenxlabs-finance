import { NextRequest, NextResponse } from "next/server";
import { authorize } from "@/lib/auth/guard";
import { logAudit, type AuditAction } from "@/lib/audit";

/**
 * Passkey ceremonies run between the browser and Supabase, so the browser has
 * to report them. Everything else is logged by the route that performs it.
 */
const CLIENT_REPORTED: AuditAction[] = [
  "auth.login.passkey",
  "auth.passkey.registered",
  "auth.passkey.removed",
];

export async function POST(request: NextRequest) {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;
  const body = await request.json().catch(() => ({}));
  if (!CLIENT_REPORTED.includes(body.action)) {
    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }
  const device = String(body.device ?? "").slice(0, 120);
  await logAudit(auth.userId, body.action, device ? { device } : {});
  return NextResponse.json({ ok: true });
}
