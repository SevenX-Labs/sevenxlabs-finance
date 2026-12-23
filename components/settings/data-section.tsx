"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { useSession } from "@/components/auth/session-gate";
import { Panel, smallButton } from "@/components/settings/ui";

const EXPORTS = [
  { type: "all", label: "Export all data (ZIP)" },
  { type: "invoices", label: "Export invoices (CSV)" },
  { type: "expenses", label: "Export expenses (CSV)" },
  { type: "clients", label: "Export client data (CSV)" },
];

export function DataSection({
  onShowToast,
}: {
  onShowToast: (message: string) => void;
}) {
  const { verify } = useSession();
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const requestDelete = () =>
    fetch("/api/data", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirm }),
    }).catch(() => null);

  const deleteAll = async () => {
    setBusy(true);
    setError(null);
    let res = await requestDelete();
    if (res?.status === 403) {
      const verified = await verify();
      if (!verified.ok) {
        setError(
          `${verified.error} Without a passkey, sign out, sign in by email and retry within 5 minutes.`
        );
        setBusy(false);
        return;
      }
      res = await requestDelete();
    }
    if (res?.ok) {
      onShowToast("All data deleted");
      window.location.reload();
      return;
    }
    const body = await res?.json().catch(() => null);
    setError(body?.error ?? "Failed to delete data.");
    setBusy(false);
  };

  return (
    <>
      <Panel title="Export">
        <div className="flex flex-col gap-2">
          {EXPORTS.map((e) => (
            <a key={e.type} href={`/api/export?type=${e.type}`} download className={smallButton}>
              <Download className="h-3.5 w-3.5" /> {e.label}
            </a>
          ))}
        </div>
        <p className="text-[12px] text-zinc-500">Vault entries are never exported.</p>
      </Panel>

      <Panel title="Danger zone" danger>
        <p className="text-[13.5px] font-semibold text-zinc-900">Delete all data</p>
        <p className="text-[12.5px] text-zinc-600">
          Permanently deletes every invoice, expense, collection, task, note,
          link and vault entry, for everyone with access. This can&apos;t be
          undone.
        </p>
        <label className="block text-[12.5px] font-medium text-zinc-600">
          Type DELETE to confirm
          <input
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="off"
            className="mt-1.5 min-h-10 w-full rounded-xl border border-rose-200 bg-white px-3 font-mono text-[13.5px] text-zinc-900 focus:border-rose-500 focus:outline-none"
          />
        </label>
        <button
          type="button"
          disabled={confirm !== "DELETE" || busy}
          onClick={deleteAll}
          className="min-h-11 w-full rounded-xl bg-rose-600 text-[13.5px] font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
        >
          {busy ? "Deleting…" : "Delete everything"}
        </button>
        {error && (
          <p role="alert" className="text-[12.5px] text-rose-700">{error}</p>
        )}
      </Panel>
    </>
  );
}
