"use client";

import { useState } from "react";
import type { OutflowSummary } from "@/types/finance";
import { formatINR, formatPercent } from "@/lib/format";
import { Card, CardHeader } from "@/components/ui/card";

interface OutflowsBreakdownProps {
  summary: OutflowSummary;
}

export function OutflowsBreakdown({ summary }: OutflowsBreakdownProps) {
  const [hoveredType, setHoveredType] = useState<
    "business" | "personal" | null
  >(null);

  const radius = 46;
  const circumference = 2 * Math.PI * radius;
  const bizStroke = (summary.businessSharePct / 100) * circumference;
  const personalStroke = circumference - bizStroke;
  const personalSharePct = 100 - summary.businessSharePct;

  const maxCategory = Math.max(
    ...summary.categories.map((c) => c.amount),
    1
  );

  const centerPct =
    hoveredType === "personal" ? personalSharePct : summary.businessSharePct;
  const centerLabel = hoveredType === "personal" ? "Personal" : "Business";

  return (
    <Card className="flex flex-col justify-between p-6">
      <div>
        <CardHeader
          title="Expense Breakdown"
          subtitle={`Total Expenses · ${formatINR(summary.totalOutflows)}`}
        />

        {/* Donut + Legend */}
        <div className="mt-5 flex flex-wrap items-center gap-6">
          <div className="relative flex h-[120px] w-[120px] shrink-0 items-center justify-center">
            <svg
              viewBox="0 0 120 120"
              className="h-full w-full -rotate-90 transform"
              aria-label="Business vs Personal outflows donut chart"
            >
              <circle
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                stroke="#F4F4F5"
                strokeWidth="12"
              />
              {/* Business Ops arc */}
              <circle
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                stroke="#09090B"
                strokeWidth={hoveredType === "business" ? 15 : 12}
                strokeDasharray={`${bizStroke} ${circumference}`}
                strokeLinecap="butt"
                onMouseEnter={() => setHoveredType("business")}
                onMouseLeave={() => setHoveredType(null)}
                className="cursor-pointer transition-all duration-200"
                style={{ opacity: hoveredType === "personal" ? 0.35 : 1 }}
              />
              {/* Personal Draws arc */}
              <circle
                cx="60"
                cy="60"
                r={radius}
                fill="none"
                stroke="#E11D48"
                strokeWidth={hoveredType === "personal" ? 15 : 12}
                strokeDasharray={`${personalStroke} ${circumference}`}
                strokeDashoffset={-bizStroke}
                strokeLinecap="butt"
                onMouseEnter={() => setHoveredType("personal")}
                onMouseLeave={() => setHoveredType(null)}
                className="cursor-pointer transition-all duration-200"
                style={{ opacity: hoveredType === "business" ? 0.35 : 1 }}
              />
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-mono text-[17px] font-bold leading-none text-zinc-950">
                {formatPercent(centerPct)}
              </span>
              <span className="mt-1 text-[11px] font-medium text-zinc-500">
                {centerLabel}
              </span>
            </div>
          </div>

          <div className="flex-1 space-y-3">
            <div
              onMouseEnter={() => setHoveredType("business")}
              onMouseLeave={() => setHoveredType(null)}
              className={`cursor-pointer rounded-xl p-2 transition-colors ${
                hoveredType === "business" ? "bg-zinc-100" : "hover:bg-zinc-50"
              }`}
            >
              <div className="flex items-center gap-2 text-[12.5px] font-medium text-zinc-600">
                <span className="h-2.5 w-2.5 rounded-full bg-zinc-950" />
                <span>Business Expenses</span>
              </div>
              <div className="mt-0.5 pl-4.5 font-mono text-[17px] font-bold text-zinc-950 tabular-nums">
                {formatINR(summary.businessOps)}
              </div>
            </div>

            <div
              onMouseEnter={() => setHoveredType("personal")}
              onMouseLeave={() => setHoveredType(null)}
              className={`cursor-pointer rounded-xl p-2 transition-colors ${
                hoveredType === "personal" ? "bg-rose-50" : "hover:bg-zinc-50"
              }`}
            >
              <div className="flex items-center gap-2 text-[12.5px] font-medium text-zinc-600">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                <span>Personal Expenses</span>
              </div>
              <div className="mt-0.5 pl-4.5 font-mono text-[17px] font-bold text-zinc-950 tabular-nums">
                {formatINR(summary.personalDraws)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Category progress bars */}
      <div className="mt-5 space-y-3 border-t border-zinc-100 pt-4">
        {summary.categories.map((cat) => {
          const widthPct = Math.max((cat.amount / maxCategory) * 100, 4);
          const sharePct =
            summary.totalOutflows > 0
              ? (cat.amount / summary.totalOutflows) * 100
              : 0;
          const isDimmed = hoveredType !== null && hoveredType !== cat.type;
          return (
            <div
              key={cat.id}
              onMouseEnter={() => setHoveredType(cat.type)}
              onMouseLeave={() => setHoveredType(null)}
              className={`cursor-pointer transition-opacity duration-200 ${
                isDimmed ? "opacity-40" : "opacity-100"
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[13px]">
                <span className="font-medium text-zinc-700">{cat.label}</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11.5px] text-zinc-400">
                    {formatPercent(sharePct)}
                  </span>
                  <span className="font-mono text-[13px] font-semibold text-zinc-900 tabular-nums">
                    {formatINR(cat.amount)}
                  </span>
                </div>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    cat.type === "personal" ? "bg-rose-500" : "bg-zinc-900"
                  }`}
                  style={{ width: `${widthPct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
