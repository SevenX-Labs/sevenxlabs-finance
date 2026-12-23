"use client";

import { useState } from "react";
import {
  dueLabel,
  formatDay,
  formatMoney,
  formatMonth,
  type PaymentDetails,
  type PortalData,
  type PortalPayment,
} from "@/lib/portal";
import { send } from "@/lib/portal-client";
import { PRIMARY, SECONDARY } from "../../styles";
import { PayNowModal } from "./pay-now-modal";
import { usePortalBase } from "./portal-provider";
import { Empty, Section } from "./section";
import { StatusBadge } from "./status-badge";

const isVerifying = (p: PortalPayment) =>
  p.status !== "paid" && p.submission?.status === "pending_verification";
const canPay = (p: PortalPayment) =>
  (p.status === "due" || p.status === "overdue") && !isVerifying(p);

export function PaymentSection({
  payments,
  details,
  projectName,
  uploadsEnabled,
}: {
  payments: NonNullable<PortalData["payments"]>;
  /** null hides every pay button */
  details: PaymentDetails | null;
  projectName: string;
  uploadsEnabled: boolean;
}) {
  const base = usePortalBase();
  const [paying, setPaying] = useState<PortalPayment | null>(null);
  const { retainer, next, items, currency } = payments;
  // UPI only takes rupees
  const payable = (p: PortalPayment) =>
    canPay(p) && Boolean(details && (details.accountNumber || p.currency === "INR"));

  const open = (payment: PortalPayment) => {
    setPaying(payment);
    void send(`${base}/activity`, "POST", { action: "viewed_payment_details" });
  };

  return (
    <Section title="Payments">
      {retainer && (
        <p className="-mt-2 mb-4 text-[#666666]">
          Retainer: {formatMoney(retainer.amount, retainer.currency)} / {retainer.cycle}
        </p>
      )}
      {items.length === 0 ? (
        <Empty>No payments yet.</Empty>
      ) : (
        <ul className="divide-y divide-gray-200 border-y border-gray-200">
          {items.map((p) => (
            <li key={p.id} className="py-3">
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{formatMonth(p.dueDate)}</p>
                  <p className="text-[12px] text-[#666666]">
                    {p.status === "paid"
                      ? `Paid ${formatDay(p.paidDate ?? p.dueDate)}`
                      : `Due ${formatDay(p.dueDate)}`}
                    {p.invoiceNumber && ` · ${p.invoiceNumber}`}
                  </p>
                </div>
                <span className="font-semibold tabular-nums">
                  {formatMoney(p.amount, p.currency)}
                </span>
                <StatusBadge status={isVerifying(p) ? "verifying" : p.status} />
              </div>
              {isVerifying(p) && (
                <p className="mt-1.5 text-[12px] text-blue-700">
                  Payment confirmation submitted. We&apos;ll verify and update shortly.
                </p>
              )}
              {canPay(p) && p.submission?.status === "rejected" && (
                <p className="mt-1.5 text-[12px] break-words text-red-700">
                  Payment not verified: {p.submission.rejectionReason}. Please try again.
                </p>
              )}
              {payable(p) && p.id !== next?.id && (
                <button type="button" onClick={() => open(p)} className={`${SECONDARY} mt-2`}>
                  Pay {formatMonth(p.dueDate)}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {items.length > 0 && (
        <dl className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-lg bg-gray-50 p-3">
            <dt className="text-[12px] text-[#666666]">Paid this quarter</dt>
            <dd className="mt-0.5 font-semibold">{formatMoney(payments.paidThisQuarter, currency)}</dd>
          </div>
          <div className="rounded-lg bg-gray-50 p-3">
            <dt className="text-[12px] text-[#666666]">Pending</dt>
            <dd className="mt-0.5 font-semibold">{formatMoney(payments.outstanding, currency)}</dd>
          </div>
        </dl>
      )}

      {next && (
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p>
            Next payment:{" "}
            <strong className="font-semibold">{formatMoney(next.amount, next.currency)}</strong>,{" "}
            {formatDay(next.dueDate)} ({dueLabel(next.daysLeft)})
          </p>
          {payable(next) && (
            <button type="button" onClick={() => open(next)} className={PRIMARY}>
              Pay Now →
            </button>
          )}
        </div>
      )}

      {paying && details && (
        <PayNowModal
          payment={paying}
          details={details}
          projectName={projectName}
          uploadsEnabled={uploadsEnabled}
          onClose={() => setPaying(null)}
        />
      )}
    </Section>
  );
}
