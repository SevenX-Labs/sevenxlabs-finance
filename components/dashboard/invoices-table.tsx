"use client";

import { useState } from "react";
import { Check, MessageSquare } from "lucide-react";
import type { Invoice, InvoiceFilter } from "@/types/finance";
import { formatINR } from "@/lib/format";
import { Card, CardHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";

interface InvoicesTableProps {
  invoices: Invoice[];
  onMarkPaid: (id: string) => void;
}

export function InvoicesTable({ invoices, onMarkPaid }: InvoicesTableProps) {
  const [filter, setFilter] = useState<InvoiceFilter>("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const paidCount = invoices.filter((i) => i.status === "Paid").length;
  const unpaidCount = invoices.filter((i) => i.status === "Unpaid").length;

  const filtered = invoices.filter((inv) => {
    if (filter === "paid") return inv.status === "Paid";
    if (filter === "unpaid") return inv.status === "Unpaid";
    return true;
  });

  const handleCopyReminder = (inv: Invoice) => {
    const text = `Hi ${inv.client}, friendly reminder regarding invoice ${inv.invoiceNumber} for ${formatINR(inv.amount)} (${inv.description}).`;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedId(inv.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <Card className="p-5">
      <CardHeader
        title="Recent Invoices & Receivables"
        subtitle="Ledger Preview"
        action={
          <div className="inline-flex items-center rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-0.5">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                filter === "all"
                  ? "bg-[#09090B] text-white"
                  : "text-[#71717A] hover:text-[#09090B]"
              }`}
            >
              All ({invoices.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter("paid")}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                filter === "paid"
                  ? "bg-[#09090B] text-white"
                  : "text-[#71717A] hover:text-[#09090B]"
              }`}
            >
              Paid ({paidCount})
            </button>
            <button
              type="button"
              onClick={() => setFilter("unpaid")}
              className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                filter === "unpaid"
                  ? "bg-[#09090B] text-white"
                  : "text-[#71717A] hover:text-[#09090B]"
              }`}
            >
              Unpaid ({unpaidCount})
            </button>
          </div>
        }
      />

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[680px] border-collapse text-left">
          <thead>
            <tr className="border-b border-[#E4E4E7] font-mono text-[10px] font-medium tracking-[0.08em] text-[#A1A1AA]">
              <th className="py-3 pr-4">INVOICE</th>
              <th className="py-3 pr-4">DATE</th>
              <th className="py-3 pr-4">CLIENT</th>
              <th className="py-3 pr-4">DESCRIPTION</th>
              <th className="py-3 pr-4 text-right">AMOUNT</th>
              <th className="py-3 pr-4 text-center">STATUS</th>
              <th className="py-3 text-right">ACTIONS</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F4F4F5] text-[12px]">
            {filtered.map((inv) => (
              <tr
                key={inv.id}
                className="transition-colors hover:bg-[#FAFAFA]"
              >
                <td className="py-3.5 pr-4 font-mono text-[11.5px] text-[#71717A]">
                  {inv.invoiceNumber}
                </td>
                <td className="py-3.5 pr-4 text-[#A1A1AA]">{inv.date}</td>
                <td className="py-3.5 pr-4 font-medium text-[#09090B]">
                  {inv.client}
                </td>
                <td className="py-3.5 pr-4 text-[#71717A]">
                  {inv.description}
                </td>
                <td className="py-3.5 pr-4 text-right font-mono font-medium text-[#09090B] tabular-nums">
                  {formatINR(inv.amount)}
                </td>
                <td className="py-3.5 pr-4 text-center">
                  <StatusBadge status={inv.status} />
                </td>
                <td className="py-3.5 text-right">
                  {inv.status === "Unpaid" ? (
                    <div className="inline-flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onMarkPaid(inv.id)}
                        className="rounded-md bg-[#09090B] px-2.5 py-1 text-[11px] font-medium text-white transition-opacity hover:opacity-80"
                      >
                        Mark Paid
                      </button>
                      <button
                        type="button"
                        title="Copy payment reminder"
                        onClick={() => handleCopyReminder(inv)}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-[#E4E4E7] bg-[#FAFAFA] text-[#71717A] transition-colors hover:text-[#09090B]"
                      >
                        {copiedId === inv.id ? (
                          <Check className="h-3 w-3 text-[#09090B]" />
                        ) : (
                          <MessageSquare className="h-3 w-3" />
                        )}
                      </button>
                    </div>
                  ) : (
                    <span className="text-[#D4D4D8]">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
