"use client";

import type { Payable } from "@/types/finance";
import { currencySymbol, formatINR } from "@/lib/format";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";

interface PayablesBillsProps {
  payables: Payable[];
  onMarkPaid: (id: string) => void;
}

export function PayablesBills({ payables, onMarkPaid }: PayablesBillsProps) {
  const upcoming = payables.filter((p) => p.status === "Upcoming");
  const paid = payables.filter((p) => p.status === "Paid");
  const upcomingTotal = upcoming.reduce((s, p) => s + p.amount, 0);
  const paidTotal = paid.reduce((s, p) => s + p.amount, 0);

  return (
    <div className="space-y-4">
      <header className="pb-2">
        <h1 className="text-[26px] font-bold tracking-[-0.03em] text-zinc-950">
          Payables
        </h1>
        <p className="mt-1 text-[14px] text-zinc-500">
          Upcoming bills and recurring costs your business needs to pay
        </p>
      </header>

      <div className="rounded-xl border border-blue-200/80 bg-blue-50/60 px-4 py-3 text-[13px] text-blue-900">
        <span className="font-semibold">What are Payables?</span> Money your business owes to vendors, software tools, or services. Tracking payables helps you avoid late fees and plan your cash runway.
      </div>

      {/* Summary */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <Card hover className="px-4 py-4">
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[#D97706]" />
            <span className="font-mono text-[10px] font-medium tracking-[0.1em] text-[#A1A1AA]">
              UPCOMING PAYABLES
            </span>
          </div>
          <div className="mt-2.5 font-mono text-[22px] font-bold tracking-[-0.02em] tabular-nums text-[#09090B]">
            {formatINR(upcomingTotal)}
          </div>
          <p className="mt-1.5 text-[11px] text-[#A1A1AA]">
            {upcoming.length} bill{upcoming.length !== 1 ? "s" : ""} due soon
          </p>
        </Card>
        <Card hover className="px-4 py-4">
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-[#16A34A]" />
            <span className="font-mono text-[10px] font-medium tracking-[0.1em] text-[#A1A1AA]">
              ALREADY PAID
            </span>
          </div>
          <div className="mt-2.5 font-mono text-[22px] font-bold tracking-[-0.02em] tabular-nums text-[#09090B]">
            {formatINR(paidTotal)}
          </div>
          <p className="mt-1.5 text-[11px] text-[#A1A1AA]">
            {paid.length} bill{paid.length !== 1 ? "s" : ""} paid
          </p>
        </Card>
      </section>

      {/* Table */}
      <Card className="p-5">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#E4E4E7] font-mono text-[10px] font-medium tracking-[0.08em] text-[#A1A1AA]">
                <th className="py-3 pr-4">BILL NAME</th>
                <th className="py-3 pr-4">CATEGORY</th>
                <th className="py-3 pr-4">DUE DATE</th>
                <th className="py-3 pr-4">FREQUENCY</th>
                <th className="py-3 pr-4 text-right">AMOUNT ({currencySymbol()})</th>
                <th className="py-3 pr-4 text-center">STATUS</th>
                <th className="py-3 text-right">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F4F4F5] text-[12px]">
              {payables.map((p) => (
                <tr key={p.id} className="transition-colors hover:bg-[#FAFAFA]">
                  <td className="py-3.5 pr-4 font-medium text-[#09090B]">
                    {p.billName}
                  </td>
                  <td className="py-3.5 pr-4 text-[#71717A]">{p.category}</td>
                  <td className="py-3.5 pr-4 text-[#A1A1AA]">{p.dueDate}</td>
                  <td className="py-3.5 pr-4">
                    <span className="inline-flex items-center rounded-md border border-[#E4E4E7] bg-[#F4F4F5] px-2 py-0.5 text-[10.5px] font-medium text-[#52525B]">
                      {p.repeat}
                    </span>
                  </td>
                  <td className="py-3.5 pr-4 text-right font-mono font-medium text-[#09090B] tabular-nums">
                    {formatINR(p.amount)}
                  </td>
                  <td className="py-3.5 pr-4 text-center">
                    <StatusBadge status={p.status === "Paid" ? "Paid" : "Unpaid"} />
                  </td>
                  <td className="py-3.5 text-right">
                    {p.status === "Upcoming" ? (
                      <button
                        type="button"
                        onClick={() => onMarkPaid(p.id)}
                        className="rounded-md bg-[#09090B] px-2.5 py-1 text-[11px] font-medium text-white transition-opacity hover:opacity-80"
                      >
                        Mark Paid
                      </button>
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
    </div>
  );
}
