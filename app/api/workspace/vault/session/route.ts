import { NextRequest, NextResponse } from "next/server";
import { authorize } from "@/lib/auth/guard";
import { getVerifiedFactorId, verifySecondFactor } from "@/lib/auth/totp";
import {
  clearVaultUnlocked,
  isVaultUnlocked,
  setVaultUnlocked,
} from "@/lib/auth/vault-cookie";
import { logAudit } from "@/lib/audit";

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** Is the vault open, and if not, is there an authenticator to open it with? */
export async function GET() {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;
  try {
    if (await isVaultUnlocked(auth.sessionId)) {
      return json({ unlocked: true, totpEnabled: true });
    }
    return json({
      unlocked: false,
      totpEnabled: Boolean(await getVerifiedFactorId()),
    });
  } catch (error) {
    console.error("GET /api/workspace/vault/session failed:", error);
    return json({ error: "Failed to check the vault" }, 500);
  }
}

/** Unlock with an authenticator or backup code. */
export async function POST(request: NextRequest) {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;
  try {
    const body = await request.json();
    const result = await verifySecondFactor(auth, String(body.code ?? "").trim());
    if (!result.ok) return json({ error: result.error }, result.status);
    await setVaultUnlocked(auth.sessionId);
    if (result.method === "totp") await logAudit(auth.userId, "auth.totp.verified");
    await logAudit(auth.userId, "vault.accessed", { method: result.method });
    return json({ ok: true });
  } catch (error) {
    console.error("POST /api/workspace/vault/session failed:", error);
    return json({ error: "Failed to unlock the vault" }, 500);
  }
}

/** Renew while the vault is on screen. Cannot revive an expired unlock. */
export async function PUT() {
  const auth = await authorize({ vault: true });
  if (auth instanceof NextResponse) return auth;
  await setVaultUnlocked(auth.sessionId);
  return json({ ok: true });
}

export async function DELETE() {
  const auth = await authorize({ allowLocked: true });
  if (auth instanceof NextResponse) return auth;
  await clearVaultUnlocked();
  return json({ ok: true });
}
