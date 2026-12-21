"use client";

import { useState } from "react";
import type { ChartViewMode, MonthlyCashFlow } from "@/types/finance";
import { formatINR } from "@/lib/format";
import { Card, CardHeader } from "@/components/ui/card";

interface CashFlowChartProps {
  data: MonthlyCashFlow[];
}

export function CashFlowChart({ data }: CashFlowChartProps) {
  const [viewMode, setViewMode] = useState<ChartViewMode>("cashflow");
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);

  const maxVal = viewMode === "cashflow" ? 30000 : 20000;
  const yTicks =
    viewMode === "cashflow"
      ? [
          { label: "₹30k", pct: 100 },
          { label: "₹20k", pct: (20000 / maxVal) * 100 },
          { label: "₹10k", pct: (10000 / maxVal) * 100 },
          { label: "0", pct: 0 },
        ]
      : [
          { label: "₹20k", pct: 100 },
          { label: "₹10k", pct: (10000 / maxVal) * 100 },
          { label: "₹5k", pct: (5000 / maxVal) * 100 },
          { label: "0", pct: 0 },
        ];

  const totalReceived = data.reduce((sum, d) => sum + d.received, 0);
  const totalOutflows = data.reduce(
    (sum, d) => sum + d.bizExpense + d.ownerDraw,
    0
  );
  const totalNet = data.reduce((sum, d) => sum + d.netProfit, 0);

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
          title="Income vs. Expenses"
          subtitle={`${rangeLabel} · Hover any month to inspect details`}
          action={
            <div className="inline-flex items-center rounded-full border border-zinc-200/80 bg-zinc-100/80 p-1">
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
              <button
                type="button"
                onClick={() => setViewMode("profitability")}
                className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-all duration-200 ${
                  viewMode === "profitability"
                    ? "bg-zinc-950 text-white shadow-sm"
                    : "text-zinc-600 hover:text-zinc-950"
                }`}
              >
                Net Profit
              </button>
            </div>
          }
        />

        {/* Legend + Summary */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-[13px] font-medium text-zinc-600">
            {viewMode === "cashflow" ? (
              <>
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-zinc-950" />
                  Income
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
            ) : (
              <>
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                  Profit
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                  Loss
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-[12px]">
            {viewMode === "cashflow" ? (
              <>
                <span className="rounded-lg bg-zinc-100 px-2.5 py-1 font-semibold text-zinc-800">
                  Income: {formatINR(totalReceived)}
                </span>
                <span className="rounded-lg bg-rose-50 px-2.5 py-1 font-semibold text-rose-700">
                  Expenses: {formatINR(totalOutflows)}
                </span>
              </>
            ) : (
              <span
                className={`rounded-lg px-2.5 py-1 font-semibold ${
                  totalNet >= 0
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-rose-50 text-rose-700"
                }`}
              >
                6-Month Net Profit: {formatINR(totalNet)}
              </span>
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
                    className={`animate-scale-in pointer-events-none absolute top-0 z-20 min-w-[168px] rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-white shadow-[0_12px_32px_rgba(9,9,11,0.28)] ${tooltipAlign}`}
                  >
                    <div className="mb-1.5 flex items-center justify-between border-b border-zinc-800 pb-1.5">
                      <span className="text-[12px] font-semibold text-zinc-200">
                        {item.month} 2026
                      </span>
                      <span
                        className={`font-mono text-[11px] font-semibold ${
                          item.netProfit >= 0
                            ? "text-emerald-400"
                            : "text-rose-400"
                        }`}
                      >
                        {item.netProfit >= 0 ? "+" : ""}
                        {formatINR(item.netProfit)}
                      </span>
                    </div>
                    {viewMode === "cashflow" ? (
                      <div className="space-y-1 font-mono text-[11.5px]">
                        <div className="flex items-center justify-between gap-4">
                          <span className="text-zinc-400">Income</span>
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
                    ) : (
                      <div className="flex items-center justify-between font-mono text-[11.5px]">
                        <span className="text-zinc-400">Net Profit</span>
                        <span
                          className={`font-semibold ${
                            item.netProfit >= 0
                              ? "text-emerald-400"
                              : "text-rose-400"
                          }`}
                        >
                          {formatINR(item.netProfit)}
                        </span>
                      </div>
                    )}
                  </div>
                ) : null}

                <div className="flex h-[88%] w-full items-end justify-center gap-1 sm:gap-1.5">
                  {viewMode === "cashflow" ? (
                    <>
                      <div
                        className={`animate-bar-grow w-2.5 rounded-t-md bg-zinc-950 transition-all duration-200 sm:w-4 ${
                          hoveredMonth && !isHovered
                            ? "opacity-45"
                            : "opacity-100"
                        }`}
                        style={{
                          height: `${Math.max((item.received / maxVal) * 100, 3)}%`,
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
                          height: `${Math.max((item.bizExpense / maxVal) * 100, 3)}%`,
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
                          height: `${Math.max((item.ownerDraw / maxVal) * 100, 3)}%`,
                          animationDelay: `${i * 60 + 70}ms`,
                        }}
                      />
                    </>
                  ) : (
                    <div
                      className={`animate-bar-grow w-8 rounded-t-md transition-all duration-200 sm:w-10 ${
                        item.netProfit >= 0 ? "bg-emerald-500" : "bg-rose-500"
                      } ${
                        hoveredMonth && !isHovered
                          ? "opacity-45"
                          : "opacity-95"
                      }`}
                      style={{
                        height: `${Math.min(
                          Math.max((Math.abs(item.netProfit) / maxVal) * 100, 5),
                          100
                        )}%`,
                        animationDelay: `${i * 60}ms`,
                      }}
                    />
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
