"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  FileDown,
  Mail,
  Plus,
  RefreshCw,
  Settings2,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import type {
  RetainerCycle,
  RetainerPayment,
  RetainerPaymentStatus,
  WorkspaceCollection,
} from "@/types/workspace";
import { PaymentReminderModal, useClientEmail } from "@/components/portal/payment-reminder";
import { Card } from "@/components/ui/card";
import {
  formatINR,
  formatMonthYear,
  formatOrdinalDay,
  formatShortDate,
  getCurrentRetainerStatus,
  getCycleSuffix,
} from "@/lib/workspace-helpers";

const STATUS_STYLE: Record<
  RetainerPaymentStatus,
  { label: string; className: string }
> = {
  paid: {
    label: "Paid",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  },
  pending: {
    label: "Pending",
    className: "bg-amber-50 text-amber-700 border-amber-200/80",
  },
  overdue: {
    label: "Overdue",
    className: "bg-rose-50 text-rose-700 border-rose-200/80",
  },
  partial: {
    label: "Partial",
    className: "bg-blue-50 text-blue-700 border-blue-200/80",
  },
};

const METHOD_LABELS: Record<string, string> = {
  bank_transfer: "Bank Transfer",
  upi: "UPI",
  razorpay: "Razorpay",
  cash: "Cash",
  other: "Other",
};

export function RetainerBadge({ status }: { status: RetainerPaymentStatus }) {
  const meta = STATUS_STYLE[status] ?? STATUS_STYLE.pending;
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${meta.className}`}
    >
      {meta.label}
    </span>
  );
}

/* ─── Workspace Overview Widget ─────────────────────────────────────────── */

interface RetainerOverviewWidgetProps {
  collections: WorkspaceCollection[];
  onSelectCollection: (collectionId: string) => void;
  onGenerateMonthly: () => Promise<void>;
  onSyncFromInvoices: () => Promise<void>;
  generating: boolean;
  syncingInvoices: boolean;
}

export function RetainerOverviewWidget({
  collections,
  onSelectCollection,
  onGenerateMonthly,
  onSyncFromInvoices,
  generating,
  syncingInvoices,
}: RetainerOverviewWidgetProps) {
  const retainerCols = collections.filter((c) => c.retainerAmount > 0);
  if (retainerCols.length === 0) return null;

  const monthlyRevenue = retainerCols.reduce((sum, c) => {
    if (c.retainerCycle === "yearly") return sum + Math.round(c.retainerAmount / 12);
    if (c.retainerCycle === "quarterly") return sum + Math.round(c.retainerAmount / 3);
    return sum + c.retainerAmount;
  }, 0);

  const collected = retainerCols.reduce((sum, c) => {
    const status = getCurrentRetainerStatus(c);
    if (status !== "paid") return sum;
    if (c.retainerCycle === "yearly") return sum + Math.round(c.retainerAmount / 12);
    if (c.retainerCycle === "quarterly") return sum + Math.round(c.retainerAmount / 3);
    return sum + c.retainerAmount;
  }, 0);

  const pending = Math.max(0, monthlyRevenue - collected);
  const pct =
    monthlyRevenue > 0 ? Math.round((collected / monthlyRevenue) * 100) : 0;
  const monthLabel = new Date().toLocaleDateString("en-IN", {
    month: "short",
    year: "numeric",
  });

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
            <Wallet className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="text-[16px] font-bold text-zinc-950">
              Retainer Overview
            </h2>
            <p className="text-[12px] text-zinc-500">
              This month: {monthLabel} · {retainerCols.length} active retainer
              {retainerCols.length === 1 ? "" : "s"}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onSyncFromInvoices}
            disabled={syncingInvoices}
            className="inline-flex min-h-[38px] w-fit items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3.5 py-1.5 text-[12px] font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
          >
            <FileDown
              className={`h-3.5 w-3.5 ${syncingInvoices ? "animate-pulse" : ""}`}
            />
            {syncingInvoices ? "Syncing..." : "Sync from Invoices"}
          </button>
          <button
            type="button"
            onClick={onGenerateMonthly}
            disabled={generating}
            className="inline-flex min-h-[38px] w-fit items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3.5 py-1.5 text-[12px] font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${generating ? "animate-spin" : ""}`} />
            Sync This Month
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-zinc-200/70 bg-zinc-50/70 px-4 py-3">
          <div className="text-[11px] font-semibold text-zinc-500 uppercase">
            Monthly Retainers
          </div>
          <div className="mt-1 font-mono text-[20px] font-bold text-zinc-950">
            {formatINR(monthlyRevenue)}
          </div>
        </div>
        <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/50 px-4 py-3">
          <div className="text-[11px] font-semibold text-emerald-700 uppercase">
            Collected ({pct}%)
          </div>
          <div className="mt-1 font-mono text-[20px] font-bold text-emerald-800">
            {formatINR(collected)}
          </div>
        </div>
        <div className="rounded-xl border border-amber-200/70 bg-amber-50/50 px-4 py-3">
          <div className="text-[11px] font-semibold text-amber-700 uppercase">
            Pending / Late
          </div>
          <div className="mt-1 font-mono text-[20px] font-bold text-amber-800">
            {formatINR(pending)}
          </div>
        </div>
      </div>

      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-zinc-100">
        <div
          className="h-full rounded-full bg-emerald-500 transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[460px] text-left text-[13px]">
          <thead>
            <tr className="border-b border-zinc-100 text-[11px] font-semibold text-zinc-400 uppercase">
              <th className="pb-2 pr-3">Client</th>
              <th className="pb-2 pr-3">Retainer</th>
              <th className="pb-2 pr-3">Due Day</th>
              <th className="pb-2 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {retainerCols.map((col) => {
              const status = getCurrentRetainerStatus(col);
              return (
                <tr
                  key={col.id}
                  onClick={() => onSelectCollection(col.id)}
                  className="cursor-pointer transition-colors hover:bg-zinc-50"
                >
                  <td className="py-2.5 pr-3">
                    <div className="flex items-center gap-2 font-semibold text-zinc-900">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: col.color }}
                      />
                      {col.name}
                    </div>
                  </td>
                  <td className="py-2.5 pr-3 font-mono font-medium text-zinc-800">
                    {formatINR(col.retainerAmount)}
                    <span className="text-[11px] text-zinc-400">
                      {getCycleSuffix(col.retainerCycle)}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3 text-zinc-500">
                    {formatOrdinalDay(col.retainerDueDay)}
                  </td>
                  <td className="py-2.5 text-right">
                    {status !== "none" && <RetainerBadge status={status} />}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

/* ─── Collection Detail Retainer Tab ────────────────────────────────────── */

interface RetainerDetailTabProps {
  collection: WorkspaceCollection;
  onUpdateRetainer: (
    collectionId: string,
    payload: {
      retainerAmount: number;
      retainerCycle: RetainerCycle;
      retainerDueDay: number;
    }
  ) => Promise<boolean>;
  onRecordPayment: (payload: {
    collectionId: string;
    amount: number;
    dueDate: string;
    paidDate: string | null;
    status: RetainerPaymentStatus;
    paymentMethod: string;
    referenceNumber: string;
    notes: string;
    syncToInvoice?: boolean;
  }) => Promise<boolean>;
  onUpdatePayment: (
    paymentId: string,
    collectionId: string,
    patch: {
      status?: RetainerPaymentStatus;
      paidDate?: string | null;
      paymentMethod?: string;
      referenceNumber?: string;
      notes?: string;
      sendReceipt?: boolean;
    }
  ) => Promise<boolean>;
  onShowToast: (message: string) => void;
  onDeletePayment: (collectionId: string, paymentId: string) => Promise<void>;
  onSyncFromInvoices: (collectionId: string) => Promise<void>;
  syncingInvoices: boolean;
}

export function RetainerDetailTab({
  collection,
  onUpdateRetainer,
  onRecordPayment,
  onUpdatePayment,
  onShowToast,
  onDeletePayment,
  onSyncFromInvoices,
  syncingInvoices,
}: RetainerDetailTabProps) {
  const [showSettings, setShowSettings] = useState(false);
  const [showRecord, setShowRecord] = useState(false);
  const [markingPayment, setMarkingPayment] = useState<RetainerPayment | null>(
    null
  );

  const [reminding, setReminding] = useState<RetainerPayment | null>(null);

  const payments = collection.retainerPayments ?? [];
  const totalEarned = payments
    .filter((p) => p.status === "paid")
    .reduce((sum, p) => sum + p.amount, 0);
  const paidCount = payments.filter((p) => p.status === "paid").length;
  const currentStatus = getCurrentRetainerStatus(collection);

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-bold text-zinc-950">
            Retainer Tracker
          </h2>
          <p className="text-[12.5px] text-zinc-500">
            Recurring billing schedule and payment history for {collection.name}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSyncFromInvoices(collection.id)}
            disabled={syncingInvoices}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-4 py-2 text-[12.5px] font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50"
          >
            <FileDown
              className={`h-3.5 w-3.5 ${syncingInvoices ? "animate-pulse" : ""}`}
            />
            {syncingInvoices ? "Syncing..." : "Sync from Invoices"}
          </button>
          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-4 py-2 text-[12.5px] font-semibold text-zinc-700 hover:bg-zinc-50"
          >
            <Settings2 className="h-3.5 w-3.5" />
            Edit Retainer
          </button>
          <button
            type="button"
            onClick={() => setShowRecord(true)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-zinc-950 px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-zinc-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Record Payment
          </button>
        </div>
      </div>

      {/* Summary cards */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4">
          <div className="text-[11px] font-semibold text-zinc-500 uppercase">
            {collection.retainerCycle} Retainer
          </div>
          <div className="mt-1 font-mono text-[22px] font-bold text-zinc-950">
            {collection.retainerAmount > 0
              ? formatINR(collection.retainerAmount)
              : "Not set"}
          </div>
          <div className="mt-1 text-[12px] text-zinc-500">
            {collection.retainerAmount > 0
              ? `Due on ${formatOrdinalDay(collection.retainerDueDay)} of each cycle`
              : "Click Edit Retainer to set amount"}
          </div>
        </div>

        <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4">
          <div className="text-[11px] font-semibold text-zinc-500 uppercase">
            This Month
          </div>
          <div className="mt-2">
            {currentStatus === "none" ? (
              <span className="text-[14px] font-medium text-zinc-400">
                No retainer configured
              </span>
            ) : (
              <RetainerBadge status={currentStatus} />
            )}
          </div>
        </div>

        <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/40 p-4">
          <div className="text-[11px] font-semibold text-emerald-700 uppercase">
            Total Collected
          </div>
          <div className="mt-1 font-mono text-[22px] font-bold text-emerald-800">
            {formatINR(totalEarned)}
          </div>
          <div className="mt-1 text-[12px] text-emerald-700/80">
            {paidCount} paid entr{paidCount === 1 ? "y" : "ies"}
          </div>
        </div>
      </div>

      {/* Payment history table */}
      <div className="mt-6">
        <h3 className="text-[13.5px] font-bold text-zinc-900">
          Payment History
        </h3>

        {payments.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-zinc-200 py-8 text-center text-[13px] text-zinc-500">
            No retainer payments recorded yet. Click{" "}
            <span className="font-semibold text-zinc-800">Record Payment</span>{" "}
            to add your first entry.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-zinc-200/80 text-[11px] font-semibold text-zinc-400 uppercase">
                  <th className="pb-2.5 pr-3">Period</th>
                  <th className="pb-2.5 pr-3">Invoice / Ref</th>
                  <th className="pb-2.5 pr-3">Details</th>
                  <th className="pb-2.5 pr-3">Amount</th>
                  <th className="pb-2.5 pr-3">Due Date</th>
                  <th className="pb-2.5 pr-3">Status</th>
                  <th className="pb-2.5 pr-3">Paid Date</th>
                  <th className="pb-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {payments.map((payment) => (
                  <tr key={payment.id} className="hover:bg-zinc-50/70">
                    <td className="py-3 pr-3 font-semibold text-zinc-900">
                      {formatMonthYear(payment.dueDate)}
                    </td>
                    <td className="py-3 pr-3 font-mono text-[12px] font-semibold text-zinc-700">
                      {payment.referenceNumber || "—"}
                    </td>
                    <td className="max-w-[200px] truncate py-3 pr-3 text-[12.5px] text-zinc-500" title={payment.notes || undefined}>
                      {payment.notes ||
                        (METHOD_LABELS[payment.paymentMethod] ??
                          payment.paymentMethod)}
                    </td>
                    <td className="py-3 pr-3 font-mono font-semibold text-zinc-950">
                      {formatINR(payment.amount)}
                    </td>
                    <td className="py-3 pr-3 font-mono text-[12px] text-zinc-500">
                      {formatShortDate(payment.dueDate)}
                    </td>
                    <td className="py-3 pr-3">
                      <RetainerBadge status={payment.status} />
                    </td>
                    <td className="py-3 pr-3 font-mono text-[12px] text-zinc-600">
                      {payment.paidDate ? formatShortDate(payment.paidDate) : "—"}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {(payment.status === "pending" || payment.status === "overdue") && (
                          <button
                            type="button"
                            onClick={() => setReminding(payment)}
                            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11.5px] font-semibold text-zinc-700 hover:bg-zinc-50"
                          >
                            <Mail className="h-3.5 w-3.5" />
                            Remind
                          </button>
                        )}
                        {payment.status !== "paid" && (
                          <button
                            type="button"
                            onClick={() => setMarkingPayment(payment)}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11.5px] font-semibold text-emerald-700 hover:bg-emerald-100"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Mark Paid
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            onDeletePayment(collection.id, payment.id)
                          }
                          className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                          aria-label="Delete payment"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showSettings && (
        <RetainerSettingsModal
          collection={collection}
          onClose={() => setShowSettings(false)}
          onSave={async (payload) => {
            const ok = await onUpdateRetainer(collection.id, payload);
            if (ok) setShowSettings(false);
          }}
        />
      )}

      {showRecord && (
        <RecordPaymentModal
          collection={collection}
          onClose={() => setShowRecord(false)}
          onSave={async (payload) => {
            const ok = await onRecordPayment({
              collectionId: collection.id,
              ...payload,
            });
            if (ok) setShowRecord(false);
          }}
        />
      )}

      {markingPayment && (
        <RecordPaymentModal
          collection={collection}
          existingPayment={markingPayment}
          onClose={() => setMarkingPayment(null)}
          onSave={async (payload) => {
            const ok = await onUpdatePayment(
              markingPayment.id,
              collection.id,
              {
                status: payload.status,
                paidDate: payload.paidDate,
                paymentMethod: payload.paymentMethod,
                referenceNumber: payload.referenceNumber,
                notes: payload.notes,
                sendReceipt: payload.sendReceipt,
              }
            );
            if (ok) setMarkingPayment(null);
          }}
        />
      )}

      {reminding && (
        <PaymentReminderModal
          client={collection.name}
          kind="retainerPaymentIds"
          items={[
            {
              id: reminding.id,
              label: [
                reminding.referenceNumber || "Retainer",
                reminding.notes || formatMonthYear(reminding.dueDate),
              ].join(" · "),
              amount: reminding.amount,
              currency: reminding.currency,
              dueDate: reminding.dueDate,
            },
          ]}
          onClose={() => setReminding(null)}
          notify={onShowToast}
        />
      )}
    </Card>
  );
}

/* ─── Modals ────────────────────────────────────────────────────────────── */

function RetainerSettingsModal({
  collection,
  onClose,
  onSave,
}: {
  collection: WorkspaceCollection;
  onClose: () => void;
  onSave: (payload: {
    retainerAmount: number;
    retainerCycle: RetainerCycle;
    retainerDueDay: number;
  }) => Promise<void>;
}) {
  const [amount, setAmount] = useState(
    collection.retainerAmount > 0 ? String(collection.retainerAmount) : ""
  );
  const [cycle, setCycle] = useState<RetainerCycle>(collection.retainerCycle);
  const [dueDay, setDueDay] = useState(String(collection.retainerDueDay || 1));
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        retainerAmount: Math.max(0, Math.round(Number(amount) || 0)),
        retainerCycle: cycle,
        retainerDueDay: Math.max(1, Math.min(31, Math.round(Number(dueDay) || 1))),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="animate-overlay-in fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/45 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-scale-in w-full max-w-md rounded-t-3xl border border-zinc-200 bg-white p-6 shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
          <h2 className="text-[17px] font-bold text-zinc-950">
            Retainer Settings — {collection.name}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-zinc-700">
              Retainer Amount (₹)
            </label>
            <input
              type="number"
              min={0}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="25000"
              className="min-h-[44px] w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 font-mono text-[14px] focus:border-zinc-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-zinc-700">
                Billing Cycle
              </label>
              <select
                value={cycle}
                onChange={(e) => setCycle(e.target.value as RetainerCycle)}
                className="min-h-[44px] w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-[13.5px] focus:border-zinc-500 focus:bg-white focus:outline-none"
              >
                <option value="monthly">Monthly</option>
                <option value="quarterly">Quarterly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-zinc-700">
                Due Day (1–31)
              </label>
              <input
                type="number"
                min={1}
                max={31}
                value={dueDay}
                onChange={(e) => setDueDay(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 font-mono text-[14px] focus:border-zinc-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-full border border-zinc-200 px-4 py-2 text-[13px] font-medium text-zinc-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[40px] rounded-full bg-zinc-950 px-5 py-2 text-[13px] font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Retainer"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface InvoiceOption {
  id: string;
  invoiceNumber: string;
  description: string;
  amount: number;
  status: "Paid" | "Unpaid";
  issuedAt: string;
  dueAt: string | null;
  paidAt: string | null;
}

function RecordPaymentModal({
  collection,
  existingPayment,
  onClose,
  onSave,
}: {
  collection: WorkspaceCollection;
  existingPayment?: RetainerPayment;
  onClose: () => void;
  onSave: (payload: {
    amount: number;
    dueDate: string;
    paidDate: string | null;
    status: RetainerPaymentStatus;
    paymentMethod: string;
    referenceNumber: string;
    notes: string;
    syncToInvoice?: boolean;
    sendReceipt?: boolean;
  }) => Promise<void>;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [amount, setAmount] = useState(
    String(existingPayment?.amount ?? (collection.retainerAmount || ""))
  );
  const [dueDate, setDueDate] = useState(
    existingPayment?.dueDate ? existingPayment.dueDate.slice(0, 10) : today
  );
  const [paidDate, setPaidDate] = useState(
    existingPayment?.paidDate ? existingPayment.paidDate.slice(0, 10) : today
  );
  const [status, setStatus] = useState<RetainerPaymentStatus>(
    existingPayment ? "paid" : "paid"
  );
  const [method, setMethod] = useState(
    existingPayment?.paymentMethod || "bank_transfer"
  );
  const [reference, setReference] = useState(
    existingPayment?.referenceNumber || ""
  );
  const [notes, setNotes] = useState(existingPayment?.notes || "");
  const [syncToInvoice, setSyncToInvoice] = useState(true);
  const [selectedInvoiceNum, setSelectedInvoiceNum] = useState("");
  const [invoices, setInvoices] = useState<InvoiceOption[]>([]);
  const [saving, setSaving] = useState(false);
  const contact = useClientEmail(collection.name);
  const [sendReceipt, setSendReceipt] = useState(false);

  useEffect(() => {
    if (existingPayment) return;
    let active = true;
    fetch(`/api/invoices?client=${encodeURIComponent(collection.name)}`, {
      cache: "no-store",
    })
      .then((res) => (res.ok ? (res.json() as Promise<InvoiceOption[]>) : []))
      .then((data) => {
        if (active && Array.isArray(data)) setInvoices(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [collection.name, existingPayment]);

  const handleSelectInvoice = (invNum: string) => {
    setSelectedInvoiceNum(invNum);
    if (!invNum) {
      setReference("");
      setAmount(String(collection.retainerAmount || ""));
      setDueDate(today);
      setPaidDate(today);
      setStatus("paid");
      setNotes("");
      return;
    }
    const inv = invoices.find((i) => i.invoiceNumber === invNum);
    if (!inv) return;
    setReference(inv.invoiceNumber);
    setAmount(String(inv.amount));
    setDueDate((inv.dueAt ?? inv.issuedAt).slice(0, 10));
    setPaidDate(inv.paidAt ? inv.paidAt.slice(0, 10) : today);
    setStatus(inv.status === "Paid" ? "paid" : "paid");
    setNotes(inv.description);
    setSyncToInvoice(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const numeric = Math.max(0, Math.round(Number(amount) || 0));
    if (numeric <= 0) return;
    setSaving(true);
    try {
      await onSave({
        amount: numeric,
        dueDate,
        paidDate: status === "paid" || status === "partial" ? paidDate : null,
        status,
        paymentMethod: method,
        referenceNumber: reference.trim(),
        notes: notes.trim(),
        syncToInvoice,
        sendReceipt: sendReceipt && status === "paid",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="animate-overlay-in fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/45 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-scale-in w-full max-w-md rounded-t-3xl border border-zinc-200 bg-white p-6 shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
          <h2 className="text-[17px] font-bold text-zinc-950">
            {existingPayment ? "Mark Payment Paid" : "Record Payment"} —{" "}
            {collection.name}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {!existingPayment && invoices.length > 0 && (
            <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/50 p-3">
              <label className="mb-1 block text-[11.5px] font-semibold text-indigo-900">
                Link Existing Invoice (auto-fills below)
              </label>
              <select
                value={selectedInvoiceNum}
                onChange={(e) => handleSelectInvoice(e.target.value)}
                className="min-h-[40px] w-full rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-[12.5px] font-medium text-zinc-900 focus:border-indigo-400 focus:outline-none"
              >
                <option value="">
                  + Create new invoice in Finance automatically
                </option>
                {invoices.map((inv) => (
                  <option key={inv.id} value={inv.invoiceNumber}>
                    {inv.invoiceNumber} · {formatINR(inv.amount)} · {inv.status}{" "}
                    · {inv.description}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-zinc-700">
                Amount (₹)
              </label>
              <input
                type="number"
                required
                min={1}
                disabled={Boolean(existingPayment)}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 font-mono text-[14px] disabled:opacity-60"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-zinc-700">
                Status
              </label>
              <select
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as RetainerPaymentStatus)
                }
                className="min-h-[44px] w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-[13.5px]"
              >
                <option value="paid">Paid</option>
                <option value="pending">Pending</option>
                <option value="partial">Partial</option>
                <option value="overdue">Overdue</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {!existingPayment && (
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-zinc-700">
                  Due Date
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-[13px]"
                />
              </div>
            )}
            <div className={existingPayment ? "col-span-2" : ""}>
              <label className="mb-1 block text-[12px] font-semibold text-zinc-700">
                Paid Date
              </label>
              <input
                type="date"
                value={paidDate}
                onChange={(e) => setPaidDate(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-[13px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-zinc-700">
                Method
              </label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-[13px]"
              >
                <option value="bank_transfer">Bank Transfer</option>
                <option value="upi">UPI</option>
                <option value="razorpay">Razorpay</option>
                <option value="cash">Cash</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-zinc-700">
                Reference #
              </label>
              <input
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder="TXN / UTR"
                className="min-h-[44px] w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-[13px]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[12px] font-semibold text-zinc-700">
              Notes
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional note..."
              className="min-h-[44px] w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-[13px]"
            />
          </div>

          {!existingPayment && (
            <label className="flex cursor-pointer items-center gap-2 rounded-lg bg-zinc-50 px-3 py-2 text-[12px] font-medium text-zinc-700">
              <input
                type="checkbox"
                checked={syncToInvoice}
                onChange={(e) => setSyncToInvoice(e.target.checked)}
                className="h-4 w-4 rounded border-zinc-300 accent-zinc-950"
              />
              <span>
                {selectedInvoiceNum
                  ? `Also mark ${selectedInvoiceNum} as synced in Finance`
                  : "Also auto-create this invoice in Finance → Income"}
              </span>
            </label>
          )}
          {existingPayment && existingPayment.referenceNumber ? (
            <p className="rounded-lg bg-emerald-50/70 px-3 py-2 text-[11.5px] font-medium text-emerald-800">
              Linked to{" "}
              <span className="font-mono font-semibold">
                {existingPayment.referenceNumber}
              </span>{" "}
              — updating here also updates Finance → Income automatically.
            </p>
          ) : null}

          {existingPayment && status === "paid" && (
            <label className="flex cursor-pointer items-center gap-2 rounded-lg bg-zinc-50 px-3 py-2 text-[12px] font-medium text-zinc-700 has-disabled:cursor-default has-disabled:text-zinc-400">
              <input
                type="checkbox"
                checked={sendReceipt}
                disabled={!contact?.email || !contact.emailEnabled}
                onChange={(e) => setSendReceipt(e.target.checked)}
                className="h-4 w-4 rounded border-zinc-300 accent-zinc-950"
              />
              <span className="min-w-0 break-words">
                Email receipt to client
                {contact &&
                  (!contact.emailEnabled
                    ? " (email is not set up)"
                    : contact.email
                      ? ` (${contact.email})`
                      : " (their portal has no email yet)")}
              </span>
            </label>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-full border border-zinc-200 px-4 py-2 text-[13px] font-medium text-zinc-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[40px] rounded-full bg-zinc-950 px-5 py-2 text-[13px] font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
            >
              {saving ? "Saving..." : existingPayment ? "Mark Paid" : "Record Payment"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
