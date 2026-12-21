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
          <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#09090B]">
            P&L Reports
          </h1>
          <p className="mt-0.5 text-[11.5px] text-[#A1A1AA]">
            Simple profit & cash summary for H2 2026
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
          <span className="ml-2 text-[11px] text-[#A1A1AA]">
            Shows recurring profit margin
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
          <h2 className="text-[13px] font-semibold text-[#09090B]">
            Profit Summary
          </h2>
          <p className="mt-0.5 text-[11px] text-[#A1A1AA]">
            Revenue minus business costs
          </p>

          <div className="mt-5 space-y-3">
            <ReportLine label="Total Income" value={formatINR(totalIncome)} color="text-[#09090B]" />
            <ReportLine label="Business Costs" value={`− ${formatINR(totalBizCosts)}`} color="text-[#71717A]" indent />
            {!hideAssets && assetTotal > 0 && (
              <div className="pl-4 text-[11px] text-[#A1A1AA]">
                Includes ₹{(assetTotal / 1000).toFixed(0)}k asset purchase
              </div>
            )}
            <div className="border-t border-[#E4E4E7] pt-3">
              <div className="flex items-baseline justify-between">
                <span className="text-[13px] font-semibold text-[#09090B]">
                  True Business Profit
                </span>
                <div className="text-right">
                  <span className="font-mono text-[20px] font-bold text-[#09090B] tabular-nums">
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
          <h2 className="text-[13px] font-semibold text-[#09090B]">
            Bank Cash Summary
          </h2>
          <p className="mt-0.5 text-[11px] text-[#A1A1AA]">
            Actual money in and out of the bank
          </p>

          <div className="mt-5 space-y-3">
            <ReportLine label="Cash Received" value={formatINR(cashReceived)} color="text-[#09090B]" />
            <ReportLine label="Business Costs" value={`− ${formatINR(totalBizCosts)}`} color="text-[#71717A]" indent />
            <ReportLine label="Personal Withdrawals" value={`− ${formatINR(personalTotal)}`} color="text-[#71717A]" indent />
            <div className="border-t border-[#E4E4E7] pt-3">
              <div className="flex items-baseline justify-between">
                <span className="text-[13px] font-semibold text-[#09090B]">
                  Cash Left in Bank
                </span>
                <span className="font-mono text-[20px] font-bold tabular-nums text-[#09090B]">
                  {formatINR(cashLeft)}
                </span>
              </div>
            </div>
          </div>
        </Card>
      </section>

      {/* Detailed breakdown */}
      <Card className="p-5">
        <h2 className="text-[13px] font-semibold text-[#09090B]">
          Line-by-Line Breakdown
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[500px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#E4E4E7] font-mono text-[10px] font-medium tracking-[0.08em] text-[#A1A1AA]">
                <th className="py-3 pr-4">LINE ITEM</th>
                <th className="py-3 text-right">AMOUNT (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F4F4F5] text-[12px]">
              <tr className="hover:bg-[#FAFAFA]">
                <td className="py-3 pr-4 font-medium text-[#09090B]">Total Income (Billed)</td>
                <td className="py-3 text-right font-mono font-medium text-[#09090B] tabular-nums">
                  {formatINR(totalIncome)}
                </td>
              </tr>
              <tr className="hover:bg-[#FAFAFA]">
                <td className="py-3 pr-4 text-[#52525B]">Cash Received</td>
                <td className="py-3 text-right font-mono font-medium text-[#09090B] tabular-nums">
                  {formatINR(cashReceived)}
                </td>
              </tr>
              <tr className="hover:bg-[#FAFAFA]">
                <td className="py-3 pr-4 text-[#52525B]">Outstanding (Unpaid)</td>
                <td className="py-3 text-right font-mono font-medium text-[#71717A] tabular-nums">
                  {formatINR(totalIncome - cashReceived)}
                </td>
              </tr>
              <tr className="hover:bg-[#FAFAFA]">
                <td className="py-3 pr-4 text-[#52525B]">Business Running Costs</td>
                <td className="py-3 text-right font-mono font-medium text-[#71717A] tabular-nums">
                  − {formatINR(nonAssetBizTotal)}
                </td>
              </tr>
              {!hideAssets && assetTotal > 0 && (
                <tr className="hover:bg-[#FAFAFA]">
                  <td className="py-3 pr-4 text-[#52525B]">Asset Purchases</td>
                  <td className="py-3 text-right font-mono font-medium text-[#71717A] tabular-nums">
                    − {formatINR(assetTotal)}
                  </td>
                </tr>
              )}
              <tr className="hover:bg-[#FAFAFA]">
                <td className="py-3 pr-4 text-[#52525B]">Personal Withdrawals</td>
                <td className="py-3 text-right font-mono font-medium text-[#71717A] tabular-nums">
                  − {formatINR(personalTotal)}
                </td>
              </tr>
              <tr className="border-t border-[#E4E4E7] bg-[#FAFAFA]">
                <td className="py-3.5 pr-4 font-semibold text-[#09090B]">
                  Business Profit
                </td>
                <td className="py-3.5 text-right font-mono text-[14px] font-bold text-[#09090B] tabular-nums">
                  {formatINR(businessProfit)}
                </td>
              </tr>
              <tr className="bg-[#FAFAFA]">
                <td className="py-3.5 pr-4 font-semibold text-[#09090B]">
                  Cash Left in Bank
                </td>
                <td className="py-3.5 text-right font-mono text-[14px] font-bold tabular-nums text-[#09090B]">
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
