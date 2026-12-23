"use client";

import { useState } from "react";
import { Fingerprint, Lock, Mail } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { signOut, type PasskeyResult } from "@/lib/auth/passkey";

export function SessionLock({
  name,
  email,
  onUnlock,
}: {
  name: string;
  email: string;
  onUnlock: (remember: boolean) => Promise<PasskeyResult>;
}) {
  const [busy, setBusy] = useState(false);
  const [remember, setRemember] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const unlock = async () => {
    setBusy(true);
    setMessage(null);
    const result = await onUnlock(remember);
    if (!result.ok) setMessage(result.error);
    setBusy(false);
  };

  const emailLink = async () => {
    setBusy(true);
    const res = await fetch("/api/auth/magic-link", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    }).catch(() => null);
    setMessage(
      res?.ok
        ? "Check your email and open the link in this browser."
        : "Could not send the link."
    );
    setBusy(false);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="lock-title"
      className="animate-overlay-in fixed inset-0 z-[100] flex items-center justify-center bg-background/60 p-4 backdrop-blur-xl"
    >
      <div className="animate-scale-in w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-7 text-center shadow-2xl">
        <div className="relative mx-auto w-fit">
          <Avatar name={name} email={email} className="h-16 w-16 text-[24px]" />
          <span className="animate-lock absolute -right-1.5 -bottom-1.5 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-zinc-950 text-white">
            <Lock className="h-3.5 w-3.5" />
          </span>
        </div>
        <h2 id="lock-title" className="mt-4 text-[18px] font-bold text-zinc-950">
          Session locked
        </h2>
        <p className="mt-1 text-[13.5px] break-all text-zinc-500">
          {name ? `${name} · ${email}` : email}
        </p>

        <button
          type="button"
          autoFocus
          disabled={busy}
          onClick={unlock}
          className="mt-6 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent-600 px-4 text-[14px] font-semibold text-accent-contrast transition-colors hover:bg-accent-700 disabled:opacity-60"
        >
          <Fingerprint className="h-5 w-5" />
          {busy ? "Waiting…" : "Unlock with passkey"}
        </button>
        <label className="mt-2 flex min-h-10 cursor-pointer items-center justify-center gap-2 text-[13px] text-zinc-600">
          <input
            type="checkbox"
            checked={remember}
            disabled={busy}
            onChange={(e) => setRemember(e.target.checked)}
            className="h-4 w-4 accent-accent-600"
          />
          Don&apos;t auto-lock this device for 30 days
        </label>
        <p role="status" className="mt-1 min-h-5 text-[12.5px] text-zinc-600">
          {message}
        </p>
        <div className="mt-2 flex flex-col gap-1 text-[13px] font-medium text-zinc-500">
          <button
            type="button"
            disabled={busy}
            onClick={emailLink}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 hover:text-zinc-950"
          >
            <Mail className="h-4 w-4" /> Email me a sign-in link
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => signOut()}
            className="min-h-10 hover:text-zinc-950"
          >
            Sign in as different user
          </button>
        </div>
      </div>
    </div>
  );
}
