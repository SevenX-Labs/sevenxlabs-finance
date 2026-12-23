"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { CodePrompt } from "@/components/auth/code-prompt";
import { useSession } from "@/components/auth/session-gate";
import { TotpSetup, postTotp } from "@/components/auth/totp-setup";
import { useSettings } from "@/components/settings/settings-context";
import { Panel, SelectRow, dangerButton, smallButton } from "@/components/settings/ui";
import { signOut } from "@/lib/auth/passkey";
import type { SettingsPatch } from "@/lib/settings";
import { getSupabase } from "@/lib/supabase/client";

const LOCK_OPTIONS = [
  { value: 5 as const, label: "5 minutes" },
  { value: 10 as const, label: "10 minutes" },
  { value: 15 as const, label: "15 minutes" },
  { value: 30 as const, label: "30 minutes" },
  { value: 60 as const, label: "1 hour" },
];

export function SecuritySection({
  save,
  onManageDevices,
  onShowToast,
}: {
  save: (p: SettingsPatch) => void;
  onManageDevices: () => void;
  onShowToast: (message: string) => void;
}) {
  const { settings } = useSettings();
  const { lock } = useSession();
  const [passkeys, setPasskeys] = useState<number | null>(null);
  const [totp, setTotp] = useState<{ enabled: boolean; backupCodesLeft: number } | null>(null);
  // What to do once the current authenticator is confirmed
  const [confirming, setConfirming] = useState<"disable" | "reconfigure" | null>(null);
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  const load = useCallback(async () => {
    const [keys, res] = await Promise.all([
      getSupabase().auth.passkey.list(),
      fetch("/api/security/totp", { cache: "no-store" }).catch(() => null),
    ]);
    setPasskeys(keys.data?.length ?? null);
    if (res?.ok) setTotp(await res.json());
  }, []);
  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  const disable = async (code: string) => {
    const { error } = await postTotp({ action: "disable", code });
    if (error) return error;
    setConfirming(null);
    onShowToast(
      confirming === "reconfigure"
        ? "Old authenticator removed. Set up the new one."
        : "Two-factor authentication disabled"
    );
    await load();
    return null;
  };

  return (
    <>
      <Panel title="Passkey (primary login)">
        <p className="text-[13.5px] font-semibold text-zinc-900">
          {passkeys === null
            ? "Checking…"
            : passkeys > 0
              ? `Enabled on ${passkeys} ${passkeys === 1 ? "device" : "devices"}`
              : "Not set up"}
        </p>
        <p className="text-[12.5px] text-zinc-500">
          Sign in with your fingerprint, face or device PIN. No password needed.
        </p>
        <button type="button" onClick={onManageDevices} className={smallButton}>
          {passkeys === 0 ? "Add a passkey" : "Manage devices"}
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </Panel>

      <Panel title="Two-factor authentication">
        <p className="text-[13.5px] font-semibold text-zinc-900">
          {totp === null ? "Checking…" : totp.enabled ? "Authenticator enabled" : "Not set up"}
        </p>
        <p className="text-[12.5px] text-zinc-500">
          Required to open the vault.
          {totp?.enabled && ` ${totp.backupCodesLeft} backup codes left.`}
        </p>
        {totp && !totp.enabled && <TotpSetup onDone={load} />}
        {totp?.enabled && !confirming && (
          <div className="flex gap-2">
            <button type="button" onClick={() => setConfirming("reconfigure")} className={smallButton}>
              Reconfigure
            </button>
            <button type="button" onClick={() => setConfirming("disable")} className={dangerButton}>
              Disable
            </button>
          </div>
        )}
        {totp?.enabled && confirming && (
          <div>
            <p className="mb-3 text-[12.5px] text-zinc-600">
              Enter a code from your current authenticator to{" "}
              {confirming === "disable" ? "disable it" : "replace it"}.
            </p>
            <CodePrompt onSubmit={disable} autoFocus />
            <button
              type="button"
              onClick={() => setConfirming(null)}
              className="min-h-10 w-full text-[12.5px] font-medium text-zinc-500 hover:text-zinc-950"
            >
              Cancel
            </button>
          </div>
        )}
      </Panel>

      <Panel title="Recovery">
        <p className="text-[12.5px] text-zinc-500">
          If you lose every device, sign in with a link sent to{" "}
          <span className="font-medium break-all text-zinc-900">{settings.email}</span>.
        </p>
      </Panel>

      <Panel title="Session">
        <SelectRow
          label="Auto-lock after"
          value={settings.autoLockMinutes}
          options={LOCK_OPTIONS}
          onChange={(autoLockMinutes) => save({ autoLockMinutes })}
        />
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void lock()} className={smallButton}>
            Lock now
          </button>
          {confirmSignOut ? (
            <>
              <button
                type="button"
                onClick={async () => {
                  if (!(await signOut("global"))) onShowToast("Sign out failed");
                }}
                className={dangerButton}
              >
                Yes, sign out everywhere
              </button>
              <button type="button" onClick={() => setConfirmSignOut(false)} className={smallButton}>
                Cancel
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setConfirmSignOut(true)} className={dangerButton}>
              Sign out all devices
            </button>
          )}
        </div>
      </Panel>
    </>
  );
}
