import {
  ArrowUpRight,
  Clock,
  IndianRupee,
  ReceiptText,
  TrendingUp,
  Wallet,
} from "lucide-react";
import type { KpiMetrics, NavSectionId } from "@/types/finance";
import { formatINR, formatPercent } from "@/lib/format";
import { Card } from "@/components/ui/card";

interface KpiGridProps {
  metrics: KpiMetrics;
  onNavigate?: (section: NavSectionId) => void;
}

interface KpiItem {
  label: string;
  value: string;
  subtext: string;
  indicator: "positive" | "negative" | "warning" | "neutral";
  icon: typeof ReceiptText;
  target?: NavSectionId;
  valueClass?: string;
}

const INDICATOR_STYLES: Record<
  KpiItem["indicator"],
  { dot: string; iconBg: string; iconColor: string; bar: string }
> = {
  positive: {
    dot: "bg-emerald-500",
    iconBg: "bg-emerald-50",
    iconColor: "text-emerald-600",
    bar: "bg-emerald-500",
  },
  negative: {
    dot: "bg-rose-500",
    iconBg: "bg-rose-50",
    iconColor: "text-rose-600",
    bar: "bg-rose-500",
  },
  warning: {
    dot: "bg-amber-500",
    iconBg: "bg-amber-50",
    iconColor: "text-amber-600",
    bar: "bg-amber-500",
  },
  neutral: {
    dot: "bg-zinc-400",
    iconBg: "bg-zinc-100",
    iconColor: "text-zinc-700",
    bar: "bg-zinc-900",
  },
};

export function KpiGrid({ metrics, onNavigate }: KpiGridProps) {
  const items: KpiItem[] = [
    {
      label: "TOTAL INCOME",
      value: formatINR(metrics.totalInvoiced),
      subtext: `${metrics.invoiceCount} invoices · ${formatINR(metrics.monthlyAverage)}/mo`,
      indicator: "neutral",
      icon: ReceiptText,
      target: "income",
    },
    {
      label: "INCOME RECEIVED",
      value: formatINR(metrics.cashReceived),
      subtext: `${formatPercent(metrics.collectionRate)} received so far`,
      indicator: "positive",
      icon: IndianRupee,
      target: "income",
    },
    {
      label: "NET PROFIT",
      value: formatINR(metrics.operatingProfit),
      subtext: `${formatPercent(metrics.operatingMargin)} net profit margin`,
      indicator: metrics.operatingProfit >= 0 ? "positive" : "negative",
      icon: TrendingUp,
      target: "reports",
    },
    {
      label: "RECEIVABLES",
      value: formatINR(metrics.outstanding),
      subtext: `${metrics.unpaidCount} pending · ${formatINR(metrics.overdueAmount)} overdue`,
      indicator: metrics.overdueAmount > 0 ? "warning" : "neutral",
      icon: Clock,
      target: "receivables",
    },
    {
      label: "CASH IN BANK",
      value: formatINR(metrics.availableCash),
      subtext: "After business & personal costs",
      indicator: metrics.availableCash >= 2000 ? "positive" : "negative",
      icon: Wallet,
      target: "expenses",
      valueClass:
        metrics.availableCash >= 2000
          ? "text-emerald-700"
          : metrics.availableCash <= 0
            ? "text-rose-600"
            : "text-zinc-950",
    },
  ];

  return (
    <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 xl:grid-cols-5">
      {items.map((item, i) => {
        const Icon = item.icon;
        const style = INDICATOR_STYLES[item.indicator];
        return (
          <Card
            key={item.label}
            hover
            onClick={
              item.target && onNavigate
                ? () => onNavigate(item.target!)
                : undefined
            }
            className={`animate-fade-in group relative flex h-full w-full flex-col justify-between overflow-hidden p-4 hover:-translate-y-0.5 sm:p-5 ${
              i === items.length - 1 ? "col-span-2 lg:col-span-1" : ""
            }`}
            style={{ animationDelay: `${i * 50}ms` }}
          >
            {/* Subtle top accent bar on hover */}
            <div
              className={`absolute inset-x-0 top-0 h-[3px] opacity-0 transition-opacity duration-200 group-hover:opacity-100 ${style.bar}`}
            />

            <div className="flex w-full items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className={`h-2 w-2 rounded-full ${style.dot}`} />
                <span className="font-mono text-[11px] font-semibold tracking-[0.06em] text-zinc-500">
                  {item.label}
                </span>
              </div>
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${style.iconBg}`}
              >
                <Icon
                  className={`h-4 w-4 ${style.iconColor}`}
                  strokeWidth={2}
                />
              </div>
            </div>

            <div className="mt-4 w-full">
              <div
                className={`animate-number-in font-mono text-[22px] font-bold leading-none tracking-[-0.03em] tabular-nums sm:text-[27px] xl:text-[26px] 2xl:text-[29px] ${
                  item.valueClass ?? "text-zinc-950"
                }`}
                style={{ animationDelay: `${i * 60}ms` }}
              >
                {item.value}
              </div>

              <div className="mt-2.5 flex items-center justify-between gap-2">
                <p className="truncate text-[12.5px] font-medium text-zinc-500">
                  {item.subtext}
                </p>
                {item.target && onNavigate ? (
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-zinc-400 opacity-0 transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" />
                ) : null}
              </div>
            </div>
          </Card>
        );
      })}
    </section>
  );
}
