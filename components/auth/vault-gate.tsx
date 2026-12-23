"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Lock } from "lucide-react";
import { CodePrompt } from "@/components/auth/code-prompt";
import { useSession } from "@/components/auth/session-gate";
import { TotpSetup } from "@/components/auth/totp-setup";
import { Card } from "@/components/ui/card";

const RENEW_MS = 60_000;
const ENDPOINT = "/api/workspace/vault/session";

type GateState = "checking" | "locked" | "setup" | "open" | "error";

/**
 * Asks for an authenticator code before showing the vault. The server holds the
 * real lock (see lib/auth/vault-cookie.ts); this keeps it alive while the vault
 * is visible and reflects when it lapses.
 */
export function VaultGate({
  onOpen,
  onClose,
  children,
}: {
  onOpen: () => Promise<void>;
  onClose: () => void;
  children: ReactNode;
}) {
  const { locked: sessionLocked } = useSession();
  const [state, setState] = useState<GateState>("checking");

  const check = useCallback(async () => {
    const res = await fetch(ENDPOINT, { cache: "no-store" }).catch(() => null);
    if (!res?.ok) return setState("error");
    const data = (await res.json()) as { unlocked: boolean; totpEnabled: boolean };
    if (data.unlocked) {
      await onOpen();
      setState("open");
    } else {
      onClose();
      setState(data.totpEnabled ? "locked" : "setup");
    }
  }, [onOpen, onClose]);

  // Runs on mount, and again after a session lock lifts (which locks the vault)
  useEffect(() => {
    if (sessionLocked) return;
    const t = setTimeout(check, 0);
    return () => clearTimeout(t);
  }, [sessionLocked, check]);

  useEffect(() => {
    if (state !== "open" || sessionLocked) return;
    const renew = async () => {
      if (document.visibilityState !== "visible") return;
      const res = await fetch(ENDPOINT, { method: "PUT" }).catch(() => null);
      if (res && !res.ok) await check();
    };
    const interval = setInterval(renew, RENEW_MS);
    document.addEventListener("visibilitychange", renew);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", renew);
    };
  }, [state, sessionLocked, check]);

  const unlock = async (code: string): Promise<string | null> => {
    const res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    }).catch(() => null);
    if (res?.ok) {
      await onOpen();
      setState("open");
      return null;
    }
    const body = await res?.json().catch(() => null);
    return body?.error ?? "Could not reach the server.";
  };

  const lockVault = async () => {
    onClose();
    setState("locked");
    await fetch(ENDPOINT, { method: "DELETE" }).catch(() => {});
  };

  if (state === "open" && !sessionLocked) {
    return (
      <div className="space-y-3">
        <div className="flex justify-end">
          <button
            type="button"
            onClick={lockVault}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3.5 text-[12.5px] font-medium text-zinc-700 hover:border-zinc-300 hover:text-zinc-950"
          >
            <Lock className="h-3.5 w-3.5" /> Lock vault
          </button>
        </div>
        {children}
      </div>
    );
  }

  if (state === "checking" || sessionLocked) {
    return <div className="h-72 animate-pulse rounded-2xl border border-zinc-200/60 bg-white" />;
  }

  return (
    <Card className="mx-auto max-w-md p-7">
      <div className="text-center">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 text-zinc-700">
        <Lock className="h-5 w-5" />
      </span>
      <h2 className="mt-4 text-[18px] font-bold text-zinc-950">
        Vault is protected
      </h2>
      {state === "error" ? (
        <>
          <p className="mt-1.5 text-[13.5px] text-zinc-500">
            Could not check the vault.
          </p>
          <button
            type="button"
            onClick={check}
            className="mt-4 min-h-10 rounded-full bg-zinc-950 px-5 text-[13px] font-semibold text-white"
          >
            Retry
          </button>
        </>
      ) : (
        <>
          <p className="mt-1.5 mb-5 text-[13.5px] text-zinc-500">
            {state === "locked"
              ? "Enter the 6-digit code from your authenticator app to see saved credentials."
              : "Add an authenticator app to open the vault. You'll enter its code each time."}
          </p>
          {state === "locked" ? (
            <CodePrompt onSubmit={unlock} autoFocus />
          ) : (
            <TotpSetup onDone={check} />
          )}
        </>
      )}
      </div>
    </Card>
  );
}
