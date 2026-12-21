import type { OutflowSummary } from "@/types/finance";
import { formatINR, formatPercent } from "@/lib/format";
import { Card, CardHeader } from "@/components/ui/card";

interface OutflowsBreakdownProps {
  summary: OutflowSummary;
}

export function OutflowsBreakdown({ summary }: OutflowsBreakdownProps) {
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const bizStroke = (summary.businessSharePct / 100) * circumference;
  const personalStroke = circumference - bizStroke;
  const maxCategory = Math.max(
    ...summary.categories.map((c) => c.amount),
    1
  );

  return (
    <Card className="p-5">
      <CardHeader
        title="Business vs. Personal"
        subtitle={`Total Outflows · ${formatINR(summary.totalOutflows)}`}
      />

      {/* Donut + Legend */}
      <div className="mt-5 flex items-center gap-6">
        <div className="relative flex h-[92px] w-[92px] shrink-0 items-center justify-center">
          <svg
            viewBox="0 0 92 92"
            className="h-full w-full -rotate-90 transform"
            aria-label="Business vs Personal outflows donut chart"
          >
            <circle
              cx="46"
              cy="46"
              r={radius}
              fill="none"
              stroke="#F4F4F5"
              strokeWidth="9"
            />
            {/* Business Ops arc */}
            <circle
              cx="46"
              cy="46"
              r={radius}
              fill="none"
              stroke="#09090B"
              strokeWidth="9"
              strokeDasharray={`${bizStroke} ${circumference}`}
              strokeLinecap="butt"
            />
            {/* Personal Draws arc */}
            <circle
              cx="46"
              cy="46"
              r={radius}
              fill="none"
              stroke="#A1A1AA"
              strokeWidth="9"
              strokeDasharray={`${personalStroke} ${circumference}`}
              strokeDashoffset={-bizStroke}
              strokeLinecap="butt"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-mono text-[13px] font-bold text-[#09090B]">
              {formatPercent(summary.businessSharePct)}
            </span>
            <span className="text-[9px] text-[#A1A1AA]">Business</span>
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <div className="flex items-center gap-2 text-[11px] text-[#52525B]">
              <span className="h-2 w-2 rounded-full bg-[#09090B]" />
              <span>Business Ops</span>
            </div>
            <div className="mt-0.5 pl-4 font-mono text-[14px] font-semibold text-[#09090B] tabular-nums">
              {formatINR(summary.businessOps)}
            </div>
          </div>

          <div>
            <div className="flex items-center gap-2 text-[11px] text-[#52525B]">
              <span className="h-2 w-2 rounded-full bg-[#A1A1AA]" />
              <span>Personal Draws</span>
            </div>
            <div className="mt-0.5 pl-4 font-mono text-[14px] font-semibold text-[#09090B] tabular-nums">
              {formatINR(summary.personalDraws)}
            </div>
          </div>
        </div>
      </div>

      {/* Category progress bars */}
      <div className="mt-5 space-y-2.5 border-t border-[#E4E4E7] pt-4">
        {summary.categories.map((cat) => {
          const widthPct = Math.max((cat.amount / maxCategory) * 100, 3);
          return (
            <div key={cat.id}>
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#52525B]">{cat.label}</span>
                <span className="font-mono text-[#71717A] tabular-nums">
                  {formatINR(cat.amount)}
                </span>
              </div>
              <div className="mt-1 h-[3.5px] w-full overflow-hidden rounded-full bg-[#F4F4F5]">
                <div
                  className="h-full rounded-full bg-[#09090B] transition-all duration-300"
                  style={{
                    width: `${widthPct}%`,
                    opacity: cat.type === "personal" ? 0.4 : 0.7,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
