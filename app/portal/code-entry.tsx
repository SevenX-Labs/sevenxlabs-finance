"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { send } from "@/lib/portal-client";
import { INPUT, PRIMARY } from "./styles";
import { PortalCard } from "./portal-card";

export function CodeEntry() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const code = new FormData(e.currentTarget).get("code");
    setBusy(true);
    setError(null);
    const res = await send<{ redirect: string }>("/api/portal/verify", "POST", { code });
    if (res.ok) {
      router.push(res.data.redirect);
      return;
    }
    setError(res.error);
    setAttempt((n) => n + 1);
    setBusy(false);
  };

  return (
    <PortalCard
      title="Client Portal"
      text="Enter your portal code to access your project dashboard"
    >
      <form onSubmit={submit} className="mt-6 space-y-3">
        {/* A new key restarts the shake after every failed attempt */}
        <div key={attempt} className={error ? "animate-shake" : undefined}>
          <input
            name="code"
            required
            autoFocus
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            aria-label="Portal code"
            aria-invalid={Boolean(error)}
            aria-describedby="code-error"
            placeholder="Portal code"
            className={`${INPUT} min-h-13 text-center font-mono text-[17px]`}
          />
        </div>
        <p id="code-error" role="alert" className="text-[13px] text-red-600 empty:hidden">
          {error}
        </p>
        <button type="submit" disabled={busy} className={`${PRIMARY} w-full`}>
          {busy ? "Checking…" : "Access Portal"}
        </button>
      </form>
      <p className="mt-6 text-[12px] text-[#666666]">
        Don&apos;t have a code? Contact your project manager.
      </p>
    </PortalCard>
  );
}
