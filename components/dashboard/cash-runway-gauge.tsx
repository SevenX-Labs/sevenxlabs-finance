import { PRO_FORMA_CASH, RECURRING_BURN_MONTHLY } from "@/data/mock-finance";
import { formatINR } from "@/lib/format";
import { Card, CardHeader } from "@/components/ui/card";

interface CashRunwayGaugeProps {
  availableCash: number;
}

export function CashRunwayGauge({ availableCash }: CashRunwayGaugeProps) {
  const months = Math.max(availableCash / RECURRING_BURN_MONTHLY, 0);
  const maxMonths = 6;
  const clampedRatio = Math.min(months / maxMonths, 1);

  const radius = 58;
  const arcLength = Math.PI * radius;
  const fillLength = Math.max(clampedRatio * arcLength, months > 0 ? 18 : 0);

  return (
    <Card className="flex flex-col justify-between p-5">
      <CardHeader title="Cash Runway" subtitle="Months of operating burn" />

      <div className="my-4 flex flex-col items-center">
        <div className="relative h-[86px] w-[156px]">
          <svg
            viewBox="0 0 156 86"
            className="h-full w-full overflow-visible"
            aria-label="Cash runway semi-circular gauge"
          >
            {/* Background track */}
            <path
              d="M 20 76 A 58 58 0 0 1 136 76"
              fill="none"
              stroke="#F4F4F5"
              strokeWidth="10"
              strokeLinecap="round"
            />
            {/* Active arc */}
            <path
              d="M 20 76 A 58 58 0 0 1 136 76"
              fill="none"
              stroke="#09090B"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={`${fillLength} ${arcLength}`}
            />
          </svg>
          <div className="absolute right-0 bottom-1 left-0 flex flex-col items-center text-center">
            <span className="font-mono text-[22px] font-bold leading-none text-[#09090B]">
              {months.toFixed(1)}
            </span>
            <span className="mt-1 text-[10px] text-[#A1A1AA]">months</span>
          </div>
        </div>
      </div>

      <div>
        <div className="flex items-end justify-between border-t border-[#E4E4E7] pt-3">
          <div>
            <div className="font-mono text-[9.5px] tracking-[0.08em] text-[#A1A1AA]">
              CURRENT
            </div>
            <div className="mt-0.5 font-mono text-[13px] font-semibold tabular-nums text-[#09090B]">
              {formatINR(availableCash)}
            </div>
          </div>
          <div className="text-right">
            <div className="font-mono text-[9.5px] tracking-[0.08em] text-[#A1A1AA]">
              PRO-FORMA
            </div>
            <div className="mt-0.5 font-mono text-[13px] font-semibold text-[#09090B] tabular-nums">
              {formatINR(PRO_FORMA_CASH)}
            </div>
          </div>
        </div>
        <p className="mt-2.5 text-center font-mono text-[10px] text-[#A1A1AA]">
          {formatINR(RECURRING_BURN_MONTHLY)}/mo recurring burn
        </p>
      </div>
    </Card>
  );
}
