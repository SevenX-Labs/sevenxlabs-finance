"use client";

import { useState } from "react";
import {
  adminUrl,
  Item,
  Placeholder,
  primary,
  ReasonForm,
  Tag,
  useAction,
  useLoad,
  type TabProps,
} from "@/components/portal/shared";
import { smallButton } from "@/components/settings/ui";
import { formatMoment, formatMoney, formatMonth } from "@/lib/portal";
import { send } from "@/lib/portal-client";

interface Submission {
  id: string;
  amount: number;
  currency: string;
  paymentMethod: string;
  transactionId: string;
  status: string;
  rejectionReason: string;
  submittedAt: string;
  verifiedAt: string | null;
  hasScreenshot: boolean;
  /** null when the payment itself was deleted since */
  dueDate: string | null;
}

const METHOD: Record<string, string> = {
  upi: "UPI",
  bank_transfer: "Bank transfer",
  other: "Other",
};

/** What the client says they paid. Part of the Overview; nothing when empty. */
export function ClientPayments({ portal, onChanged, notify }: TabProps) {
  const url = adminUrl(portal.id, "/payments");
  const { data, error, reload } = useLoad<Submission[]>(url);
  const { busy, run } = useAction(notify);
  const [rejecting, setRejecting] = useState<string | null>(null);

  const answer = async (submissionId: string, body: object, message: string) => {
    await run(() => send(url, "PATCH", { submissionId, ...body }), message);
    setRejecting(null);
    reload();
    onChanged();
  };

  if (!data) return error ? <Placeholder error={error}>Loading…</Placeholder> : null;
  if (data.length === 0) return null;
  const list = (items: Submission[]) => (
    <ul className="space-y-3">
      {items.map((s) => (
        <Item key={s.id}>
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-semibold text-zinc-950">
              {formatMoney(s.amount, s.currency)}
              <span className="font-normal text-zinc-500">
                {" "}
                · {s.dueDate ? formatMonth(s.dueDate) : "payment since deleted"}
              </span>
            </h3>
            <Tag
              tone={s.status === "verified" ? "green" : s.status === "rejected" ? "red" : "amber"}
            >
              {s.status === "verified"
                ? "Verified"
                : s.status === "rejected"
                  ? "Rejected"
                  : "To verify"}
            </Tag>
          </div>
          <p className="text-[12.5px] break-words text-zinc-500">
            {METHOD[s.paymentMethod]} · Txn: {s.transactionId || "not given"} ·{" "}
            {s.verifiedAt
              ? `Verified ${formatMoment(s.verifiedAt)}`
              : `Submitted ${formatMoment(s.submittedAt)}`}
          </p>
          {s.rejectionReason && (
            <p className="break-words text-rose-700">Reason: {s.rejectionReason}</p>
          )}
          {rejecting === s.id ? (
            <ReasonForm
              label="Reason (the client sees this)"
              action="Reject payment"
              required
              busy={busy}
              onCancel={() => setRejecting(null)}
              onSubmit={(rejectionReason) =>
                answer(s.id, { status: "rejected", rejectionReason }, "Payment rejected")
              }
            />
          ) : (
            <div className="flex flex-wrap gap-2 empty:hidden">
              {s.hasScreenshot && (
                <a
                  href={adminUrl(portal.id, `/file?submission=${s.id}`)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={smallButton}
                >
                  View screenshot
                </a>
              )}
              {s.status === "pending_verification" && (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      answer(s.id, { status: "verified" }, "Verified and marked as paid")
                    }
                    className={primary}
                  >
                    Verify
                  </button>
                  <button
                    type="button"
                    onClick={() => setRejecting(s.id)}
                    className={smallButton}
                  >
                    Reject
                  </button>
                </>
              )}
            </div>
          )}
        </Item>
      ))}
    </ul>
  );
  const waiting = data.filter((s) => s.status === "pending_verification");
  const handled = data.filter((s) => s.status !== "pending_verification");
  return (
    <section className="space-y-3">
      {waiting.length > 0 && (
        <>
          <h3 className="text-[13px] font-semibold text-zinc-500">Payments to verify</h3>
          {list(waiting)}
        </>
      )}
      {handled.length > 0 && (
        <details>
          <summary className="flex min-h-10 cursor-pointer items-center text-[13px] font-semibold text-zinc-500">
            Earlier payment confirmations ({handled.length})
          </summary>
          <div className="mt-2">{list(handled)}</div>
        </details>
      )}
    </section>
  );
}
