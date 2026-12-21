"use client";

import { useState } from "react";
import { Download, Printer } from "lucide-react";
import type { Invoice, ExpenseCategory } from "@/types/finance";
import { formatINR, formatPercent } from "@/lib/format";
import { Card } from "@/components/ui/card";

interface PLReportsProps {
  invoices: Invoice[];
  expenseCategories: ExpenseCategory[];
}

export function PLReports({ invoices, expenseCategories }: PLReportsProps) {
  const [hideAssets, setHideAssets] = useState(false);

  const totalIncome = invoices.reduce((s, i) => s + i.amount, 0);
  const cashReceived = invoices
    .filter((i) => i.status === "Paid")
    .reduce((s, i) => s + i.amount, 0);
  const uniqueClients = new Set(invoices.map((i) => i.client)).size;
  const avgRevenuePerClient =
    uniqueClients > 0 ? totalIncome / uniqueClients : 0;
  const avgMonthlyPerClient = avgRevenuePerClient / 6;
  const projectedLtv12m = avgMonthlyPerClient * 12;

  const bizCategories = expenseCategories.filter((c) => c.type === "business");
  const assetCategories = bizCategories.filter((c) => c.isCapex);
  const nonAssetBiz = bizCategories.filter((c) => !c.isCapex);
  const personalCategories = expenseCategories.filter((c) => c.type === "personal");

  const bizTotal = bizCategories.reduce((s, c) => s + c.amount, 0);
  const assetTotal = assetCategories.reduce((s, c) => s + c.amount, 0);
  const nonAssetBizTotal = nonAssetBiz.reduce((s, c) => s + c.amount, 0);
  const personalTotal = personalCategories.reduce((s, c) => s + c.amount, 0);

  const totalBizCosts = hideAssets ? nonAssetBizTotal : bizTotal;
  const businessProfit = totalIncome - totalBizCosts;
  const profitMargin = totalIncome > 0 ? (businessProfit / totalIncome) * 100 : 0;

  const cashLeft = cashReceived - totalBizCosts - personalTotal;

  const handleExportCSV = () => {
    const rows = [
      ["Category", "Item", "Amount"],
      ["Income", "Total Billed", String(totalIncome)],
      ["Income", "Cash Received", String(cashReceived)],
      ["Expense", "Business Costs", String(totalBizCosts)],
      ...(!hideAssets ? [["Expense", "Asset Purchases", String(assetTotal)]] : []),
      ["Expense", "Personal Withdrawals", String(personalTotal)],
      ["Summary", "Business Profit", String(businessProfit)],
      ["Summary", "Cash Left in Bank", String(cashLeft)],
    ];
    const csv = rows.map((r) => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sevenx-pnl-report.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-4">
      <header className="flex flex-col justify-between gap-4 pb-2 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-[26px] font-bold tracking-[-0.03em] text-zinc-950">
            Profit &amp; Loss Report
          </h1>
          <p className="mt-1 text-[14px] text-zinc-500">
            Clear breakdown of income, expenses, net profit, and net profit margin
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2 text-[11.5px] font-medium text-[#71717A] transition-colors hover:text-[#09090B]"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2 text-[11.5px] font-medium text-[#71717A] transition-colors hover:text-[#09090B]"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / PDF
          </button>
        </div>
      </header>

      {/* Toggle for asset exclusion */}
      <Card className="flex items-center justify-between px-5 py-3.5">
        <div>
          <span className="text-[12.5px] font-medium text-[#09090B]">
            Hide ₹27,000 Mobile Purchase
          </span>
          <span className="ml-2 text-[12px] text-zinc-500">
            Shows regular net profit margin without this one-time asset
          </span>
        </div>
        <button
          type="button"
          onClick={() => setHideAssets(!hideAssets)}
          className={`relative h-5 w-9 rounded-full transition-colors ${
            hideAssets ? "bg-[#09090B]" : "bg-[#E4E4E7]"
          }`}
        >
          <span
            className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${
              hideAssets ? "translate-x-4" : ""
            }`}
          />
        </button>
      </Card>

      {/* Report cards side by side */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Profit Summary */}
        <Card className="p-5">
          <h2 className="text-[15px] font-semibold text-zinc-900">
            Net Profit &amp; Margin
          </h2>
          <p className="mt-0.5 text-[12.5px] text-zinc-500">
            Total income minus business expenses
          </p>

          <div className="mt-5 space-y-3">
            <ReportLine label="Total Income" value={formatINR(totalIncome)} color="text-[#16A34A]" />
            <ReportLine label="Business Expenses" value={`− ${formatINR(totalBizCosts)}`} color="text-[#DC2626]" indent />
            {!hideAssets && assetTotal > 0 && (
              <div className="pl-4 text-[12px] text-zinc-500">
                Includes ₹{(assetTotal / 1000).toFixed(0)}k one-time asset purchase
              </div>
            )}
            <div className="border-t border-[#E4E4E7] pt-3">
              <div className="flex items-baseline justify-between">
                <span className="text-[14px] font-semibold text-[#09090B]">
                  Net Profit
                </span>
                <div className="text-right">
                  <span className={`font-mono text-[20px] font-bold tabular-nums ${businessProfit >= 0 ? "text-[#16A34A]" : "text-[#DC2626]"}`}>
                    {formatINR(businessProfit)}
                  </span>
                  <span className="ml-2 font-mono text-[12px] text-[#71717A] tabular-nums">
                    {formatPercent(profitMargin)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </Card>

        {/* Cash Summary */}
        <Card className="p-5">
          <h2 className="text-[15px] font-semibold text-zinc-900">
            Cash in Bank
          </h2>
          <p className="mt-0.5 text-[12.5px] text-zinc-500">
            Actual cash received minus all expenses
          </p>

          <div className="mt-5 space-y-3">
            <ReportLine label="Income Received" value={formatINR(cashReceived)} color="text-[#16A34A]" />
            <ReportLine label="Business Expenses" value={`− ${formatINR(totalBizCosts)}`} color="text-[#DC2626]" indent />
            <ReportLine label="Personal Expenses" value={`− ${formatINR(personalTotal)}`} color="text-[#DC2626]" indent />
            <div className="border-t border-[#E4E4E7] pt-3">
              <div className="flex items-baseline justify-between">
                <span className="text-[13px] font-semibold text-[#09090B]">
                  Cash Left in Bank
                </span>
                <span className={`font-mono text-[20px] font-bold tabular-nums ${cashLeft >= 0 ? "text-[#16A34A]" : "text-[#DC2626]"}`}>
                  {formatINR(cashLeft)}
                </span>
              </div>
            </div>
          </div>
        </Card>
      </section>

      {/* Client Value Metrics */}
      <Card className="p-5 sm:p-6">
        <h2 className="text-[15px] font-semibold text-zinc-900">
          Client Value Metrics
        </h2>
        <p className="mt-0.5 text-[12.5px] text-zinc-500">
          Helps you decide how much you can safely spend to win a new client
        </p>

        <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4">
            <div className="font-mono text-[11px] font-semibold tracking-[0.06em] text-zinc-500">
              AVG REVENUE PER CLIENT
            </div>
            <div className="mt-1.5 font-mono text-[22px] font-bold text-zinc-950 tabular-nums">
              {formatINR(avgRevenuePerClient)}
            </div>
            <div className="mt-1 text-[12px] text-zinc-500">
              Across {uniqueClients} active clients (6 months)
            </div>
          </div>

          <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4">
            <div className="font-mono text-[11px] font-semibold tracking-[0.06em] text-zinc-500">
              AVG MONTHLY / CLIENT
            </div>
            <div className="mt-1.5 font-mono text-[22px] font-bold text-zinc-950 tabular-nums">
              {formatINR(avgMonthlyPerClient)}/mo
            </div>
            <div className="mt-1 text-[12px] text-zinc-500">
              Average income per client each month
            </div>
          </div>

          <div className="rounded-xl border border-violet-200/80 bg-violet-50/60 p-4">
            <div className="font-mono text-[11px] font-semibold tracking-[0.06em] text-violet-700">
              PROJECTED LTV (12 MONTHS)
            </div>
            <div className="mt-1.5 font-mono text-[22px] font-bold text-violet-800 tabular-nums">
              {formatINR(projectedLtv12m)}
            </div>
            <div className="mt-1 text-[12px] text-violet-700/80">
              Expected revenue if a client stays 1 year
            </div>
          </div>
        </div>
      </Card>

      {/* Detailed breakdown */}
      <Card className="p-5">
        <h2 className="text-[15px] font-semibold text-zinc-900">
          Detailed Breakdown
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[500px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#E4E4E7] font-mono text-[11px] font-medium tracking-[0.08em] text-zinc-500">
                <th className="py-3 pr-4">ITEM</th>
                <th className="py-3 text-right">AMOUNT (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F4F4F5] text-[13.5px]">
              <tr className="hover:bg-[#FAFAFA]">
                <td className="py-3 pr-4 font-medium text-[#16A34A]">Total Income</td>
                <td className="py-3 text-right font-mono font-medium text-[#16A34A] tabular-nums">
                  {formatINR(totalIncome)}
                </td>
              </tr>
              <tr className="hover:bg-[#FAFAFA]">
                <td className="py-3 pr-4 text-[#52525B]">Income Received</td>
                <td className="py-3 text-right font-mono font-medium text-[#09090B] tabular-nums">
                  {formatINR(cashReceived)}
                </td>
              </tr>
              <tr className="hover:bg-[#FAFAFA]">
                <td className="py-3 pr-4 text-[#52525B]">Receivables (Pending)</td>
                <td className="py-3 text-right font-mono font-medium text-[#D97706] tabular-nums">
                  {formatINR(totalIncome - cashReceived)}
                </td>
              </tr>
              <tr className="hover:bg-[#FAFAFA]">
                <td className="py-3 pr-4 text-[#52525B]">Business Expenses</td>
                <td className="py-3 text-right font-mono font-medium text-[#DC2626] tabular-nums">
                  − {formatINR(nonAssetBizTotal)}
                </td>
              </tr>
              {!hideAssets && assetTotal > 0 && (
                <tr className="hover:bg-[#FAFAFA]">
                  <td className="py-3 pr-4 text-[#52525B]">Asset Purchases</td>
                  <td className="py-3 text-right font-mono font-medium text-[#DC2626] tabular-nums">
                    − {formatINR(assetTotal)}
                  </td>
                </tr>
              )}
              <tr className="hover:bg-[#FAFAFA]">
                <td className="py-3 pr-4 text-[#52525B]">Personal Expenses</td>
                <td className="py-3 text-right font-mono font-medium text-[#DC2626] tabular-nums">
                  − {formatINR(personalTotal)}
                </td>
              </tr>
              <tr className="border-t border-[#E4E4E7] bg-[#F0FDF4]">
                <td className="py-3.5 pr-4 font-semibold text-[#09090B]">
                  Net Profit ({formatPercent(profitMargin)} margin)
                </td>
                <td className={`py-3.5 text-right font-mono text-[14px] font-bold tabular-nums ${businessProfit >= 0 ? "text-[#16A34A]" : "text-[#DC2626]"}`}>
                  {formatINR(businessProfit)}
                </td>
              </tr>
              <tr className="bg-[#FAFAFA]">
                <td className="py-3.5 pr-4 font-semibold text-[#09090B]">
                  Cash Left in Bank
                </td>
                <td className={`py-3.5 text-right font-mono text-[14px] font-bold tabular-nums ${cashLeft >= 0 ? "text-[#16A34A]" : "text-[#DC2626]"}`}>
                  {formatINR(cashLeft)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function ReportLine({
  label,
  value,
  color,
  indent,
}: {
  label: string;
  value: string;
  color: string;
  indent?: boolean;
}) {
  return (
    <div className={`flex items-center justify-between ${indent ? "pl-3" : ""}`}>
      <span className={`text-[12.5px] ${indent ? "text-[#71717A]" : "text-[#52525B]"}`}>
        {label}
      </span>
      <span className={`font-mono text-[14px] font-semibold tabular-nums ${color}`}>
        {value}
      </span>
    </div>
  );
}
