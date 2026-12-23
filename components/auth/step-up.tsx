"use client";

import { CodePrompt } from "@/components/auth/code-prompt";
import { postTotp } from "@/components/auth/totp-setup";

/**
 * Once an authenticator is enabled, Supabase only lets a session that has
 * entered a code add or remove passkeys.
 */
export async function getTwoFactor(): Promise<{
  enabled: boolean;
  elevated: boolean;
} | null> {
  const res = await fetch("/api/security/totp", { cache: "no-store" }).catch(
    () => null
  );
  return res?.ok ? res.json() : null;
}

export function StepUp({
  onVerified,
  onCancel,
}: {
  onVerified: () => void;
  onCancel: () => void;
}) {
  return (
    <div>
      <p className="mb-3 text-center text-[12.5px] text-zinc-600">
        Enter the code from your authenticator app to continue.
      </p>
      <CodePrompt
        autoFocus
        allowBackupCode={false}
        onSubmit={async (code) => {
          const { error } = await postTotp({ action: "step-up", code });
          if (!error) onVerified();
          return error;
        }}
      />
      <button
        type="button"
        onClick={onCancel}
        className="mt-1 min-h-10 w-full text-[12.5px] font-medium text-zinc-500 hover:text-zinc-950"
      >
        Cancel
      </button>
    </div>
  );
}
