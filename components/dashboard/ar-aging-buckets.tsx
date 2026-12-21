import { ChevronRight } from "lucide-react";
import type { AgingBucket, NavSectionId } from "@/types/finance";
import { formatINR } from "@/lib/format";
import { Card, CardHeader } from "@/components/ui/card";

interface ArAgingBucketsProps {
  buckets: AgingBucket[];
  onNavigate?: (section: NavSectionId) => void;
}

const VARIANT_STYLES: Record<
  AgingBucket["variant"],
  { container: string; dot: string; label: string; bar: string }
> = {
  current: {
    container:
      "border-emerald-200/70 bg-emerald-50/50 hover:border-emerald-300 hover:bg-emerald-50",
    dot: "bg-emerald-500",
    label: "text-emerald-800",
    bar: "bg-emerald-500",
  },
  watch: {
    container:
      "border-amber-200/80 bg-amber-50/60 hover:border-amber-300 hover:bg-amber-50",
    dot: "bg-amber-500",
    label: "text-amber-800",
    bar: "bg-amber-500",
  },
  overdue: {
    container:
      "border-rose-200/80 bg-rose-50/60 hover:border-rose-300 hover:bg-rose-50",
    dot: "bg-rose-500",
    label: "text-rose-800",
    bar: "bg-rose-500",
  },
};

export function ArAgingBuckets({ buckets, onNavigate }: ArAgingBucketsProps) {
  const totalOutstanding = buckets.reduce((sum, b) => sum + b.amount, 0);

  return (
    <Card hover className="flex flex-col justify-between p-6">
      <div>
        <CardHeader
          title="Receivables Aging"
          subtitle={`How long client payments are pending · ${formatINR(totalOutstanding)}`}
          action={
            onNavigate ? (
              <button
                type="button"
                onClick={() => onNavigate("receivables")}
                className="inline-flex items-center gap-0.5 text-[12.5px] font-semibold text-zinc-700 transition-colors hover:text-zinc-950"
              >
                View All
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            ) : null
          }
        />

        <div className="mt-5 space-y-3">
          {buckets.map((bucket) => {
            const styles = VARIANT_STYLES[bucket.variant];
            const sharePct =
              totalOutstanding > 0
                ? (bucket.amount / totalOutstanding) * 100
                : 0;
            return (
              <button
                key={bucket.id}
                type="button"
                onClick={() => onNavigate?.("receivables")}
                className={`group flex w-full flex-col gap-2.5 rounded-xl border px-4 py-3.5 text-left transition-all duration-150 ${styles.container}`}
              >
                <div className="flex w-full items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className={`h-2.5 w-2.5 rounded-full ${styles.dot}`} />
                    <div>
                      <div
                        className={`font-mono text-[12px] font-bold tracking-[0.04em] ${styles.label}`}
                      >
                        {bucket.label}
                      </div>
                      <div className="mt-0.5 text-[12px] font-medium text-zinc-600">
                        {bucket.sublabel}
                      </div>
                    </div>
                  </div>
                  <div className="font-mono text-[18px] font-bold tabular-nums text-zinc-950">
                    {formatINR(bucket.amount)}
                  </div>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/80">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${styles.bar}`}
                    style={{
                      width: `${bucket.amount > 0 ? Math.max(sharePct, 6) : 0}%`,
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </Card>
  );
}
