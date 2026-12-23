"use client";

import { useState, type FormEvent } from "react";
import { CodeInput } from "@/components/ui/code-input";

/** Authenticator code entry with a backup-code fallback. */
export function CodePrompt({
  onSubmit,
  autoFocus,
  allowBackupCode = true,
  masked,
}: {
  /** Returns an error message, or null on success. */
  onSubmit: (code: string) => Promise<string | null>;
  autoFocus?: boolean;
  allowBackupCode?: boolean;
  masked?: boolean;
}) {
  const [code, setCode] = useState("");
  const [useBackup, setUseBackup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (value: string) => {
    setBusy(true);
    setError(null);
    const message = await onSubmit(value);
    setBusy(false);
    if (message) {
      setError(message);
      setCode("");
    }
  };
  const change = (value: string) => {
    setCode(value);
    if (value) setError(null);
  };

  return (
    <form
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        if (code) void submit(code);
      }}
    >
      {useBackup ? (
        <input
          autoFocus
          aria-label="Backup code"
          value={code}
          disabled={busy}
          onChange={(e) => change(e.target.value)}
          placeholder="xxxx-xxxx"
          autoComplete="off"
          className="min-h-12 w-full rounded-xl border border-zinc-200 bg-zinc-50 text-center font-mono text-[17px] text-zinc-950 focus:border-accent-600 focus:bg-white focus:outline-none"
        />
      ) : (
        <CodeInput
          value={code}
          onChange={change}
          onComplete={submit}
          disabled={busy}
          invalid={Boolean(error)}
          autoFocus={autoFocus}
          masked={masked}
        />
      )}
      <p role="alert" className="mt-2 min-h-5 text-center text-[12.5px] text-rose-600">
        {error}
      </p>
      <button
        type="submit"
        disabled={busy || (useBackup ? code.length < 8 : code.length < 6)}
        className="mt-2 min-h-11 w-full rounded-xl bg-accent-600 text-[13.5px] font-semibold text-accent-contrast hover:bg-accent-700 disabled:opacity-60"
      >
        {busy ? "Verifying…" : "Verify"}
      </button>
      {allowBackupCode && (
        <button
          type="button"
          onClick={() => {
            setUseBackup(!useBackup);
            setCode("");
            setError(null);
          }}
          className="mt-1 min-h-10 w-full text-center text-[12.5px] font-medium text-zinc-500 hover:text-zinc-950"
        >
          {useBackup ? "Use authenticator code" : "Use backup code"}
        </button>
      )}
    </form>
  );
}
