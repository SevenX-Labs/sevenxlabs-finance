"use client";

import { useState } from "react";
import { Copy } from "lucide-react";
import { BackupCodes } from "@/components/auth/backup-codes";
import { CodeInput } from "@/components/ui/code-input";

interface Enrollment {
  factorId: string;
  qrCode: string;
  secret: string;
}

export async function postTotp<T>(
  body: Record<string, string>
): Promise<{ data: T | null; error: string | null }> {
  const res = await fetch("/api/security/totp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).catch(() => null);
  const json = await res?.json().catch(() => null);
  return res?.ok
    ? { data: json as T, error: null }
    : { data: null, error: json?.error ?? "Request failed. Please try again." };
}

/** Start button → QR code → first code → backup codes → onDone. */
export function TotpSetup({ onDone }: { onDone: () => void }) {
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = async () => {
    setBusy(true);
    const { data, error } = await postTotp<Enrollment>({ action: "enroll" });
    setEnrollment(data);
    setError(error);
    setBusy(false);
  };

  const verify = async (value: string) => {
    if (!enrollment) return;
    setBusy(true);
    setError(null);
    const { data, error } = await postTotp<{ backupCodes: string[] }>({
      action: "verify",
      factorId: enrollment.factorId,
      code: value,
    });
    if (data) setCodes(data.backupCodes);
    else setCode("");
    setError(error);
    setBusy(false);
  };

  if (codes) return <BackupCodes codes={codes} onDone={onDone} />;

  if (!enrollment) {
    return (
      <div>
        <button
          type="button"
          disabled={busy}
          onClick={start}
          className="min-h-11 w-full rounded-xl bg-accent-600 px-4 text-[13.5px] font-semibold text-accent-contrast hover:bg-accent-700 disabled:opacity-60"
        >
          {busy ? "Preparing…" : "Set up authenticator app"}
        </button>
        {error && (
          <p role="alert" className="mt-2 text-[12.5px] text-rose-600">{error}</p>
        )}
      </div>
    );
  }

  return (
    <ol className="space-y-4 text-left text-[13px] text-zinc-600">
      <li>1. Install Google Authenticator or Authy on your phone.</li>
      <li>
        2. Scan this QR code:
        {/* Supabase returns the QR as an SVG data URI */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={enrollment.qrCode}
          alt="Authenticator QR code"
          className="mx-auto my-3 h-44 w-44 rounded-xl border border-zinc-200 bg-[#fff] p-2"
        />
        Can&apos;t scan? Use this key:
        <span className="mt-1.5 flex items-center gap-2 rounded-lg bg-zinc-50 px-3 py-2">
          <code className="flex-1 font-mono text-[12px] break-all text-zinc-900">
            {enrollment.secret}
          </code>
          <button
            type="button"
            aria-label="Copy key"
            onClick={() =>
              navigator.clipboard?.writeText(enrollment.secret).catch(() => {})
            }
            className="p-1 text-zinc-500 hover:text-zinc-950"
          >
            <Copy className="h-4 w-4" />
          </button>
        </span>
      </li>
      <li>
        3. Enter the 6-digit code from the app:
        <div className="mt-3">
          <CodeInput
            value={code}
            onChange={(v) => {
              setCode(v);
              if (v) setError(null);
            }}
            onComplete={verify}
            disabled={busy}
            invalid={Boolean(error)}
          />
        </div>
        <p role="alert" className="mt-2 min-h-5 text-center text-[12.5px] text-rose-600">
          {error}
        </p>
      </li>
    </ol>
  );
}
