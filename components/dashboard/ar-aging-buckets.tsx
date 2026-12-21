import type { AgingBucket } from "@/types/finance";
import { formatINR } from "@/lib/format";
import { Card, CardHeader } from "@/components/ui/card";

interface ArAgingBucketsProps {
  buckets: AgingBucket[];
}

const VARIANT_STYLES: Record<
  AgingBucket["variant"],
  { container: string; title: string; amount: string }
> = {
  current: {
    container: "border-[#E4E4E7] bg-[#FAFAFA]",
    title: "text-[#52525B]",
    amount: "text-[#09090B]",
  },
  watch: {
    container: "border-[#D4D4D8] bg-[#F4F4F5]",
    title: "text-[#52525B]",
    amount: "text-[#09090B]",
  },
  overdue: {
    container: "border-[#09090B]/20 bg-[#09090B]/[0.04]",
    title: "text-[#09090B]",
    amount: "text-[#09090B]",
  },
};

export function ArAgingBuckets({ buckets }: ArAgingBucketsProps) {
  return (
    <Card className="p-5">
      <CardHeader title="A/R Aging Buckets" subtitle="Outstanding by age" />

      <div className="mt-4 space-y-2.5">
        {buckets.map((bucket) => {
          const styles = VARIANT_STYLES[bucket.variant];
          return (
            <div
              key={bucket.id}
              className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 ${styles.container}`}
            >
              <div>
                <div
                  className={`font-mono text-[10.5px] font-semibold tracking-[0.06em] ${styles.title}`}
                >
                  {bucket.label}
                </div>
                <div className="mt-0.5 text-[10.5px] text-[#A1A1AA]">
                  {bucket.sublabel}
                </div>
              </div>
              <div
                className={`font-mono text-[14px] font-bold tabular-nums ${styles.amount}`}
              >
                {formatINR(bucket.amount)}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
