"use client";

import { useState } from "react";
import type { ExpenseEntry, ExpenseTabId } from "@/types/finance";
import { formatINR } from "@/lib/format";
import { Card } from "@/components/ui/card";

interface ExpensesDrawingsProps {
  entries: ExpenseEntry[];
}

const TABS: { id: ExpenseTabId; label: string }[] = [
  { id: "business", label: "Business Expenses" },
  { id: "assets", label: "Asset Purchases" },
  { id: "personal", label: "Personal Expenses" },
];

const TYPE_BADGE: Record<ExpenseTabId, { text: string; classes: string }> = {
  business: {
    text: "Business",
    classes: "border-zinc-200 bg-zinc-100 text-zinc-900",
  },
  assets: {
    text: "Asset",
    classes: "border-zinc-300 bg-zinc-100 text-zinc-700",
  },
  personal: {
    text: "Personal",
    classes: "border-dashed border-zinc-400 bg-transparent text-zinc-600",
  },
};

export function ExpensesDrawings({ entries }: ExpensesDrawingsProps) {
  const [activeTab, setActiveTab] = useState<ExpenseTabId>("business");

  const filtered = entries.filter((e) => e.type === activeTab);
  const tabTotal = filtered.reduce((s, e) => s + e.amount, 0);

  const bizTotal = entries
    .filter((e) => e.type === "business")
    .reduce((s, e) => s + e.amount, 0);
  const assetTotal = entries
    .filter((e) => e.type === "assets")
    .reduce((s, e) => s + e.amount, 0);
  const personalTotal = entries
    .filter((e) => e.type === "personal")
    .reduce((s, e) => s + e.amount, 0);

  return (
    <div className="space-y-4">
      <header className="pb-2">
        <h1 className="text-[26px] font-bold tracking-[-0.03em] text-zinc-950">
          Expenses
        </h1>
        <p className="mt-1 text-[14px] text-zinc-500">
          Business costs, one-time asset purchases, and personal expenses
        </p>
      </header>

      {/* Summary strip */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        {[
          { label: "BUSINESS EXPENSES", value: formatINR(bizTotal) },
          { label: "ASSET PURCHASES", value: formatINR(assetTotal) },
          { label: "PERSONAL EXPENSES", value: formatINR(personalTotal) },
        ].map((kpi) => (
          <Card key={kpi.label} className="px-4 py-4">
            <span className="font-mono text-[10px] font-medium tracking-[0.1em] text-[#A1A1AA]">
              {kpi.label}
            </span>
            <div className="mt-2.5 font-mono text-[22px] font-bold tracking-[-0.02em] tabular-nums text-[#09090B]">
              {kpi.value}
            </div>
          </Card>
        ))}
      </section>

      {/* Tab switcher + table */}
      <Card className="p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex items-center rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-0.5">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-md px-3 py-1.5 text-[11px] font-medium transition-colors ${
                  activeTab === tab.id
                    ? "bg-[#09090B] text-white"
                    : "text-[#71717A] hover:text-[#09090B]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <span className="font-mono text-[12px] text-[#A1A1AA]">
            Total: <span className="font-semibold text-[#09090B]">{formatINR(tabTotal)}</span>
          </span>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[600px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#E4E4E7] font-mono text-[10px] font-medium tracking-[0.08em] text-[#A1A1AA]">
                <th className="py-3 pr-4">DATE</th>
                <th className="py-3 pr-4">EXPENSE</th>
                <th className="py-3 pr-4">CATEGORY</th>
                <th className="py-3 pr-4">TYPE</th>
                <th className="py-3 pr-4 text-right">AMOUNT (₹)</th>
                <th className="py-3">NOTE</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F4F4F5] text-[12px]">
              {filtered.map((entry) => {
                const badge = TYPE_BADGE[entry.type];
                return (
                  <tr key={entry.id} className="transition-colors hover:bg-[#FAFAFA]">
                    <td className="py-3.5 pr-4 text-[#A1A1AA]">{entry.date}</td>
                    <td className="py-3.5 pr-4 font-medium text-[#09090B]">
                      {entry.item}
                    </td>
                    <td className="py-3.5 pr-4 text-[#71717A]">
                      {entry.category}
                    </td>
                    <td className="py-3.5 pr-4">
                      <span className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-[11px] font-medium ${badge.classes}`}>
                        {badge.text}
                      </span>
                    </td>
                    <td className="py-3.5 pr-4 text-right font-mono font-medium text-[#09090B] tabular-nums">
                      {formatINR(entry.amount)}
                    </td>
                    <td className="py-3.5 text-[#A1A1AA]">
                      {entry.notes || "—"}
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[12px] text-[#A1A1AA]">
                    No expenses in this category yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
