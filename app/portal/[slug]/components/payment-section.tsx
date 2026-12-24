"use client";

import dynamic from "next/dynamic";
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
import { usePortalBase } from "./portal-provider";
import { Empty, Section } from "./section";
import { StatusBadge } from "./status-badge";

/** Brings the QR code library, which most visits never need. */
const PayNowModal = dynamic(() => import("./pay-now-modal").then((m) => m.PayNowModal));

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

  const upcoming = items.filter((p) => p.status !== "paid");
  const previous = items.filter((p) => p.status === "paid");

  const row = (p: PortalPayment) => (
    <li key={p.id} className="py-3 first:pt-0 last:pb-0">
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
        <span className="font-semibold tabular-nums">{formatMoney(p.amount, p.currency)}</span>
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
  );

  return (
    <>
      <Section>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[#666666]">Next payment</p>
            {next ? (
              <>
                <p className="mt-1 text-[28px] leading-tight font-semibold tabular-nums">
                  {formatMoney(next.amount, next.currency)}
                </p>
                <p className={`mt-1 ${next.daysLeft < 0 ? "text-red-600" : "text-[#666666]"}`}>
                  {formatDay(next.dueDate)} · {dueLabel(next.daysLeft)}
                </p>
              </>
            ) : (
              <p className="mt-1 text-[16px] font-medium">No payment due right now.</p>
            )}
          </div>
          {next && payable(next) && (
            <button type="button" onClick={() => open(next)} className={PRIMARY}>
              Pay Now →
            </button>
          )}
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-gray-200 pt-4 sm:grid-cols-3">
          <Figure label="Pending" value={formatMoney(payments.outstanding, currency)} />
          <Figure label="Paid this quarter" value={formatMoney(payments.paidThisQuarter, currency)} />
          {retainer && (
            <Figure
              label="Retainer"
              value={`${formatMoney(retainer.amount, retainer.currency)} / ${retainer.cycle}`}
            />
          )}
        </dl>
      </Section>
      {upcoming.length > 0 && (
        <Section title="To pay">
          <ul className="divide-y divide-gray-200">{upcoming.map(row)}</ul>
        </Section>
      )}
      <Section title="Previous payments">
        {previous.length === 0 ? (
          <Empty>No payments yet.</Empty>
        ) : (
          <ul className="divide-y divide-gray-200">{previous.map(row)}</ul>
        )}
      </Section>

      {paying && details && (
        <PayNowModal
          payment={paying}
          details={details}
          projectName={projectName}
          uploadsEnabled={uploadsEnabled}
          onClose={() => setPaying(null)}
        />
      )}
    </>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[12px] text-[#666666]">{label}</dt>
      <dd className="mt-0.5 font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
