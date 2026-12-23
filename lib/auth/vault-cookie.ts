import "server-only";
import crypto from "crypto";
import { cookies } from "next/headers";

/**
 * Proof that this session recently passed the TOTP gate. Signed, httpOnly and
 * bound to one auth session. It lives five minutes and is renewed while the
 * vault is on screen, so leaving the vault for longer locks it on the server.
 */
const COOKIE = "sx_vault";
export const VAULT_TTL_SECONDS = 5 * 60;

function sign(payload: string): string {
  const secret = process.env.VAULT_SECRET;
  if (!secret || secret.length < 16) throw new Error("VAULT_SECRET is not set.");
  return crypto
    .createHmac("sha256", secret)
    .update(`vault-unlock:${payload}`)
    .digest("base64url");
}

export async function setVaultUnlocked(sessionId: string): Promise<void> {
  const payload = `${sessionId}.${Date.now() + VAULT_TTL_SECONDS * 1000}`;
  (await cookies()).set(COOKIE, `${payload}.${sign(payload)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: VAULT_TTL_SECONDS,
  });
}

export async function clearVaultUnlocked(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

export async function isVaultUnlocked(sessionId: string): Promise<boolean> {
  const [sid, exp, mac] = ((await cookies()).get(COOKIE)?.value ?? "").split(".");
  if (!sid || !exp || !mac || sid !== sessionId) return false;
  const expected = Buffer.from(sign(`${sid}.${exp}`));
  const actual = Buffer.from(mac);
  return (
    actual.length === expected.length &&
    crypto.timingSafeEqual(actual, expected) &&
    Number(exp) > Date.now()
  );
}
