"use client";

import { useCallback, useEffect, useState } from "react";
import { Laptop, Smartphone } from "lucide-react";
import { CodePrompt } from "@/components/auth/code-prompt";
import { Panel, dangerButton, smallButton } from "@/components/settings/ui";
import { isMobileDevice } from "@/lib/device-info";

interface Device {
  id: string;
  userEmail: string;
  deviceName: string;
  ipAddress: string;
  isAdmin: boolean;
  isCurrent: boolean;
  rememberUntil: string | null;
  lastActiveAt: string;
}
type Access = "checking" | "failed" | "gate" | "admin";
/** A button that has been pressed once and waits for a second press. */
type Confirming = `${"transfer" | "remove"}:${string}` | "revoke-all" | null;

const ACTIVE_MS = 5 * 60_000;

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
const formatDay = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { dateStyle: "medium" });

async function send(
  url: string,
  method: "POST" | "DELETE",
  body?: unknown
): Promise<string | null> {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  }).catch(() => null);
  if (res?.ok) return null;
  const data = await res?.json().catch(() => null);
  return data?.error ?? "Something went wrong. Please try again.";
}

function Tag({ children }: { children: string }) {
  return (
    <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-semibold text-zinc-700">
      {children}
    </span>
  );
}

export function AdminSection({
  onShowToast,
}: {
  onShowToast: (message: string) => void;
}) {
  const [access, setAccess] = useState<Access>("checking");
  const [devices, setDevices] = useState<Device[]>([]);
  const [emails, setEmails] = useState<string[] | null>(null);
  const [loadedAt, setLoadedAt] = useState(0);
  const [confirming, setConfirming] = useState<Confirming>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/devices", { cache: "no-store" }).catch(
      () => null
    );
    if (!res?.ok) {
      const body = await res?.json().catch(() => null);
      setAccess(body?.code === "not_admin_device" ? "gate" : "failed");
      return;
    }
    setDevices(await res.json());
    setLoadedAt(Date.now());
    setAccess("admin");
    const list = await fetch("/api/admin/allowed-emails", {
      cache: "no-store",
    }).catch(() => null);
    setEmails(list?.ok ? await list.json() : null);
  }, []);
  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  const run = async (action: Promise<string | null>, done: string) => {
    setBusy(true);
    onShowToast((await action) ?? done);
    setConfirming(null);
    await load();
    setBusy(false);
  };

  if (access === "checking") {
    return <p className="text-[13px] text-zinc-500">Checking admin access…</p>;
  }
  if (access === "failed") {
    return (
      <div role="alert" className="space-y-3 text-[13px] text-rose-600">
        <p>Admin details could not be loaded.</p>
        <button type="button" onClick={() => void load()} className={smallButton}>
          Try again
        </button>
      </div>
    );
  }
  if (access === "gate") {
    return (
      <Panel title="Admin access">
        <p className="text-center text-[13px] text-zinc-600">
          Enter the admin PIN to make this the admin device. Only one device can
          be the admin.
        </p>
        <CodePrompt
          masked
          autoFocus
          allowBackupCode={false}
          onSubmit={async (pin) => {
            const error = await send("/api/admin/verify-pin", "POST", { pin });
            if (!error) {
              onShowToast("This is now the admin device");
              await load();
            }
            return error;
          }}
        />
      </Panel>
    );
  }

  return (
    <>
      <Panel title="Who can sign in">
        {emails === null && (
          <p className="text-[13px] text-zinc-500">Could not load the list.</p>
        )}
        {emails?.map((email) => (
          <p key={email} className="text-[13.5px] font-medium break-all text-zinc-900">
            {email}
          </p>
        ))}
        <p className="text-[12px] text-zinc-500">
          To change this, edit ALLOWED_EMAILS on the server and redeploy.
        </p>
      </Panel>

      <Panel title={`Devices (${devices.length})`}>
        {devices.map((d) => {
          const Icon = isMobileDevice(d.deviceName) ? Smartphone : Laptop;
          const remembered =
            d.rememberUntil && Date.parse(d.rememberUntil) > loadedAt
              ? d.rememberUntil
              : null;
          const active = loadedAt - Date.parse(d.lastActiveAt) < ACTIVE_MS;
          return (
            <div key={d.id} className="flex items-start gap-3">
              <Icon className="mt-0.5 h-4.5 w-4.5 shrink-0 text-zinc-400" />
              <div className="min-w-0 flex-1 text-[12px] text-zinc-500">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[13.5px] font-medium text-zinc-900">
                    {d.deviceName}
                  </span>
                  {d.isAdmin && <Tag>Admin</Tag>}
                  {d.isCurrent && <Tag>This device</Tag>}
                </div>
                <div className="break-all">{d.userEmail}</div>
                <div>
                  {active ? "Active now" : `Last active ${formatDate(d.lastActiveAt)}`}
                  {d.ipAddress && ` · ${d.ipAddress}`}
                </div>
                {remembered && <div>No auto-lock until {formatDay(remembered)}</div>}
                {(remembered || !d.isCurrent) && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {remembered && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          run(
                            send(`/api/admin/remember-device?id=${d.id}`, "DELETE"),
                            "Auto-lock is back on"
                          )
                        }
                        className={smallButton}
                      >
                        Turn auto-lock on
                      </button>
                    )}
                    {!d.isCurrent && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            confirming === `transfer:${d.id}`
                              ? run(
                                  send("/api/admin/transfer", "POST", { id: d.id }),
                                  "Admin transferred"
                                )
                              : setConfirming(`transfer:${d.id}`)
                          }
                          className={smallButton}
                        >
                          {confirming === `transfer:${d.id}`
                            ? "Confirm: give up admin here"
                            : "Make admin"}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            confirming === `remove:${d.id}`
                              ? run(
                                  send(`/api/admin/devices?id=${d.id}`, "DELETE"),
                                  "Device signed out and removed"
                                )
                              : setConfirming(`remove:${d.id}`)
                          }
                          className={dangerButton}
                        >
                          {confirming === `remove:${d.id}` ? "Confirm" : "Remove"}
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </Panel>

      <Panel title="Danger zone" danger>
        <p className="text-[12.5px] text-zinc-600">
          Signs out everyone, on every device except this one.
        </p>
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            confirming === "revoke-all"
              ? run(
                  send("/api/admin/revoke-all", "POST"),
                  "All other devices signed out"
                )
              : setConfirming("revoke-all")
          }
          className={dangerButton}
        >
          {confirming === "revoke-all" ? "Yes, sign everyone out" : "Sign out all other devices"}
        </button>
      </Panel>
    </>
  );
}
