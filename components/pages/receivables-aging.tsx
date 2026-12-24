"use client";

import { useState } from "react";
import { Calendar, Check, CheckCheck, Mail, MessageSquare } from "lucide-react";
import type { Invoice } from "@/types/finance";
import { formatINR } from "@/lib/format";
import { PaymentReminderModal } from "@/components/portal/payment-reminder";
import { Card } from "@/components/ui/card";

interface ReceivablesAgingProps {
  invoices: Invoice[];
  onMarkPaid: (id: string) => void;
  onShowToast: (message: string) => void;
}

interface ClientGroup {
  client: string;
  total: number;
  oldestDate: string;
  invoices: Invoice[];
}

function formatIsoDate(iso?: string | null, fallback = "—"): string {
  if (!iso) return fallback;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return fallback;
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatFullDate(inv: Invoice): string {
  return formatIsoDate(inv.issuedAt, inv.date);
}

function getAgingBadge(days: number): {
  label: string;
  classes: string;
  daysColor: string;
} {
  if (days > 60) {
    return {
      label: "Overdue",
      classes: "border-rose-200/80 bg-rose-50 text-rose-700",
      daysColor: "font-bold text-rose-600",
    };
  }
  if (days > 30) {
    return {
      label: "Follow Up",
      classes: "border-amber-200/80 bg-amber-50 text-amber-700",
      daysColor: "font-semibold text-amber-600",
    };
  }
  return {
    label: "On Time",
    classes: "border-emerald-200/80 bg-emerald-50 text-emerald-700",
    daysColor: "font-medium text-emerald-600",
  };
}

export function ReceivablesAging({
  invoices,
  onMarkPaid,
  onShowToast,
}: ReceivablesAgingProps) {
  const [copiedClient, setCopiedClient] = useState<string | null>(null);

  const [reminding, setReminding] = useState<ClientGroup | null>(null);

  const unpaid = invoices.filter((i) => i.status === "Unpaid");

  const bucket030 = unpaid
    .filter((i) => i.daysOutstanding <= 30)
    .reduce((s, i) => s + i.amount, 0);
  const bucket030Count = unpaid.filter((i) => i.daysOutstanding <= 30).length;

  const bucket3160 = unpaid
    .filter((i) => i.daysOutstanding > 30 && i.daysOutstanding <= 60)
    .reduce((s, i) => s + i.amount, 0);
  const bucket3160Count = unpaid.filter(
    (i) => i.daysOutstanding > 30 && i.daysOutstanding <= 60
  ).length;

  const bucket60plus = unpaid
    .filter((i) => i.daysOutstanding > 60)
    .reduce((s, i) => s + i.amount, 0);
  const bucket60plusCount = unpaid.filter((i) => i.daysOutstanding > 60).length;

  const groupMap = new Map<string, Invoice[]>();
  for (const inv of unpaid) {
    const list = groupMap.get(inv.client) ?? [];
    list.push(inv);
    groupMap.set(inv.client, list);
  }

  const groups: ClientGroup[] = Array.from(groupMap.entries())
    .map(([client, invs]) => {
      const sorted = [...invs].sort(
        (a, b) => b.daysOutstanding - a.daysOutstanding
      );
      return {
        client,
        total: sorted.reduce((s, i) => s + i.amount, 0),
        oldestDate: sorted.length > 0 ? formatFullDate(sorted[0]) : "—",
        invoices: sorted,
      };
    })
    .sort((a, b) => b.total - a.total);

  const handleCopyReminder = (group: ClientGroup) => {
    const invList = group.invoices
      .map(
        (i) =>
          `• ${i.invoiceNumber} (${formatFullDate(i)}) — ${i.description}: ${formatINR(i.amount)} (${i.daysOutstanding} days pending)`
      )
      .join("\n");
    const text = `Hi ${group.client},\n\nFriendly reminder about ${group.invoices.length} pending invoice(s) totalling ${formatINR(group.total)}:\n\n${invList}\n\nKindly process when convenient. Thank you!\n— SevenX Labs`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedClient(group.client);
    setTimeout(() => setCopiedClient(null), 1600);
  };

  const handleMarkAllPaid = (group: ClientGroup) => {
    for (const inv of group.invoices) {
      onMarkPaid(inv.id);
    }
  };

  return (
    <div className="space-y-5">
      <header className="pb-1">
        <h1 className="text-[28px] font-bold tracking-[-0.03em] text-zinc-950">
          Receivables
        </h1>
        <p className="mt-1 text-[14px] text-zinc-500">
          Money clients still owe you for completed work — with invoice dates and aging details
        </p>
      </header>

      <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 px-4 py-3 text-[13px] text-amber-900">
        <span className="font-semibold">What are Receivables?</span> Invoices you already sent that clients have not paid yet. Following up on time keeps your cash flow and runway healthy.
      </div>

      {/* Aging buckets */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        {[
          {
            label: "0–30 DAYS · ON TIME",
            amount: bucket030,
            count: bucket030Count,
            style: "border-emerald-200/70 bg-emerald-50/50",
            dot: "bg-emerald-500",
          },
          {
            label: "31–60 DAYS · FOLLOW UP",
            amount: bucket3160,
            count: bucket3160Count,
            style: "border-amber-200/80 bg-amber-50/60",
            dot: "bg-amber-500",
          },
          {
            label: "60+ DAYS · OVERDUE",
            amount: bucket60plus,
            count: bucket60plusCount,
            style: "border-rose-200/80 bg-rose-50/60",
            dot: "bg-rose-500",
          },
        ].map((b) => (
          <Card key={b.label} hover className={`px-5 py-4 ${b.style}`}>
            <div className="flex items-center gap-2">
              <span className={`h-2 w-2 rounded-full ${b.dot}`} />
              <span className="font-mono text-[11px] font-semibold tracking-[0.06em] text-zinc-600">
                {b.label}
              </span>
            </div>
            <div className="mt-2.5 font-mono text-[22px] font-bold leading-none tracking-[-0.02em] tabular-nums text-zinc-950 sm:text-[26px]">
              {formatINR(b.amount)}
            </div>
            <div className="mt-1.5 text-[12px] font-medium text-zinc-500">
              {b.count} pending invoice{b.count === 1 ? "" : "s"}
            </div>
          </Card>
        ))}
      </section>

      {/* Client groups */}
      <div className="space-y-4">
        {groups.map((group) => (
          <Card key={group.client} className="p-5 sm:p-6">
            <div className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-[17px] font-bold text-zinc-950">
                  {group.client}
                </h3>
                <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[13px] text-zinc-500">
                  <span className="font-semibold text-zinc-800">
                    {formatINR(group.total)} pending
                  </span>
                  <span>·</span>
                  <span>
                    {group.invoices.length} invoice
                    {group.invoices.length > 1 ? "s" : ""}
                  </span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5 text-zinc-400" />
                    Oldest since {group.oldestDate}
                  </span>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopyReminder(group)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-[12.5px] font-medium text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-950"
                >
                  {copiedClient === group.client ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <MessageSquare className="h-3.5 w-3.5" />
                  )}
                  {copiedClient === group.client
                    ? "Copied!"
                    : "Copy WhatsApp Reminder"}
                </button>
                <button
                  type="button"
                  onClick={() => setReminding(group)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-[12.5px] font-medium text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-950"
                >
                  <Mail className="h-3.5 w-3.5" />
                  Send Email Reminder
                </button>
                <button
                  type="button"
                  onClick={() => handleMarkAllPaid(group)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-zinc-950 px-4 py-2 text-[12.5px] font-semibold text-white transition-colors hover:bg-zinc-800"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark All Paid
                </button>
              </div>
            </div>

            {/* Desktop Table */}
            <div className="mt-4 hidden overflow-x-auto md:block">
              <table className="w-full min-w-[820px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-zinc-200/80 font-mono text-[11px] font-semibold tracking-[0.06em] text-zinc-500">
                    <th className="py-3 pr-4">INVOICE</th>
                    <th className="py-3 pr-4">INVOICE DATE</th>
                    <th className="py-3 pr-4">PAYMENT DATE</th>
                    <th className="py-3 pr-4">WORK DONE</th>
                    <th className="py-3 pr-4 text-right">AMOUNT</th>
                    <th className="py-3 pr-4 text-center">STATUS</th>
                    <th className="py-3 pr-4 text-right">DAYS PENDING</th>
                    <th className="py-3 text-right">ACTION</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 text-[13.5px]">
                  {group.invoices.map((inv) => {
                    const badge = getAgingBadge(inv.daysOutstanding);
                    return (
                      <tr
                        key={inv.id}
                        className="transition-colors hover:bg-zinc-50/90"
                      >
                        <td className="py-3.5 pr-4 font-mono text-[12.5px] font-medium text-zinc-700">
                          {inv.invoiceNumber}
                        </td>
                        <td className="py-3.5 pr-4 font-mono text-[12px] text-zinc-500 whitespace-nowrap">
                          {formatIsoDate(inv.issuedAt, inv.date)}
                        </td>
                        <td className="py-3.5 pr-4 font-mono text-[12px] font-medium text-zinc-700 whitespace-nowrap">
                          {formatIsoDate(inv.dueAt ?? inv.issuedAt, inv.date)}
                        </td>
                        <td className="py-3.5 pr-4 text-zinc-700">
                          {inv.description}
                        </td>
                        <td className="py-3.5 pr-4 text-right font-mono text-[14px] font-bold text-zinc-950 tabular-nums">
                          {formatINR(inv.amount)}
                        </td>
                        <td className="py-3.5 pr-4 text-center">
                          <span
                            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold ${badge.classes}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td className="py-3.5 pr-4 text-right">
                          <span
                            className={`font-mono text-[13px] tabular-nums ${badge.daysColor}`}
                          >
                            {inv.daysOutstanding}{" "}
                            {inv.daysOutstanding === 1 ? "day" : "days"}
                          </span>
                        </td>
                        <td className="py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => onMarkPaid(inv.id)}
                            className="rounded-lg bg-zinc-950 px-3 py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-emerald-600"
                          >
                            Mark Paid
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card Layout */}
            <div className="mt-4 space-y-3 md:hidden">
              {group.invoices.map((inv) => {
                const badge = getAgingBadge(inv.daysOutstanding);
                return (
                  <div
                    key={inv.id}
                    className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="font-mono text-[12.5px] font-semibold text-zinc-900">
                          {inv.invoiceNumber}
                        </div>
                        <div className="mt-0.5 text-[12px] text-zinc-500">
                          {formatFullDate(inv)} · {inv.description}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono text-[15px] font-bold text-zinc-950 tabular-nums">
                          {formatINR(inv.amount)}
                        </div>
                        <span
                          className={`mt-1 inline-flex items-center rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${badge.classes}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-zinc-200/70 pt-3">
                      <span
                        className={`font-mono text-[12px] tabular-nums ${badge.daysColor}`}
                      >
                        {inv.daysOutstanding}{" "}
                        {inv.daysOutstanding === 1 ? "day" : "days"} pending
                      </span>
                      <button
                        type="button"
                        onClick={() => onMarkPaid(inv.id)}
                        className="rounded-lg bg-zinc-950 px-3 py-1.5 text-[12px] font-semibold text-white"
                      >
                        Mark Paid
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        ))}

        {groups.length === 0 && (
          <Card className="p-10 text-center">
            <p className="text-[14px] text-zinc-500">
              All client invoices have been paid. No pending receivables.
            </p>
          </Card>
        )}
      </div>

      {reminding && (
        <PaymentReminderModal
          client={reminding.client}
          kind="invoiceIds"
          items={reminding.invoices.map((i) => ({
            id: i.id,
            label: `${i.invoiceNumber} · ${i.description}`,
            amount: i.amount,
            dueDate: i.dueAt,
          }))}
          onClose={() => setReminding(null)}
          notify={onShowToast}
        />
      )}
    </div>
  );
}
