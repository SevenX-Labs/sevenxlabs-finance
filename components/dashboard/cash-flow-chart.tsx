"use client";

import { useState } from "react";
import type { ChartViewMode, MonthlyCashFlow } from "@/types/finance";
import { currencySymbol, formatINR } from "@/lib/format";
import { Card, CardHeader } from "@/components/ui/card";

interface CashFlowChartProps {
  data: MonthlyCashFlow[];
}

export function CashFlowChart({ data }: CashFlowChartProps) {
  // Default to Monthly Performance ("profitability" key maps to Monthly Revenue vs Expenses)
  const [viewMode, setViewMode] = useState<ChartViewMode>("profitability");
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);

  const highestValue = data.reduce((max, item) => {
    const rev = item.billedRevenue ?? item.received;
    const totalExp = item.bizExpense + item.ownerDraw;
    return Math.max(max, rev, item.received, totalExp, item.bizExpense);
  }, 10000);

  const maxVal = Math.max(Math.ceil(highestValue / 10000) * 10000, 30000);
  const yTicks = [
    { label: `${currencySymbol()}${Math.round(maxVal / 1000)}k`, pct: 100 },
    { label: `${currencySymbol()}${Math.round((maxVal * 2) / 3000)}k`, pct: 66.6 },
    { label: `${currencySymbol()}${Math.round(maxVal / 3000)}k`, pct: 33.3 },
    { label: "0", pct: 0 },
  ];

  const totalReceived = data.reduce((sum, d) => sum + d.received, 0);
  const totalBilledRevenue = data.reduce(
    (sum, d) => sum + (d.billedRevenue ?? d.received),
    0
  );
  const totalReceivable = data.reduce(
    (sum, d) => sum + (d.receivable ?? 0),
    0
  );
  const totalOutflows = data.reduce(
    (sum, d) => sum + d.bizExpense + d.ownerDraw,
    0
  );

  const rangeLabel =
    data.length === 0
      ? "No data for this period"
      : data.length === 1
        ? data[0].month
        : `${data[0].month} — ${data[data.length - 1].month}`;

  return (
    <Card className="flex flex-col justify-between p-6">
      <div>
        <CardHeader
          title={
            viewMode === "profitability"
              ? "Monthly Performance"
              : "Income vs. Expenses"
          }
          subtitle={`${rangeLabel} · Hover any month to inspect details`}
          action={
            <div className="inline-flex items-center rounded-full border border-zinc-200/80 bg-zinc-100/80 p-1">
              <button
                type="button"
                onClick={() => setViewMode("profitability")}
                className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-all duration-200 ${
                  viewMode === "profitability"
                    ? "bg-zinc-950 text-white shadow-sm"
                    : "text-zinc-600 hover:text-zinc-950"
                }`}
              >
                Monthly Performance
              </button>
              <button
                type="button"
                onClick={() => setViewMode("cashflow")}
                className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-all duration-200 ${
                  viewMode === "cashflow"
                    ? "bg-zinc-950 text-white shadow-sm"
                    : "text-zinc-600 hover:text-zinc-950"
                }`}
              >
                Cash Flow
              </button>
            </div>
          }
        />

        {/* Legend + Summary */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-[13px] font-medium text-zinc-600">
            {viewMode === "profitability" ? (
              <>
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-zinc-950" />
                  Total Revenue
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                  Receivable
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                  Total Expense
                </span>
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-zinc-950" />
                  Collected
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                  Business Expense
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-zinc-300" />
                  Personal
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-[12px]">
            {viewMode === "profitability" ? (
              <>
                <span className="rounded-lg bg-zinc-100 px-2.5 py-1 font-semibold text-zinc-900">
                  Revenue: {formatINR(totalBilledRevenue)}
                </span>
                <span className="rounded-lg bg-amber-50 px-2.5 py-1 font-semibold text-amber-700">
                  Pending: {formatINR(totalReceivable)}
                </span>
                <span className="rounded-lg bg-rose-50 px-2.5 py-1 font-semibold text-rose-700">
                  Expenses: {formatINR(totalOutflows)}
                </span>
              </>
            ) : (
              <>
                <span className="rounded-lg bg-zinc-100 px-2.5 py-1 font-semibold text-zinc-800">
                  Collected: {formatINR(totalReceived)}
                </span>
                <span className="rounded-lg bg-rose-50 px-2.5 py-1 font-semibold text-rose-700">
                  Expenses: {formatINR(totalOutflows)}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Chart Area */}
      <div className="relative mt-7 h-[270px] w-full pl-12">
        {/* Grid lines & Y-axis labels */}
        {yTicks.map((tick) => (
          <div
            key={tick.label}
            className="pointer-events-none absolute right-0 left-0 flex items-center"
            style={{ bottom: `calc(${tick.pct}% * 0.88 + 28px)` }}
          >
            <span className="w-10 pr-2.5 text-right font-mono text-[11.5px] font-medium text-zinc-400">
              {tick.label}
            </span>
            <div className="h-px flex-1 border-b border-dashed border-zinc-200" />
          </div>
        ))}

        {/* Bars */}
        <div className="relative z-10 flex h-[calc(100%-28px)] items-end justify-around gap-1.5 sm:gap-3">
          {data.map((item, i) => {
            const isHovered = hoveredMonth === item.month;
            const billed = item.billedRevenue ?? item.received;
            const pending = item.receivable ?? 0;
            const totalExp = item.bizExpense + item.ownerDraw;
            const tooltipAlign =
              i === 0
                ? "left-0"
                : i === data.length - 1
                  ? "right-0"
                  : "left-1/2 -translate-x-1/2";
            return (
              <div
                key={item.month}
                onMouseEnter={() => setHoveredMonth(item.month)}
                onMouseLeave={() => setHoveredMonth(null)}
                className={`group relative flex h-full flex-1 cursor-pointer flex-col items-center justify-end rounded-xl px-1 transition-colors duration-150 ${
                  isHovered ? "bg-zinc-100/75" : ""
                }`}
              >
                {/* Floating Tooltip */}
                {isHovered ? (
                  <div
                    className={`animate-scale-in pointer-events-none absolute top-0 z-20 min-w-[186px] rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-white shadow-[0_12px_32px_rgba(9,9,11,0.28)] ${tooltipAlign}`}
                  >
                    <div className="mb-1.5 flex items-center justify-between border-b border-zinc-800 pb-1.5">
                      <span className="text-[12px] font-semibold text-zinc-200">
                        {item.month}
                      </span>
                      <span
                        className={`font-mono text-[11px] font-semibold ${
                          billed - totalExp >= 0
                            ? "text-emerald-400"
                            : "text-rose-400"
                        }`}
                      >
                        {billed - totalExp >= 0 ? "+" : ""}
                        {formatINR(billed - totalExp)}
                      </span>
                    </div>
                    {viewMode === "profitability" ? (
                      <div className="space-y-1 font-mono text-[11.5px]">
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-zinc-400">Revenue</span>
                          <span className="font-semibold text-white">
                            {formatINR(billed)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-zinc-400">Collected</span>
                          <span className="font-semibold text-emerald-400">
                            {formatINR(item.received)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-zinc-400">Receivable</span>
                          <span className="font-semibold text-amber-400">
                            {formatINR(pending)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-4 border-t border-zinc-800 pt-1">
                          <span className="text-zinc-400">Expense</span>
                          <span className="font-semibold text-rose-400">
                            {formatINR(totalExp)}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-1 font-mono text-[11.5px]">
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-zinc-400">Collected</span>
                          <span className="font-semibold text-white">
                            {formatINR(item.received)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-zinc-400">Business</span>
                          <span className="font-semibold text-rose-400">
                            {formatINR(item.bizExpense)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-zinc-400">Personal</span>
                          <span className="font-semibold text-zinc-300">
                            {formatINR(item.ownerDraw)}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                ) : null}

                <div className="flex h-[88%] w-full items-end justify-center gap-1 sm:gap-1.5">
                  {viewMode === "profitability" ? (
                    <>
                      <div
                        className={`animate-bar-grow w-2.5 rounded-t-md bg-zinc-950 transition-all duration-200 sm:w-4 ${
                          hoveredMonth && !isHovered
                            ? "opacity-45"
                            : "opacity-100"
                        }`}
                        style={{
                          height: `${billed > 0 ? Math.max((billed / maxVal) * 100, 3) : 0}%`,
                          animationDelay: `${i * 60}ms`,
                        }}
                      />
                      <div
                        className={`animate-bar-grow w-2.5 rounded-t-md bg-amber-500 transition-all duration-200 sm:w-4 ${
                          hoveredMonth && !isHovered
                            ? "opacity-40"
                            : "opacity-90"
                        }`}
                        style={{
                          height: `${pending > 0 ? Math.max((pending / maxVal) * 100, 3) : 0}%`,
                          animationDelay: `${i * 60 + 35}ms`,
                        }}
                      />
                      <div
                        className={`animate-bar-grow w-2.5 rounded-t-md bg-rose-500 transition-all duration-200 sm:w-4 ${
                          hoveredMonth && !isHovered
                            ? "opacity-40"
                            : "opacity-85"
                        }`}
                        style={{
                          height: `${totalExp > 0 ? Math.max((totalExp / maxVal) * 100, 3) : 0}%`,
                          animationDelay: `${i * 60 + 70}ms`,
                        }}
                      />
                    </>
                  ) : (
                    <>
                      <div
                        className={`animate-bar-grow w-2.5 rounded-t-md bg-zinc-950 transition-all duration-200 sm:w-4 ${
                          hoveredMonth && !isHovered
                            ? "opacity-45"
                            : "opacity-100"
                        }`}
                        style={{
                          height: `${item.received > 0 ? Math.max((item.received / maxVal) * 100, 3) : 0}%`,
                          animationDelay: `${i * 60}ms`,
                        }}
                      />
                      <div
                        className={`animate-bar-grow w-2.5 rounded-t-md bg-rose-500 transition-all duration-200 sm:w-4 ${
                          hoveredMonth && !isHovered
                            ? "opacity-40"
                            : "opacity-85"
                        }`}
                        style={{
                          height: `${item.bizExpense > 0 ? Math.max((item.bizExpense / maxVal) * 100, 3) : 0}%`,
                          animationDelay: `${i * 60 + 35}ms`,
                        }}
                      />
                      <div
                        className={`animate-bar-grow w-2.5 rounded-t-md bg-zinc-300 transition-all duration-200 sm:w-4 ${
                          hoveredMonth && !isHovered
                            ? "opacity-40"
                            : "opacity-90"
                        }`}
                        style={{
                          height: `${item.ownerDraw > 0 ? Math.max((item.ownerDraw / maxVal) * 100, 3) : 0}%`,
                          animationDelay: `${i * 60 + 70}ms`,
                        }}
                      />
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* X-axis labels */}
        <div className="flex h-7 items-center justify-around gap-1.5 sm:gap-3">
          {data.map((item) => (
            <span
              key={item.month}
              className={`flex-1 text-center font-mono text-[12px] transition-colors duration-150 ${
                hoveredMonth === item.month
                  ? "font-bold text-zinc-950"
                  : "font-medium text-zinc-500"
              }`}
            >
              {item.month}
            </span>
          ))}
        </div>
      </div>
    </Card>
  );
}
