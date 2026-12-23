"use client";

import { useCallback, useEffect, useState } from "react";
import { Laptop, Plus, Smartphone } from "lucide-react";
import { StepUp, getTwoFactor } from "@/components/auth/step-up";
import { useSession } from "@/components/auth/session-gate";
import { Panel, dangerButton, smallButton } from "@/components/settings/ui";
import {
  isPasskeySupported,
  registerPasskey,
  removePasskey,
  signOut,
} from "@/lib/auth/passkey";
import { isMobileDevice } from "@/lib/device-info";
import { getSupabase } from "@/lib/supabase/client";

interface Passkey {
  id: string;
  friendly_name?: string;
  created_at: string;
  last_used_at?: string;
}
interface DeviceSession {
  id: string;
  deviceName: string;
  lastActiveAt: string;
  isCurrent: boolean;
}

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });

function DeviceIcon({ name }: { name: string }) {
  const Icon = isMobileDevice(name) ? Smartphone : Laptop;
  return <Icon className="mt-0.5 h-4.5 w-4.5 shrink-0 text-zinc-400" />;
}

export function DevicesSection({
  onShowToast,
}: {
  onShowToast: (message: string) => void;
}) {
  const { verify } = useSession();
  const [passkeys, setPasskeys] = useState<Passkey[] | null>(null);
  const [sessions, setSessions] = useState<DeviceSession[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  // What to do once an authenticator code has been entered
  const [pending, setPending] = useState<"register" | Passkey | null>(null);

  const load = useCallback(async () => {
    const [keys, res] = await Promise.all([
      getSupabase().auth.passkey.list(),
      fetch("/api/security/sessions", { cache: "no-store" }).catch(() => null),
    ]);
    setPasskeys(keys.data);
    if (res?.ok) setSessions(await res.json());
    setFailed(Boolean(keys.error) || !res?.ok);
  }, []);
  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  const run = async (action: () => Promise<string>) => {
    setBusy(true);
    onShowToast(await action());
    await load();
    setBusy(false);
  };

  const register = () =>
    run(async () => {
      const result = await registerPasskey();
      return result.ok ? "Passkey registered" : result.error;
    });

  const startRegister = async () => {
    const twoFactor = await getTwoFactor();
    if (twoFactor?.enabled && !twoFactor.elevated) setPending("register");
    else await register();
  };

  // Removing always needs fresh proof: a code if there is an authenticator
  // (a passkey sign-in would start a session Supabase won't accept), else a passkey
  const startRemove = async (key: Passkey) => {
    const twoFactor = await getTwoFactor();
    if (twoFactor?.enabled) setPending(key);
    else await remove(key, true);
  };

  const remove = (key: Passkey, withPasskey: boolean) =>
    run(async () => {
      if (withPasskey) {
        const verified = await verify();
        if (!verified.ok) return verified.error;
      }
      const result = await removePasskey(key.id, key.friendly_name ?? "Passkey");
      setRemoving(null);
      return result.ok ? "Passkey removed" : result.error;
    });

  const endSession = (id: string) =>
    run(async () => {
      const res = await fetch(`/api/security/sessions?id=${id}`, {
        method: "DELETE",
      }).catch(() => null);
      return res?.ok ? "Session signed out" : "Failed to sign out session";
    });

  const others = sessions?.filter((s) => !s.isCurrent).length ?? 0;
  const loading = <p className="text-[13px] text-zinc-500">Loading…</p>;

  return (
    <>
      {failed && (
        <p role="alert" className="text-[13px] text-rose-600">
          Some device details could not be loaded.
        </p>
      )}
      <Panel title="Passkeys">
        {passkeys === null && !failed && loading}
        {passkeys?.length === 0 && (
          <p className="text-[13px] text-zinc-500">No passkeys yet.</p>
        )}
        {passkeys?.map((key) => {
          const name = key.friendly_name ?? "Passkey";
          return (
            <div key={key.id} className="flex items-start gap-3">
              <DeviceIcon name={name} />
              <div className="min-w-0 flex-1">
                <div className="text-[13.5px] font-medium text-zinc-900">{name}</div>
                <div className="text-[12px] text-zinc-500">
                  Added {formatDate(key.created_at)}
                </div>
                <div className="text-[12px] text-zinc-500">
                  {key.last_used_at
                    ? `Last used ${formatDate(key.last_used_at)}`
                    : "Not used yet"}
                </div>
              </div>
              {passkeys.length > 1 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    removing === key.id ? startRemove(key) : setRemoving(key.id)
                  }
                  className={dangerButton}
                >
                  {removing === key.id ? "Confirm" : "Remove"}
                </button>
              )}
            </div>
          );
        })}
        {passkeys?.length === 1 && (
          <p className="text-[12px] text-zinc-500">
            Your only passkey can&apos;t be removed. Add another first.
          </p>
        )}
        {pending && (
          <StepUp
            onCancel={() => setPending(null)}
            onVerified={() => {
              setPending(null);
              void (pending === "register" ? register() : remove(pending, false));
            }}
          />
        )}
        {isPasskeySupported() && !pending && (
          <button type="button" disabled={busy} onClick={startRegister} className={smallButton}>
            <Plus className="h-3.5 w-3.5" /> Register this device
          </button>
        )}
      </Panel>

      <Panel title="Active sessions">
        {sessions === null && !failed && loading}
        {sessions?.map((s) => (
          <div key={s.id} className="flex items-start gap-3">
            <DeviceIcon name={s.deviceName} />
            <div className="min-w-0 flex-1">
              <div className="text-[13.5px] font-medium text-zinc-900">
                {s.deviceName}
              </div>
              <div className="text-[12px] text-zinc-500">
                {s.isCurrent
                  ? "This device · Active now"
                  : `Last active ${formatDate(s.lastActiveAt)}`}
              </div>
            </div>
            {!s.isCurrent && (
              <button
                type="button"
                disabled={busy}
                onClick={() => endSession(s.id)}
                className={dangerButton}
              >
                Sign out
              </button>
            )}
          </div>
        ))}
        {others > 0 && (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              run(async () =>
                (await signOut("others"))
                  ? "Signed out all other devices"
                  : "Sign out failed"
              )
            }
            className={dangerButton}
          >
            Sign out all other devices
          </button>
        )}
      </Panel>
    </>
  );
}
