import "server-only";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";
import { getServerSupabase } from "@/lib/supabase/server";
import type { AuthContext } from "./guard";

const MAX_FAILURES = 10;
const FAILURE_WINDOW_MS = 15 * 60_000;
const BACKUP_CODE_COUNT = 8;

export async function getVerifiedFactorId(): Promise<string | null> {
  const supabase = await getServerSupabase();
  const { data, error } = await supabase.auth.mfa.listFactors();
  if (error) throw error;
  return data.totp[0]?.id ?? null;
}

const normalize = (code: string) => code.toLowerCase().replace(/[^a-z0-9]/g, "");

function hashBackupCode(userId: string, code: string): string {
  const secret = process.env.VAULT_SECRET;
  if (!secret || secret.length < 16) throw new Error("VAULT_SECRET is not set.");
  return crypto
    .createHmac("sha256", secret)
    .update(`backup-code:${userId}:${normalize(code)}`)
    .digest("hex");
}

/** Replaces any earlier codes. The plaintext is returned once, never stored. */
export async function createBackupCodes(userId: string): Promise<string[]> {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const codes = Array.from({ length: BACKUP_CODE_COUNT }, () => {
    const chars = Array.from(
      { length: 8 },
      () => alphabet[crypto.randomInt(alphabet.length)]
    ).join("");
    return `${chars.slice(0, 4)}-${chars.slice(4)}`;
  });
  await prisma.$transaction([
    prisma.totpBackupCode.deleteMany({ where: { userId } }),
    prisma.totpBackupCode.createMany({
      data: codes.map((c) => ({ userId, codeHash: hashBackupCode(userId, c) })),
    }),
  ]);
  return codes;
}

export type SecondFactorResult =
  | { ok: true; method: "totp" | "backup_code"; factorId: string }
  | { ok: false; status: number; error: string };

/** Checks a 6-digit authenticator code or a single-use backup code. */
export async function verifySecondFactor(
  auth: AuthContext,
  code: string
): Promise<SecondFactorResult> {
  const factorId = await getVerifiedFactorId();
  if (!factorId) {
    return { ok: false, status: 409, error: "Set up an authenticator app first." };
  }

  const failures = await prisma.auditLog.count({
    where: {
      userId: auth.userId,
      action: "auth.totp.failed",
      createdAt: { gt: new Date(Date.now() - FAILURE_WINDOW_MS) },
    },
  });
  if (failures >= MAX_FAILURES) {
    return {
      ok: false,
      status: 429,
      error: "Too many wrong codes. Try again in 15 minutes.",
    };
  }

  const digits = code.replace(/\s/g, "");
  if (/^\d{6}$/.test(digits)) {
    const supabase = await getServerSupabase();
    const { error } = await supabase.auth.mfa.challengeAndVerify({
      factorId,
      code: digits,
    });
    if (!error) return { ok: true, method: "totp", factorId };
  } else {
    // Single conditional update, so a code cannot be spent twice in a race
    const { count } = await prisma.totpBackupCode.updateMany({
      where: {
        userId: auth.userId,
        codeHash: hashBackupCode(auth.userId, code),
        usedAt: null,
      },
      data: { usedAt: new Date() },
    });
    if (count === 1) {
      await logAudit(auth.userId, "auth.backup_code.used");
      return { ok: true, method: "backup_code", factorId };
    }
  }

  await logAudit(auth.userId, "auth.totp.failed");
  return { ok: false, status: 400, error: "Invalid code. Please try again." };
}
