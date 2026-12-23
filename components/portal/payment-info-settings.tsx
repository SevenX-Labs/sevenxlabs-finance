"use client";

import type { FormEvent } from "react";
import {
  field,
  Labelled,
  Placeholder,
  primary,
  useAction,
  useLoad,
} from "@/components/portal/shared";
import { Panel } from "@/components/settings/ui";
import { LIMITS, type PaymentDetails } from "@/lib/portal";
import { send } from "@/lib/portal-client";

const URL = "/api/settings/payment-info";
const BANK_FIELDS = [
  { name: "bankName", label: "Bank name", placeholder: "HDFC Bank" },
  { name: "accountHolder", label: "Account holder", placeholder: "SevenX Labs" },
  { name: "accountNumber", label: "Account number", inputMode: "numeric" },
  { name: "ifscCode", label: "IFSC code", placeholder: "HDFC0001234" },
] as const;

export function PaymentInfoSettings({ notify }: { notify: (message: string) => void }) {
  const { data, error } = useLoad<PaymentDetails>(URL);
  const { busy, run } = useAction(notify);
  if (!data) return <Placeholder error={error}>Loading…</Placeholder>;

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    void run(() => send(URL, "POST", body), "Payment details saved");
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <p className="text-[13.5px] text-zinc-600">
        Clients see these when they press Pay Now, on every portal you created.
      </p>
      <Panel title="UPI">
        <Labelled label="UPI ID">
          <input
            name="upiId"
            defaultValue={data.upiId}
            placeholder="yourname@upi"
            autoCapitalize="none"
            autoComplete="off"
            className={field}
          />
        </Labelled>
        <Labelled label="QR image link (optional)">
          <input
            name="qrImageUrl"
            type="url"
            defaultValue={data.qrImageUrl}
            placeholder="https://…"
            autoComplete="off"
            className={field}
          />
        </Labelled>
        <p className="text-[12.5px] text-zinc-500">
          Clients get a QR with the amount filled in. This image is the fallback if their app
          does not accept it, so it must belong to the same UPI ID.
        </p>
      </Panel>
      <Panel title="Bank details">
        <div className="grid gap-3 sm:grid-cols-2">
          {BANK_FIELDS.map(({ name, label, ...input }) => (
            <Labelled key={name} label={label}>
              <input
                name={name}
                defaultValue={data[name]}
                autoComplete="off"
                className={field}
                {...input}
              />
            </Labelled>
          ))}
        </div>
      </Panel>
      <Panel title="Note shown to clients">
        <textarea
          name="additionalNote"
          rows={2}
          maxLength={LIMITS.welcome}
          defaultValue={data.additionalNote}
          aria-label="Note shown to clients"
          placeholder="Add invoice number in payment remarks"
          className={field}
        />
      </Panel>
      <button type="submit" disabled={busy} className={primary}>
        {busy ? "Saving…" : "Save Payment Details"}
      </button>
    </form>
  );
}
