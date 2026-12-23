"use client";

import { getSupabase } from "@/lib/supabase/client";
import { hardNavigate } from "@/lib/auth/navigate";
import { getDeviceName } from "@/lib/device-info";

/** Remembers that this browser has a passkey, so login can lead with it. */
const HAS_PASSKEY_KEY = "sx-has-passkey";

export function hasPasskeyHint(): boolean {
  try {
    return localStorage.getItem(HAS_PASSKEY_KEY) === "1";
  } catch {
    return false;
  }
}

function rememberPasskey() {
  try {
    localStorage.setItem(HAS_PASSKEY_KEY, "1");
  } catch {}
}

export function isPasskeySupported(): boolean {
  return typeof window !== "undefined" && "PublicKeyCredential" in window;
}

function describeError(error: { message: string; name?: string; code?: string }) {
  if (
    error.name === "NotAllowedError" ||
    error.code === "ERROR_CEREMONY_ABORTED" ||
    /not allowed|timed out|abort|cancel/i.test(error.message)
  ) {
    return "Cancelled, or no passkey was found on this device.";
  }
  if (error.code === "ERROR_AUTHENTICATOR_PREVIOUSLY_REGISTERED") {
    return "This device already has a passkey.";
  }
  return error.message;
}

export type PasskeyResult = { ok: true } | { ok: false; error: string };

function report(action: string, device?: string) {
  return fetch("/api/security/audit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, device }),
  }).catch(() => {});
}

export async function loginWithPasskey(): Promise<PasskeyResult> {
  const { error } = await getSupabase().auth.signInWithPasskey();
  if (error) return { ok: false, error: describeError(error) };
  rememberPasskey();
  await report("auth.login.passkey");
  return { ok: true };
}

export async function registerPasskey(): Promise<PasskeyResult> {
  const { auth } = getSupabase();
  const { data, error } = await auth.registerPasskey();
  if (error) return { ok: false, error: describeError(error) };
  const device = getDeviceName(navigator.userAgent);
  await auth.passkey.update({ passkeyId: data.id, friendlyName: device });
  rememberPasskey();
  await report("auth.passkey.registered", device);
  return { ok: true };
}

export async function removePasskey(
  id: string,
  device: string
): Promise<PasskeyResult> {
  const { error } = await getSupabase().auth.passkey.delete({ passkeyId: id });
  if (error) return { ok: false, error: describeError(error) };
  await report("auth.passkey.removed", device);
  return { ok: true };
}

/**
 * Asks for the passkey again: to unlock, or before a dangerous action. Supabase
 * answers with a brand-new session, so the previous one is retired.
 */
export async function reauthenticate(
  previousSessionId: string
): Promise<PasskeyResult> {
  const { auth } = getSupabase();
  const { data: before } = await auth.getSession();
  const { data, error } = await auth.signInWithPasskey();
  if (error) return { ok: false, error: describeError(error) };

  if (before.session && data.user?.id !== before.session.user.id) {
    // Someone else's passkey: start clean instead of showing the wrong account
    hardNavigate("/");
    return { ok: false, error: "Signed in as a different user." };
  }
  const res = await fetch("/api/security/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "replace", previousSessionId }),
  }).catch(() => null);
  return res?.ok
    ? { ok: true }
    : { ok: false, error: "Could not refresh your session. Try again." };
}

export async function signOut(
  scope: "local" | "others" | "global" = "local"
): Promise<boolean> {
  const res = await fetch("/api/auth/sign-out", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ scope }),
  }).catch(() => null);
  if (scope === "others") return Boolean(res?.ok);
  if (scope === "global" && !res?.ok) return false;
  // Clears the cookies even if the server refused (e.g. already revoked)
  await getSupabase().auth.signOut({ scope: "local" });
  hardNavigate("/auth/login");
  return true;
}
