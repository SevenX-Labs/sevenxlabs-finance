import {
  ArrowRight,
  Flame,
  Gauge,
  Percent,
  Users,
} from "lucide-react";
import type { KpiMetrics, NavSectionId } from "@/types/finance";
import { formatINR, formatPercent } from "@/lib/format";
import { Card, CardHeader } from "@/components/ui/card";

interface FinancialInsightsProps {
  metrics: KpiMetrics;
  monthlyBurnRate: number;
  dailyBurnRate: number;
  clientCount: number;
  topClientName: string;
  topClientSharePct: number;
  onNavigate?: (section: NavSectionId) => void;
}

interface MetricGuideItem {
  icon: typeof Percent;
  label: string;
  value: string;
  meaning: string;
  detail: string;
  tone: "positive" | "negative" | "warning" | "neutral";
  target?: NavSectionId;
  progressPct?: number;
}

const TONE_STYLES: Record<
  MetricGuideItem["tone"],
  { icon: string; bg: string; bar: string; border: string }
> = {
  positive: {
    icon: "text-emerald-600",
    bg: "bg-emerald-50",
    bar: "bg-emerald-500",
    border: "hover:border-emerald-200",
  },
  negative: {
    icon: "text-rose-600",
    bg: "bg-rose-50",
    bar: "bg-rose-500",
    border: "hover:border-rose-200",
  },
  warning: {
    icon: "text-amber-600",
    bg: "bg-amber-50",
    bar: "bg-amber-500",
    border: "hover:border-amber-200",
  },
  neutral: {
    icon: "text-blue-600",
    bg: "bg-blue-50",
    bar: "bg-blue-500",
    border: "hover:border-blue-200",
  },
};

export function FinancialInsights({
  metrics,
  monthlyBurnRate,
  dailyBurnRate,
  clientCount,
  topClientName,
  topClientSharePct,
  onNavigate,
}: FinancialInsightsProps) {
  const safeCash = Math.max(metrics.availableCash, 0);
  const safeDailyBurn = Math.max(dailyBurnRate, 1);
  const safeMonthlyBurn = Math.max(monthlyBurnRate, 1);
  const daysLeft = Math.round(safeCash / safeDailyBurn);
  const runwayMonths = safeCash / safeMonthlyBurn;

  const burnToIncomePct =
    metrics.monthlyAverage > 0
      ? (monthlyBurnRate / metrics.monthlyAverage) * 100
      : 0;

  const items: MetricGuideItem[] = [
    {
      icon: Percent,
      label: "Net Profit Margin",
      value: formatPercent(metrics.operatingMargin),
      meaning: "Profit kept from every ₹100 earned after expenses.",
      detail: `${formatINR(metrics.operatingProfit)} net profit`,
      tone: metrics.operatingMargin >= 25 ? "positive" : "warning",
      target: "reports",
      progressPct: Math.min(Math.max(metrics.operatingMargin, 0), 100),
    },
    {
      icon: Gauge,
      label: "Cash Runway",
      value:
        runwayMonths < 1
          ? `${daysLeft} days`
          : `${runwayMonths.toFixed(1)} mo`,
      meaning: "How long cash lasts with zero new income.",
      detail: `${formatINR(safeCash)} ÷ ${formatINR(dailyBurnRate)}/day`,
      tone:
        runwayMonths >= 3
          ? "positive"
          : runwayMonths >= 1
            ? "warning"
            : "negative",
      progressPct: Math.min((runwayMonths / 6) * 100, 100),
    },
    {
      icon: Flame,
      label: "Monthly Burn Rate",
      value: `${formatINR(monthlyBurnRate)}/mo`,
      meaning: "Avg business spend per month (excl. one-time assets).",
      detail: `${formatINR(dailyBurnRate)}/day · ${formatPercent(burnToIncomePct)} of avg income`,
      tone:
        burnToIncomePct <= 50
          ? "positive"
          : burnToIncomePct <= 80
            ? "warning"
            : "negative",
      target: "expenses",
      progressPct: Math.min(Math.max(burnToIncomePct, 0), 100),
    },
    {
      icon: Users,
      label: "Active Clients",
      value: `${clientCount} clients`,
      meaning: "Who generates your income and drives growth.",
      detail: topClientName
        ? `Top: ${topClientName} (${formatPercent(topClientSharePct)})`
        : "No clients yet",
      tone: "neutral",
      target: "clients",
      progressPct: Math.min(Math.max(topClientSharePct, 0), 100),
    },
  ];

  return (
    <Card className="p-6">
      <CardHeader
        title="Key Metrics Explained"
        subtitle="Simple summary of profit margin, runway, monthly burn rate, and clients"
      />
      <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {items.map((item, i) => {
          const Icon = item.icon;
          const style = TONE_STYLES[item.tone];
          return (
            <button
              key={item.label}
              type="button"
              onClick={
                item.target && onNavigate
                  ? () => onNavigate(item.target!)
                  : undefined
              }
              className={`animate-fade-in group flex flex-col justify-between rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4 text-left transition-all duration-200 hover:bg-white hover:shadow-sm ${style.border}`}
              style={{ animationDelay: `${i * 70}ms` }}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${style.bg}`}
                    >
                      <Icon
                        className={`h-4.5 w-4.5 ${style.icon}`}
                        strokeWidth={1.9}
                      />
                    </div>
                    <div>
                      <div className="text-[13px] font-semibold text-zinc-900">
                        {item.label}
                      </div>
                      <div className="font-mono text-[19px] font-bold tracking-[-0.02em] text-zinc-950 tabular-nums">
                        {item.value}
                      </div>
                    </div>
                  </div>
                  {item.target && onNavigate ? (
                    <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-zinc-300 transition-all group-hover:translate-x-0.5 group-hover:text-zinc-700" />
                  ) : null}
                </div>

                <p className="mt-3 text-[12.5px] leading-relaxed text-zinc-600">
                  {item.meaning}
                </p>
              </div>

              <div className="mt-3.5">
                <div className="mb-1.5 text-[11.5px] font-medium text-zinc-500">
                  {item.detail}
                </div>
                {item.progressPct !== undefined ? (
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200/80">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${style.bar}`}
                      style={{
                        width: `${item.progressPct > 0 ? Math.max(item.progressPct, 5) : 0}%`,
                      }}
                    />
                  </div>
                ) : null}
              </div>
            </button>
          );
        })}
      </div>
    </Card>
  );
}
