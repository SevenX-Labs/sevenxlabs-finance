"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import { Fingerprint, Mail } from "lucide-react";
import {
  AuthCard,
  PRIMARY_BUTTON,
  SECONDARY_BUTTON,
} from "@/components/auth/auth-card";
import {
  hasPasskeyHint,
  isPasskeySupported,
  loginWithPasskey,
} from "@/lib/auth/passkey";
import { hardNavigate } from "@/lib/auth/navigate";
import { isSupabaseConfigured } from "@/lib/supabase/config";

const ERRORS: Record<string, string> = {
  link: "That sign-in link is invalid or expired. Open it in the same browser you requested it from, or request a new one.",
  access: "This account does not have access to SevenX Finance.",
};

const subscribe = () => () => {};
const readError = () =>
  ERRORS[new URLSearchParams(window.location.search).get("error") ?? ""] ?? null;

export function LoginPanel() {
  const returning = useSyncExternalStore(subscribe, hasPasskeyHint, () => false);
  const supported = useSyncExternalStore(subscribe, isPasskeySupported, () => true);
  const urlError = useSyncExternalStore(subscribe, readError, () => null);

  const [showEmail, setShowEmail] = useState(false);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const passkeyLogin = async () => {
    setBusy(true);
    setError(null);
    const result = await loginWithPasskey();
    if (result.ok) {
      hardNavigate("/");
      return;
    }
    setError(`${result.error} Sign in with email instead.`);
    setShowEmail(true);
    setBusy(false);
  };

  const sendLink = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/auth/magic-link", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    }).catch(() => null);
    if (res?.ok) setSentTo(email.trim());
    else {
      const body = await res?.json().catch(() => null);
      setError(body?.error ?? "Failed to send login link. Please try again.");
    }
    setBusy(false);
  };

  if (!isSupabaseConfigured) {
    return (
      <AuthCard>
        <p className="text-center text-[14px] text-zinc-600">
          Sign-in is not configured yet. Set{" "}
          <code className="font-mono text-[12.5px]">NEXT_PUBLIC_SUPABASE_URL</code>{" "}
          and{" "}
          <code className="font-mono text-[12.5px]">
            NEXT_PUBLIC_SUPABASE_ANON_KEY
          </code>
          , then redeploy.
        </p>
      </AuthCard>
    );
  }

  if (sentTo) {
    return (
      <AuthCard>
        <div className="text-center">
          <Mail className="mx-auto h-8 w-8 text-accent-600" />
          <h1 className="mt-4 font-heading text-[20px] font-bold text-zinc-950">
            Check your email
          </h1>
          <p className="mt-2 text-[14px] text-zinc-500">
            We sent a login link to{" "}
            <span className="font-medium text-zinc-900">{sentTo}</span>. Open it
            in this browser.
          </p>
          <button
            type="button"
            onClick={() => setSentTo(null)}
            className="mt-6 min-h-10 text-[13.5px] font-medium text-zinc-500 hover:text-zinc-950"
          >
            Use a different email
          </button>
        </div>
      </AuthCard>
    );
  }

  const passkeyFirst = returning && supported;
  const passkeyButton = supported && (
    <button
      type="button"
      disabled={busy}
      onClick={passkeyLogin}
      className={passkeyFirst ? PRIMARY_BUTTON : SECONDARY_BUTTON}
    >
      <Fingerprint className="h-5 w-5" />
      Sign in with passkey
    </button>
  );
  const emailForm = (
    <form onSubmit={sendLink} className="space-y-3">
      <label className="block text-[13px] font-medium text-zinc-700">
        Email
        <input
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@company.com"
          className="mt-1.5 min-h-12 w-full rounded-[10px] border border-zinc-200 bg-white px-4 text-[14.5px] font-normal text-zinc-900 placeholder:text-zinc-400 focus:border-accent-600 focus:outline-none"
        />
      </label>
      <button
        type="submit"
        disabled={busy}
        className={passkeyFirst ? SECONDARY_BUTTON : PRIMARY_BUTTON}
      >
        Continue with email
      </button>
    </form>
  );

  return (
    <AuthCard>
      <h1 className="text-center font-heading text-[22px] font-bold tracking-[-0.02em] text-zinc-950">
        {passkeyFirst ? "Welcome back" : "Welcome to SevenX Finance"}
      </h1>
      <div role="alert" className="mt-4 mb-5">
        {(error ?? urlError) && (
          <p className="rounded-[10px] bg-rose-50 px-3.5 py-2.5 text-center text-[13px] text-rose-700">
            {error ?? urlError}
          </p>
        )}
      </div>

      {passkeyFirst ? passkeyButton : emailForm}
      {supported && (
        <div className="my-5 flex items-center gap-3 text-[12px] text-zinc-400">
          <span className="h-px flex-1 bg-zinc-200" />
          or
          <span className="h-px flex-1 bg-zinc-200" />
        </div>
      )}
      {!passkeyFirst ? (
        passkeyButton
      ) : showEmail ? (
        emailForm
      ) : (
        <button
          type="button"
          onClick={() => setShowEmail(true)}
          className={SECONDARY_BUTTON}
        >
          <Mail className="h-4 w-4" />
          Sign in with email
        </button>
      )}
    </AuthCard>
  );
}
