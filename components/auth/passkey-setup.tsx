"use client";

import { useState } from "react";
import { Check, Fingerprint, ShieldCheck } from "lucide-react";
import {
  AuthCard,
  PRIMARY_BUTTON,
  SECONDARY_BUTTON,
} from "@/components/auth/auth-card";
import { StepUp, getTwoFactor } from "@/components/auth/step-up";
import { getDeviceName } from "@/lib/device-info";
import { registerPasskey } from "@/lib/auth/passkey";
import { hardNavigate } from "@/lib/auth/navigate";

const goHome = () => hardNavigate("/");

/** Read by /auth/callback, so skipping is only asked for once per browser. */
const skip = () => {
  document.cookie = "sx-passkey-offered=1; path=/; max-age=31536000; samesite=lax";
  goHome();
};

export function PasskeySetup() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ device: string; date: string } | null>(null);

  const [needsCode, setNeedsCode] = useState(false);

  const setUp = async () => {
    setBusy(true);
    setError(null);
    const twoFactor = await getTwoFactor();
    if (twoFactor?.enabled && !twoFactor.elevated) {
      setNeedsCode(true);
      setBusy(false);
      return;
    }
    const result = await registerPasskey();
    if (result.ok) {
      setDone({
        device: getDeviceName(navigator.userAgent),
        date: new Date().toLocaleDateString("en-IN", { dateStyle: "medium" }),
      });
    } else {
      setError(result.error);
    }
    setBusy(false);
  };

  if (done) {
    return (
      <AuthCard>
        <div className="text-center">
          <ShieldCheck className="mx-auto h-10 w-10 text-emerald-600" />
          <h1 className="mt-4 font-heading text-[21px] font-bold text-zinc-950">
            Passkey set up
          </h1>
          <p className="mt-2 text-[14px] text-zinc-500">
            Next time, sign in with just your fingerprint, face or device PIN.
          </p>
          <p className="mt-5 rounded-xl bg-zinc-50 px-4 py-3 text-[13px] text-zinc-600">
            {done.device} · Added {done.date}
          </p>
          <button type="button" onClick={goHome} className={`mt-6 ${PRIMARY_BUTTON}`}>
            Continue to dashboard
          </button>
          <p className="mt-4 text-[12.5px] text-zinc-500">
            Add more devices in Settings → Devices.
          </p>
        </div>
      </AuthCard>
    );
  }

  if (needsCode) {
    return (
      <AuthCard>
        <StepUp
          onCancel={() => setNeedsCode(false)}
          onVerified={() => {
            setNeedsCode(false);
            void setUp();
          }}
        />
      </AuthCard>
    );
  }

  return (
    <AuthCard>
      <h1 className="text-center font-heading text-[21px] font-bold text-zinc-950">
        Secure your account
      </h1>
      <p className="mt-2 text-center text-[14px] text-zinc-500">
        Set up a passkey to sign in with just your fingerprint next time.
      </p>
      <ul className="mx-auto mt-6 w-fit space-y-2.5 text-[14px] text-zinc-700">
        {["No password to remember", "Phishing-proof", "Works on all your devices"].map(
          (text) => (
            <li key={text} className="flex items-center gap-2.5">
              <Check className="h-4 w-4 text-emerald-600" />
              {text}
            </li>
          )
        )}
      </ul>
      <p role="alert" className="mt-4 mb-3 min-h-5 text-center text-[13px] text-rose-600">
        {error}
      </p>
      <div className="space-y-2.5">
        <button type="button" disabled={busy} onClick={setUp} className={PRIMARY_BUTTON}>
          <Fingerprint className="h-5 w-5" />
          {busy ? "Waiting for your device…" : "Set up passkey"}
        </button>
        <button type="button" disabled={busy} onClick={skip} className={SECONDARY_BUTTON}>
          Skip for now
        </button>
      </div>
    </AuthCard>
  );
}
