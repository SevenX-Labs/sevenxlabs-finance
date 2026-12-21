"use client";

import { useState } from "react";
import { Check, CheckCheck, MessageSquare } from "lucide-react";
import type { Invoice } from "@/types/finance";
import { formatINR } from "@/lib/format";
import { Card } from "@/components/ui/card";

interface ReceivablesAgingProps {
  invoices: Invoice[];
  onMarkPaid: (id: string) => void;
}

interface ClientGroup {
  client: string;
  total: number;
  invoices: Invoice[];
}

export function ReceivablesAging({
  invoices,
  onMarkPaid,
}: ReceivablesAgingProps) {
  const [copiedClient, setCopiedClient] = useState<string | null>(null);

  const unpaid = invoices.filter((i) => i.status === "Unpaid");

  const bucket030 = unpaid
    .filter((i) => i.daysOutstanding <= 30)
    .reduce((s, i) => s + i.amount, 0);
  const bucket3160 = unpaid
    .filter((i) => i.daysOutstanding > 30 && i.daysOutstanding <= 60)
    .reduce((s, i) => s + i.amount, 0);
  const bucket60plus = unpaid
    .filter((i) => i.daysOutstanding > 60)
    .reduce((s, i) => s + i.amount, 0);

  const groupMap = new Map<string, Invoice[]>();
  for (const inv of unpaid) {
    const list = groupMap.get(inv.client) ?? [];
    list.push(inv);
    groupMap.set(inv.client, list);
  }

  const groups: ClientGroup[] = Array.from(groupMap.entries())
    .map(([client, invs]) => ({
      client,
      total: invs.reduce((s, i) => s + i.amount, 0),
      invoices: invs.sort((a, b) => b.daysOutstanding - a.daysOutstanding),
    }))
    .sort((a, b) => b.total - a.total);

  const handleCopyReminder = (group: ClientGroup) => {
    const invList = group.invoices
      .map((i) => `${i.invoiceNumber} — ${formatINR(i.amount)}`)
      .join("\n");
    const text = `Hi ${group.client},\n\nFriendly reminder about ${group.invoices.length} pending invoice(s) totalling ${formatINR(group.total)}:\n\n${invList}\n\nKindly process when convenient. Thank you!\n— SevenX Labs`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedClient(group.client);
    setTimeout(() => setCopiedClient(null), 1500);
  };

  const handleMarkAllPaid = (group: ClientGroup) => {
    for (const inv of group.invoices) {
      onMarkPaid(inv.id);
    }
  };

  return (
    <div className="space-y-4">
      <header className="pb-2">
        <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#09090B]">
          Receivables & Aging
        </h1>
        <p className="mt-0.5 text-[11.5px] text-[#A1A1AA]">
          Pending client payments grouped by how long they{"'"}ve been outstanding
        </p>
      </header>

      {/* Aging buckets */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        {[
          { label: "0–30 DAYS PENDING", amount: bucket030, style: "border-[#E4E4E7] bg-[#FAFAFA]" },
          { label: "31–60 DAYS LATE", amount: bucket3160, style: "border-[#D4D4D8] bg-[#F4F4F5]" },
          { label: "60+ DAYS OVERDUE", amount: bucket60plus, style: "border-[#09090B]/20 bg-[#09090B]/[0.04]" },
        ].map((b) => (
          <Card key={b.label} className={`px-4 py-4 ${b.style}`}>
            <span className="font-mono text-[10px] font-medium tracking-[0.1em] text-[#52525B]">
              {b.label}
            </span>
            <div className="mt-2.5 font-mono text-[22px] font-bold tracking-[-0.02em] tabular-nums text-[#09090B]">
              {formatINR(b.amount)}
            </div>
          </Card>
        ))}
      </section>

      {/* Client groups */}
      <div className="space-y-3.5">
        {groups.map((group) => (
          <Card key={group.client} className="p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-[14px] font-semibold text-[#09090B]">
                  {group.client}
                </h3>
                <p className="mt-0.5 text-[11.5px] text-[#A1A1AA]">
                  {formatINR(group.total)} pending · {group.invoices.length} unpaid invoice{group.invoices.length > 1 ? "s" : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleCopyReminder(group)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-1.5 text-[11px] font-medium text-[#71717A] transition-colors hover:text-[#09090B]"
                >
                  {copiedClient === group.client ? (
                    <Check className="h-3 w-3 text-[#09090B]" />
                  ) : (
                    <MessageSquare className="h-3 w-3" />
                  )}
                  {copiedClient === group.client ? "Copied!" : "Copy WhatsApp Reminder"}
                </button>
                <button
                  type="button"
                  onClick={() => handleMarkAllPaid(group)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#09090B] px-3 py-1.5 text-[11px] font-medium text-white transition-opacity hover:opacity-80"
                >
                  <CheckCheck className="h-3 w-3" />
                  Mark All Paid
                </button>
              </div>
            </div>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[500px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#E4E4E7] font-mono text-[10px] font-medium tracking-[0.08em] text-[#A1A1AA]">
                    <th className="py-2.5 pr-4">INVOICE</th>
                    <th className="py-2.5 pr-4">WORK DONE</th>
                    <th className="py-2.5 pr-4 text-right">AMOUNT</th>
                    <th className="py-2.5 text-right">DAYS OUTSTANDING</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F4F4F5] text-[12px]">
                  {group.invoices.map((inv) => (
                    <tr key={inv.id} className="transition-colors hover:bg-[#FAFAFA]">
                      <td className="py-3 pr-4 font-mono text-[11.5px] text-[#71717A]">
                        {inv.invoiceNumber}
                      </td>
                      <td className="py-3 pr-4 text-[#71717A]">
                        {inv.description}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono font-medium text-[#09090B] tabular-nums">
                        {formatINR(inv.amount)}
                      </td>
                      <td className="py-3 text-right">
                        <span
                          className={`font-mono text-[11.5px] font-medium tabular-nums ${
                            inv.daysOutstanding > 60
                              ? "text-[#09090B] font-bold"
                              : inv.daysOutstanding > 30
                                ? "text-[#52525B]"
                                : "text-[#A1A1AA]"
                          }`}
                        >
                          {inv.daysOutstanding}d
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        ))}

        {groups.length === 0 && (
          <Card className="p-8 text-center">
            <p className="text-[13px] text-[#A1A1AA]">
              All invoices have been paid. No pending receivables.
            </p>
          </Card>
        )}
      </div>
    </div>
  );
}
