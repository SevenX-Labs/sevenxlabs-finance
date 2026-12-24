"use client";

import { useEffect, useState, type FormEvent } from "react";
import { PortalDialog } from "@/components/portal/portal-access";
import { field, Labelled, primary } from "@/components/portal/shared";
import { smallButton } from "@/components/settings/ui";
import { formatDay, formatMoney, LIMITS } from "@/lib/portal";
import { send } from "@/lib/portal-client";

const ENDPOINT = "/api/notifications/payment-reminder";

/** The address emails to this client go to. Null while loading. */
export function useClientEmail(client: string) {
  const [contact, setContact] = useState<{ email: string; emailEnabled: boolean } | null>(null);
  useEffect(() => {
    let active = true;
    void send<{ email: string; emailEnabled: boolean }>(
      `${ENDPOINT}?client=${encodeURIComponent(client)}`,
      "GET"
    ).then((res) => {
      if (active) setContact(res.ok ? res.data : { email: "", emailEnabled: true });
    });
    return () => {
      active = false;
    };
  }, [client]);
  return contact;
}

export interface ReminderItem {
  id: string;
  label: string;
  amount: number;
  currency?: string;
  dueDate?: string | null;
}

/** Checks a payment reminder before it is emailed. */
export function PaymentReminderModal({
  client,
  items,
  kind,
  onClose,
  notify,
}: {
  client: string;
  items: ReminderItem[];
  kind: "invoiceIds" | "retainerPaymentIds";
  onClose: () => void;
  notify: (message: string) => void;
}) {
  const contact = useClientEmail(client);
  const [typed, setTyped] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const email = typed ?? contact?.email ?? "";
  const off = contact?.emailEnabled === false;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await send(ENDPOINT, "POST", {
      client,
      [kind]: items.map((i) => i.id),
      toEmail: email,
      customNote: note,
    });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    notify(`Reminder sent to ${email.trim()}`);
    onClose();
  };

  return (
    <PortalDialog title={`Payment reminder — ${client}`} onClose={busy ? undefined : onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Labelled label="Send to">
          <input
            type="email"
            required
            maxLength={200}
            autoComplete="off"
            value={email}
            placeholder={contact ? "client@company.com" : "Loading…"}
            onChange={(e) => setTyped(e.target.value)}
            className={field}
          />
        </Labelled>
        <div className="rounded-xl border border-zinc-200 text-[13px]">
          <ul className="max-h-48 divide-y divide-zinc-100 overflow-y-auto px-3.5">
            {items.map((i) => (
              <li key={i.id} className="flex items-start justify-between gap-3 py-2.5">
                <span className="min-w-0 break-words text-zinc-700">
                  {i.label}
                  {i.dueDate && (
                    <span className="block text-[12px] text-zinc-500">
                      Due {formatDay(i.dueDate)}
                    </span>
                  )}
                </span>
                <span className="font-mono font-semibold text-zinc-950">
                  {formatMoney(i.amount, i.currency)}
                </span>
              </li>
            ))}
          </ul>
          <p className="flex justify-between border-t border-zinc-200 px-3.5 py-2.5 font-bold text-zinc-950">
            <span>Total due</span>
            <span className="font-mono">
              {formatMoney(
                items.reduce((sum, i) => sum + i.amount, 0),
                items[0]?.currency
              )}
            </span>
          </p>
        </div>
        <Labelled label="Note (optional)">
          <textarea
            rows={2}
            maxLength={LIMITS.reason}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className={field}
          />
        </Labelled>
        <p role="alert" className="text-[12.5px] text-rose-700 empty:hidden">
          {off ? "Emails are off until RESEND_API_KEY and RESEND_FROM are set on the server." : error}
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={busy || !contact || off || !email.trim()} className={primary}>
            {busy ? "Sending…" : "Send reminder"}
          </button>
          <button type="button" disabled={busy} onClick={onClose} className={smallButton}>
            Cancel
          </button>
        </div>
      </form>
    </PortalDialog>
  );
}
