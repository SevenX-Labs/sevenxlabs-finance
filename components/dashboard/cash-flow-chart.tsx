"use client";

import { useState } from "react";
import type { ChartViewMode, MonthlyCashFlow } from "@/types/finance";
import { DATE_RANGE_LABEL } from "@/data/mock-finance";
import { formatINR } from "@/lib/format";
import { Card, CardHeader } from "@/components/ui/card";

interface CashFlowChartProps {
  data: MonthlyCashFlow[];
}

export function CashFlowChart({ data }: CashFlowChartProps) {
  const [viewMode, setViewMode] = useState<ChartViewMode>("cashflow");
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);

  const maxVal = viewMode === "cashflow" ? 30000 : 15000;
  const yTicks =
    viewMode === "cashflow"
      ? [
          { label: "₹20k", pct: (20000 / maxVal) * 100 },
          { label: "₹10k", pct: (10000 / maxVal) * 100 },
          { label: "0", pct: 0 },
        ]
      : [
          { label: "₹10k", pct: (10000 / maxVal) * 100 },
          { label: "₹5k", pct: (5000 / maxVal) * 100 },
          { label: "0", pct: 0 },
        ];

  const activePoint = hoveredMonth
    ? data.find((d) => d.month === hoveredMonth)
    : null;

  return (
    <Card className="flex flex-col justify-between p-5">
      <div>
        <CardHeader
          title="Cash Flow & Outflows"
          subtitle={DATE_RANGE_LABEL}
          action={
            <div className="inline-flex items-center rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("cashflow")}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  viewMode === "cashflow"
                    ? "bg-[#09090B] text-white"
                    : "text-[#71717A] hover:text-[#09090B]"
                }`}
              >
                Cash Flow
              </button>
              <button
                type="button"
                onClick={() => setViewMode("profitability")}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  viewMode === "profitability"
                    ? "bg-[#09090B] text-white"
                    : "text-[#71717A] hover:text-[#09090B]"
                }`}
              >
                Profitability
              </button>
            </div>
          }
        />

        {/* Legend */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-4 text-[11px] text-[#52525B]">
            {viewMode === "cashflow" ? (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-[2px] bg-[#09090B]" />
                  Received
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-[2px] bg-[#A1A1AA]" />
                  Biz Expense
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-[2px] bg-[#D4D4D8]" />
                  Owner Draw
                </span>
              </>
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-[2px] bg-[#09090B]" />
                Operating Profit / (Loss)
              </span>
            )}
          </div>

          {activePoint ? (
            <div className="flex items-center gap-3 font-mono text-[10.5px] text-[#09090B]">
              <span className="text-[#A1A1AA]">{activePoint.month}:</span>
              {viewMode === "cashflow" ? (
                <>
                  <span className="font-semibold">
                    {formatINR(activePoint.received)}
                  </span>
                  <span className="text-[#71717A]">
                    {formatINR(activePoint.bizExpense)}
                  </span>
                  <span className="text-[#A1A1AA]">
                    {formatINR(activePoint.ownerDraw)}
                  </span>
                </>
              ) : (
                <span className="font-semibold">
                  {formatINR(activePoint.netProfit)}
                </span>
              )}
            </div>
          ) : null}
        </div>
      </div>

      {/* Chart Area */}
      <div className="relative mt-6 h-[220px] w-full pl-10">
        {/* Grid lines & Y-axis labels */}
        {yTicks.map((tick) => (
          <div
            key={tick.label}
            className="pointer-events-none absolute right-0 left-0 flex items-center"
            style={{ bottom: `calc(${tick.pct}% + 24px)` }}
          >
            <span className="w-8 pr-2 text-right font-mono text-[10px] text-[#A1A1AA]">
              {tick.label}
            </span>
            <div className="h-px flex-1 bg-[#F4F4F5]" />
          </div>
        ))}

        {/* Bars */}
        <div className="relative z-10 flex h-[calc(100%-24px)] items-end justify-around gap-2">
          {data.map((item) => {
            const isHovered = hoveredMonth === item.month;
            return (
              <div
                key={item.month}
                onMouseEnter={() => setHoveredMonth(item.month)}
                onMouseLeave={() => setHoveredMonth(null)}
                className="group flex h-full flex-1 flex-col items-center justify-end"
              >
                <div className="flex h-full w-full items-end justify-center gap-1.5 px-1">
                  {viewMode === "cashflow" ? (
                    <>
                      <div
                        className={`w-3.5 rounded-t-[4px] bg-[#09090B] transition-all duration-300 ${
                          isHovered ? "opacity-100" : "opacity-90"
                        }`}
                        style={{
                          height: `${Math.max((item.received / maxVal) * 100, 2)}%`,
                        }}
                      />
                      <div
                        className={`w-3.5 rounded-t-[4px] bg-[#A1A1AA] transition-all duration-300 ${
                          isHovered ? "opacity-100" : "opacity-70"
                        }`}
                        style={{
                          height: `${Math.max((item.bizExpense / maxVal) * 100, 2)}%`,
                        }}
                      />
                      <div
                        className={`w-3.5 rounded-t-[4px] bg-[#D4D4D8] transition-all duration-300 ${
                          isHovered ? "opacity-100" : "opacity-70"
                        }`}
                        style={{
                          height: `${Math.max((item.ownerDraw / maxVal) * 100, 2)}%`,
                        }}
                      />
                    </>
                  ) : (
                    <div
                      className={`w-7 rounded-t-[4px] transition-all duration-300 ${
                        item.netProfit >= 0 ? "bg-[#09090B]" : "bg-[#A1A1AA]"
                      } ${isHovered ? "opacity-100" : "opacity-85"}`}
                      style={{
                        height: `${Math.min(
                          Math.max((Math.abs(item.netProfit) / maxVal) * 100, 4),
                          100
                        )}%`,
                      }}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* X-axis labels */}
        <div className="flex h-6 items-center justify-around">
          {data.map((item) => (
            <span
              key={item.month}
              className={`flex-1 text-center font-mono text-[10.5px] transition-colors ${
                hoveredMonth === item.month
                  ? "text-[#09090B]"
                  : "text-[#A1A1AA]"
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
