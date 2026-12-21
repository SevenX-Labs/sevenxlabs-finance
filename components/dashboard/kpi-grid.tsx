import type { KpiMetrics } from "@/types/finance";
import { formatINR, formatPercent } from "@/lib/format";
import { Card } from "@/components/ui/card";

interface KpiGridProps {
  metrics: KpiMetrics;
}

interface KpiItem {
  label: string;
  value: string;
  subtext: string;
}

export function KpiGrid({ metrics }: KpiGridProps) {
  const items: KpiItem[] = [
    {
      label: "TOTAL INVOICED",
      value: formatINR(metrics.totalInvoiced),
      subtext: `${metrics.invoiceCount} invoices · ${formatINR(metrics.monthlyAverage)}/mo avg`,
    },
    {
      label: "CASH RECEIVED",
      value: formatINR(metrics.cashReceived),
      subtext: `${formatPercent(metrics.collectionRate)} collection rate`,
    },
    {
      label: "OPERATING PROFIT",
      value: formatINR(metrics.operatingProfit),
      subtext: `${formatPercent(metrics.operatingMargin)} margin · Biz ops only`,
    },
    {
      label: "OUTSTANDING",
      value: formatINR(metrics.outstanding),
      subtext: `${metrics.unpaidCount} unpaid · ${formatINR(metrics.overdueAmount)} overdue`,
    },
    {
      label: "AVAILABLE CASH",
      value: formatINR(metrics.availableCash),
      subtext: "After biz & personal draws",
    },
  ];

  return (
    <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {items.map((item) => (
        <Card key={item.label} className="px-4 py-4">
          <span className="font-mono text-[10px] font-medium tracking-[0.1em] text-[#A1A1AA]">
            {item.label}
          </span>
          <div className="mt-2.5 font-mono text-[22px] font-bold tracking-[-0.02em] tabular-nums text-[#09090B]">
            {item.value}
          </div>
          <p className="mt-1.5 text-[11px] text-[#A1A1AA]">{item.subtext}</p>
        </Card>
      ))}
    </section>
  );
}
