"use client";

import { useState } from "react";
import { Check, MessageSquare, Search } from "lucide-react";
import type { Invoice, InvoiceFilter } from "@/types/finance";
import { formatINR } from "@/lib/format";
import { Card, CardHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";

interface InvoicesTableProps {
  invoices: Invoice[];
  onMarkPaid: (id: string) => void;
}

const AVATAR_STYLES = [
  "bg-zinc-900 text-white",
  "bg-blue-600 text-white",
  "bg-violet-600 text-white",
  "bg-emerald-600 text-white",
  "bg-amber-500 text-white",
];

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function getAvatarStyle(name: string): string {
  const hash = name.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return AVATAR_STYLES[hash % AVATAR_STYLES.length];
}

export function InvoicesTable({ invoices, onMarkPaid }: InvoicesTableProps) {
  const [filter, setFilter] = useState<InvoiceFilter>("all");
  const [search, setSearch] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const paidCount = invoices.filter((i) => i.status === "Paid").length;
  const unpaidCount = invoices.filter((i) => i.status === "Unpaid").length;

  const query = search.trim().toLowerCase();
  const filtered = invoices.filter((inv) => {
    if (filter === "paid" && inv.status !== "Paid") return false;
    if (filter === "unpaid" && inv.status !== "Unpaid") return false;
    if (query) {
      return (
        inv.invoiceNumber.toLowerCase().includes(query) ||
        inv.client.toLowerCase().includes(query) ||
        inv.description.toLowerCase().includes(query)
      );
    }
    return true;
  });

  const handleCopyReminder = (inv: Invoice) => {
    const text = `Hi ${inv.client}, friendly reminder regarding invoice ${inv.invoiceNumber} for ${formatINR(inv.amount)} (${inv.description}).`;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedId(inv.id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  return (
    <Card className="p-6">
      <CardHeader
        title="Recent Invoices & Receivables"
        subtitle="Track paid and pending client payments, or copy a reminder"
        action={
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search Input */}
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search invoices..."
                className="w-44 rounded-full border border-zinc-200 bg-zinc-50 py-1.5 pr-3.5 pl-9 text-[13px] text-zinc-900 placeholder:text-zinc-400 transition-all focus:w-56 focus:border-zinc-400 focus:bg-white focus:outline-none sm:w-52"
              />
            </div>

            {/* Filter Pills */}
            <div className="inline-flex items-center rounded-full border border-zinc-200/80 bg-zinc-100/80 p-1">
              <button
                type="button"
                onClick={() => setFilter("all")}
                className={`rounded-full px-3 py-1 text-[12.5px] font-medium transition-all ${
                  filter === "all"
                    ? "bg-zinc-950 text-white shadow-sm"
                    : "text-zinc-600 hover:text-zinc-950"
                }`}
              >
                All ({invoices.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter("paid")}
                className={`rounded-full px-3 py-1 text-[12.5px] font-medium transition-all ${
                  filter === "paid"
                    ? "bg-zinc-950 text-white shadow-sm"
                    : "text-zinc-600 hover:text-zinc-950"
                }`}
              >
                Paid ({paidCount})
              </button>
              <button
                type="button"
                onClick={() => setFilter("unpaid")}
                className={`rounded-full px-3 py-1 text-[12.5px] font-medium transition-all ${
                  filter === "unpaid"
                    ? "bg-zinc-950 text-white shadow-sm"
                    : "text-zinc-600 hover:text-zinc-950"
                }`}
              >
                Pending ({unpaidCount})
              </button>
            </div>
          </div>
        }
      />

      {/* Desktop Table */}
      <div className="mt-5 hidden overflow-x-auto md:block">
        <table className="w-full min-w-[740px] border-collapse text-left">
          <thead>
            <tr className="border-b border-zinc-200/80 font-mono text-[11px] font-semibold tracking-[0.06em] text-zinc-500">
              <th className="py-3.5 pr-4">INVOICE</th>
              <th className="py-3.5 pr-4">DATE</th>
              <th className="py-3.5 pr-4">CLIENT</th>
              <th className="py-3.5 pr-4">WORK DONE</th>
              <th className="py-3.5 pr-4 text-right">AMOUNT</th>
              <th className="py-3.5 pr-4 text-center">STATUS</th>
              <th className="py-3.5 text-right">ACTION</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 text-[13.5px]">
            {filtered.length > 0 ? (
              filtered.map((inv) => (
                <tr
                  key={inv.id}
                  className="group transition-colors hover:bg-zinc-50/90"
                >
                  <td className="py-4 pr-4 font-mono text-[13px] font-medium text-zinc-600">
                    {inv.invoiceNumber}
                  </td>
                  <td className="py-4 pr-4 text-zinc-500">{inv.date}</td>
                  <td className="py-4 pr-4">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-[10.5px] font-bold ${getAvatarStyle(inv.client)}`}
                      >
                        {getInitials(inv.client)}
                      </span>
                      <span className="font-semibold text-zinc-900">
                        {inv.client}
                      </span>
                    </div>
                  </td>
                  <td className="py-4 pr-4 text-zinc-600">
                    <div className="flex items-center gap-2">
                      <span>{inv.description}</span>
                      {inv.status === "Unpaid" && inv.daysOutstanding >= 30 ? (
                        <span className="rounded-full bg-rose-50 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-rose-600">
                          {inv.daysOutstanding}d overdue
                        </span>
                      ) : null}
                    </div>
                  </td>
                  <td className="py-4 pr-4 text-right font-mono text-[14px] font-bold text-zinc-950 tabular-nums">
                    {formatINR(inv.amount)}
                  </td>
                  <td className="py-4 pr-4 text-center">
                    <StatusBadge status={inv.status} />
                  </td>
                  <td className="py-4 text-right">
                    {inv.status === "Unpaid" ? (
                      <div className="inline-flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => onMarkPaid(inv.id)}
                          className="rounded-lg bg-zinc-950 px-3 py-1.5 text-[12px] font-semibold text-white transition-all hover:bg-emerald-600 active:scale-95"
                        >
                          Mark Paid
                        </button>
                        <button
                          type="button"
                          title="Copy reminder message"
                          onClick={() => handleCopyReminder(inv)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-500 transition-colors hover:border-zinc-300 hover:text-zinc-950"
                        >
                          {copiedId === inv.id ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <MessageSquare className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    ) : (
                      <span className="text-[12.5px] font-medium text-zinc-400">
                        Paid
                      </span>
                    )}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan={7}
                  className="py-10 text-center text-[14px] text-zinc-500"
                >
                  No invoices match your search.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Responsive Card View */}
      <div className="mt-5 space-y-3 md:hidden">
        {filtered.length > 0 ? (
          filtered.map((inv) => (
            <div
              key={inv.id}
              className="rounded-xl border border-zinc-200/80 bg-zinc-50/60 p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold ${getAvatarStyle(inv.client)}`}
                  >
                    {getInitials(inv.client)}
                  </span>
                  <div>
                    <div className="text-[14px] font-semibold text-zinc-900">
                      {inv.client}
                    </div>
                    <div className="font-mono text-[11.5px] text-zinc-500">
                      {inv.invoiceNumber} · {inv.date}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-mono text-[15px] font-bold text-zinc-950 tabular-nums">
                    {formatINR(inv.amount)}
                  </div>
                  <div className="mt-1">
                    <StatusBadge status={inv.status} />
                  </div>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 border-t border-zinc-200/70 pt-3">
                <span className="truncate text-[13px] text-zinc-600">
                  {inv.description}
                </span>
                {inv.status === "Unpaid" ? (
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onMarkPaid(inv.id)}
                      className="rounded-lg bg-zinc-950 px-3 py-1.5 text-[12px] font-semibold text-white"
                    >
                      Mark Paid
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyReminder(inv)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600"
                    >
                      {copiedId === inv.id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <MessageSquare className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                ) : null}
              </div>
            </div>
          ))
        ) : (
          <div className="py-8 text-center text-[13.5px] text-zinc-500">
            No invoices match your filter.
          </div>
        )}
      </div>
    </Card>
  );
}
