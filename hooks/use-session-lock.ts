"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { reauthenticate, type PasskeyResult } from "@/lib/auth/passkey";
import { hardNavigate } from "@/lib/auth/navigate";

const ACTIVITY_KEY = "sx-last-activity";
const IDLE_CHECK_MS = 10_000;
const SERVER_CHECK_MS = 60_000;

interface ServerSession {
  sessionId: string;
  email: string;
  locked: boolean;
  /** Trusted for 30 days: no auto-lock. Locking by hand still works. */
  remembered: boolean;
}

/** Last activity is shared between tabs and tied to one session. */
function readActivity(sessionId: string): number | null {
  try {
    const [sid, at] = (localStorage.getItem(ACTIVITY_KEY) ?? "").split("|");
    return sid === sessionId ? Number(at) : null;
  } catch {
    return null;
  }
}
function writeActivity(sessionId: string) {
  try {
    localStorage.setItem(ACTIVITY_KEY, `${sessionId}|${Date.now()}`);
  } catch {}
}

/**
 * Locks after `timeoutMinutes` without activity in any tab. The lock is also
 * recorded on the server, so reloading or calling the API directly does not
 * get around it.
 */
export function useSessionLock(timeoutMinutes: number | null) {
  const [session, setSession] = useState<ServerSession | null>(null);
  const [locked, setLocked] = useState(false);
  const [remembered, setRemembered] = useState(false);
  const channel = useRef<BroadcastChannel | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const sessionId = session?.sessionId ?? null;

  const lock = useCallback(async () => {
    setLocked(true);
    channel.current?.postMessage("locked");
    await fetch("/api/security/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "lock" }),
    }).catch(() => {});
  }, []);

  const checkServer = useCallback(async () => {
    const res = await fetch("/api/security/session", { cache: "no-store" }).catch(
      () => null
    );
    if (!res) return; // offline: keep the current state
    if (res.status === 401 || res.status === 403) {
      // Signed out from another device
      await getSupabase().auth.signOut({ scope: "local" });
      hardNavigate("/auth/login");
      return;
    }
    if (!res.ok) return;
    const next = (await res.json()) as ServerSession;
    const isNew = sessionIdRef.current !== next.sessionId;
    setRemembered(next.remembered);
    if (next.locked) setLocked(true);
    // Only a different session can lift a lock, never a stale answer
    else if (isNew) setLocked(false);
    if (isNew) {
      sessionIdRef.current = next.sessionId;
      setSession(next);
    }
  }, []);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") void checkServer();
    };
    const first = setTimeout(checkServer, 0);
    const interval = setInterval(onVisible, SERVER_CHECK_MS);
    // Nothing is shown until the first answer, so retry that one sooner
    const retry = setInterval(() => {
      if (sessionIdRef.current) clearInterval(retry);
      else void checkServer();
    }, 4000);
    document.addEventListener("visibilitychange", onVisible);

    const bc = new BroadcastChannel("sx-auth");
    channel.current = bc;
    bc.onmessage = (e) => {
      if (e.data === "locked") setLocked(true);
      else void checkServer();
    };
    return () => {
      clearTimeout(first);
      clearInterval(interval);
      clearInterval(retry);
      document.removeEventListener("visibilitychange", onVisible);
      bc.close();
    };
  }, [checkServer]);

  useEffect(() => {
    if (!sessionId || locked || remembered || timeoutMinutes === null) return;
    const limit = timeoutMinutes * 60_000;
    let lastWrite = 0;

    const isIdle = () => {
      const last = readActivity(sessionId);
      return last !== null && Date.now() - last >= limit;
    };
    const check = () => {
      if (isIdle()) void lock();
    };
    const onActivity = () => {
      if (Date.now() - lastWrite < 2000) return;
      // First input after sleep must lock, not count as activity
      if (isIdle()) return void lock();
      lastWrite = Date.now();
      writeActivity(sessionId);
    };

    if (readActivity(sessionId) === null) writeActivity(sessionId);
    const first = setTimeout(check, 0);
    const interval = setInterval(check, IDLE_CHECK_MS);
    const events = ["mousedown", "mousemove", "keydown", "scroll", "touchstart"];
    events.forEach((e) =>
      window.addEventListener(e, onActivity, { passive: true, capture: true })
    );
    document.addEventListener("visibilitychange", check);
    return () => {
      clearTimeout(first);
      clearInterval(interval);
      events.forEach((e) =>
        window.removeEventListener(e, onActivity, { capture: true })
      );
      document.removeEventListener("visibilitychange", check);
    };
  }, [sessionId, locked, remembered, timeoutMinutes, lock]);

  /** Passkey prompt. Also lifts the lock when there is one. */
  const verify = useCallback(async (
    options: { remember?: boolean } = {}
  ): Promise<PasskeyResult> => {
    if (!sessionId) return { ok: false, error: "Session not ready." };
    const result = await reauthenticate(sessionId);
    if (result.ok) {
      if (options.remember) {
        // If this fails the device simply keeps locking as before
        await fetch("/api/admin/remember-device", { method: "POST" }).catch(
          () => {}
        );
      }
      await checkServer();
      channel.current?.postMessage("unlocked");
    }
    return result;
  }, [sessionId, checkServer]);

  return { session, locked, lock, verify };
}
