import {
  ArrowRight,
  Flame,
  Gauge,
  Percent,
  Users,
} from "lucide-react";
import type { KpiMetrics, NavSectionId } from "@/types/finance";
import { currencySymbol, formatINR, formatPercent } from "@/lib/format";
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
      meaning: `Profit kept from every ${currencySymbol()}100 earned after expenses.`,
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
    <Card className="p-4 sm:p-6">
      <CardHeader
        title="Key Metrics Explained"
        subtitle="Simple summary of profit margin, runway, monthly burn rate, and clients"
      />
      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:mt-5 sm:gap-3.5 xl:grid-cols-4">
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
              className={`animate-fade-in group flex flex-col justify-between rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3 text-left transition-all duration-200 hover:bg-white hover:shadow-sm sm:p-4 ${style.border}`}
              style={{ animationDelay: `${i * 70}ms` }}
            >
              <div>
                <div className="flex items-start justify-between gap-1.5">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-transform duration-200 group-hover:scale-105 sm:h-9 sm:w-9 sm:rounded-xl ${style.bg}`}
                    >
                      <Icon
                        className={`h-4 w-4 sm:h-4.5 sm:w-4.5 ${style.icon}`}
                        strokeWidth={1.9}
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-[11.5px] font-semibold text-zinc-900 sm:text-[13px]">
                        {item.label}
                      </div>
                      <div className="font-mono text-[15px] font-bold tracking-[-0.02em] text-zinc-950 tabular-nums sm:text-[19px]">
                        {item.value}
                      </div>
                    </div>
                  </div>
                  {item.target && onNavigate ? (
                    <ArrowRight className="mt-0.5 hidden h-4 w-4 shrink-0 text-zinc-300 transition-all group-hover:translate-x-0.5 group-hover:text-zinc-700 sm:block" />
                  ) : null}
                </div>

                <p className="mt-2 text-[11px] leading-snug text-zinc-600 sm:mt-3 sm:text-[12.5px] sm:leading-relaxed">
                  {item.meaning}
                </p>
              </div>

              <div className="mt-2.5 sm:mt-3.5">
                <div className="mb-1.5 truncate text-[10.5px] font-medium text-zinc-500 sm:text-[11.5px]">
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
