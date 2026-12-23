import { NextRequest, NextResponse } from "next/server";
import { authorize } from "@/lib/auth/guard";
import {
  createBackupCodes,
  getVerifiedFactorId,
  verifySecondFactor,
} from "@/lib/auth/totp";
import { clearVaultUnlocked, setVaultUnlocked } from "@/lib/auth/vault-cookie";
import { logAudit } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { getAdminSupabase, getServerSupabase } from "@/lib/supabase/server";

const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function GET() {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;
  try {
    const [factorId, backupCodesLeft] = await Promise.all([
      getVerifiedFactorId(),
      prisma.totpBackupCode.count({
        where: { userId: auth.userId, usedAt: null },
      }),
    ]);
    return json({
      enabled: Boolean(factorId),
      elevated: auth.elevated,
      backupCodesLeft,
    });
  } catch (error) {
    console.error("GET /api/security/totp failed:", error);
    return json({ error: "Failed to load two-factor status" }, 500);
  }
}

export async function POST(request: NextRequest) {
  const auth = await authorize();
  if (auth instanceof NextResponse) return auth;

  try {
    const body = await request.json();
    const code = String(body.code ?? "").trim();
    const supabase = await getServerSupabase();

    if (body.action === "enroll") {
      const { data: factors, error: listError } =
        await supabase.auth.mfa.listFactors();
      if (listError) throw listError;
      if (factors.totp.length > 0) {
        return json({ error: "Disable the current authenticator first." }, 409);
      }
      // Clear abandoned attempts, which would block re-enrolling
      for (const f of factors.all) {
        await supabase.auth.mfa.unenroll({ factorId: f.id });
      }
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "Authenticator app",
        issuer: "SevenX Finance",
      });
      if (error) throw error;
      return json({
        factorId: data.id,
        qrCode: data.totp.qr_code,
        secret: data.totp.secret,
      });
    }

    if (body.action === "verify") {
      const { error } = await supabase.auth.mfa.challengeAndVerify({
        factorId: String(body.factorId ?? ""),
        code,
      });
      if (error) return json({ error: "Invalid code. Please try again." }, 400);
      const backupCodes = await createBackupCodes(auth.userId);
      await setVaultUnlocked(auth.sessionId);
      await logAudit(auth.userId, "auth.totp.enabled");
      return json({ backupCodes });
    }

    // Raises this session to AAL2, which Supabase wants for passkey changes.
    // Backup codes are ours, not Supabase's, so they cannot do that.
    if (body.action === "step-up") {
      if (!/^\d{6}$/.test(code)) {
        return json({ error: "Enter the 6-digit authenticator code." }, 400);
      }
      const result = await verifySecondFactor(auth, code);
      if (!result.ok) return json({ error: result.error }, result.status);
      await logAudit(auth.userId, "auth.totp.verified");
      return json({ ok: true });
    }

    if (body.action === "disable") {
      const result = await verifySecondFactor(auth, code);
      if (!result.ok) return json({ error: result.error }, result.status);

      if (result.method === "totp") {
        const { error } = await supabase.auth.mfa.unenroll({
          factorId: result.factorId,
        });
        if (error) throw error;
      } else {
        // Supabase only lets a TOTP-verified session remove a factor. With a
        // backup code (lost phone) the service role has to do it.
        const admin = getAdminSupabase();
        if (!admin) {
          return json(
            {
              error:
                "Removing a lost authenticator needs SUPABASE_SERVICE_ROLE_KEY on the server.",
            },
            501
          );
        }
        const { error } = await admin.auth.admin.mfa.deleteFactor({
          id: result.factorId,
          userId: auth.userId,
        });
        if (error) throw error;
      }
      await prisma.totpBackupCode.deleteMany({ where: { userId: auth.userId } });
      await clearVaultUnlocked();
      await logAudit(auth.userId, "auth.totp.disabled");
      return json({ ok: true });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (error) {
    console.error("POST /api/security/totp failed:", error);
    return json({ error: "Two-factor request failed" }, 500);
  }
}
