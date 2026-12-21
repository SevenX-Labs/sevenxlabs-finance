import { formatINR } from "@/lib/format";
import { Card, CardHeader } from "@/components/ui/card";

interface CashRunwayGaugeProps {
  availableCash: number;
  monthlyBurnRate: number;
  outstandingReceivables: number;
}

export function CashRunwayGauge({
  availableCash,
  monthlyBurnRate,
  outstandingReceivables,
}: CashRunwayGaugeProps) {
  const safeCash = Math.max(availableCash, 0);
  const safeMonthlyBurn = Math.max(monthlyBurnRate, 1);
  const dailySpend = safeMonthlyBurn / 30;
  const daysLeft = Math.round(safeCash / dailySpend);
  const months = safeCash / safeMonthlyBurn;
  const proFormaCash = safeCash + Math.max(outstandingReceivables, 0);
  const proFormaMonths = proFormaCash / safeMonthlyBurn;

  const showInDays = months < 1;
  const bigValue = showInDays ? `${daysLeft}` : months.toFixed(1);
  const bigUnit = showInDays ? (daysLeft === 1 ? "day left" : "days left") : "months left";

  const maxMonths = 6;
  const clampedRatio = Math.min(months / maxMonths, 1);
  const radius = 66;
  const arcLength = Math.PI * radius;
  const fillLength = Math.max(clampedRatio * arcLength, months > 0 ? 22 : 0);

  const status =
    months >= 3
      ? {
          label: "Healthy",
          color: "#059669",
          pill: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
        }
      : months >= 1
        ? {
            label: "Caution",
            color: "#D97706",
            pill: "bg-amber-50 text-amber-700 border-amber-200/80",
          }
        : {
            label: "Low Cash",
            color: "#E11D48",
            pill: "bg-rose-50 text-rose-700 border-rose-200/80",
          };

  return (
    <Card hover className="flex flex-col justify-between p-6">
      <CardHeader
        title="Cash Runway"
        subtitle="Days your cash lasts with no new income"
        action={
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold ${status.pill}`}
          >
            {status.label}
          </span>
        }
      />

      <div className="my-4 flex flex-col items-center">
        <div className="relative h-[106px] w-[184px]">
          <svg
            viewBox="0 0 184 106"
            className="h-full w-full overflow-visible"
            aria-label="Cash runway semi-circular gauge"
          >
            <path
              d="M 26 92 A 66 66 0 0 1 158 92"
              fill="none"
              stroke="#F4F4F5"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <path
              d="M 26 92 A 66 66 0 0 1 158 92"
              fill="none"
              stroke={status.color}
              strokeWidth="12"
              strokeLinecap="round"
              strokeDasharray={`${fillLength} ${arcLength}`}
              className="transition-all duration-700 ease-out"
            />
          </svg>
          <div className="absolute right-0 bottom-2 left-0 flex flex-col items-center text-center">
            <span className="animate-number-in font-mono text-[32px] font-bold leading-none tracking-[-0.03em] text-zinc-950">
              {bigValue}
            </span>
            <span className="mt-1.5 text-[12px] font-medium text-zinc-500">
              {bigUnit}
            </span>
          </div>
        </div>

        {/* Clear live math explanation */}
        <p className="mt-2 rounded-lg bg-zinc-50 px-3 py-1.5 text-center font-mono text-[11.5px] text-zinc-600">
          {formatINR(safeCash)} ÷ {formatINR(dailySpend)}/day ={" "}
          <span className="font-bold text-zinc-950">{daysLeft} days</span>
        </p>
      </div>

      <div>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-zinc-200/70 bg-zinc-50/80 px-3.5 py-2.5">
            <div className="font-mono text-[10.5px] font-semibold tracking-[0.06em] text-zinc-500">
              RIGHT NOW
            </div>
            <div className="mt-1 font-mono text-[16px] font-bold tabular-nums text-zinc-950">
              {formatINR(availableCash)}
            </div>
            <div className="mt-0.5 text-[11px] font-medium text-zinc-500">
              ~{daysLeft} days left
            </div>
          </div>
          <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/60 px-3.5 py-2.5 text-right">
            <div className="font-mono text-[10.5px] font-semibold tracking-[0.06em] text-emerald-700">
              IF ALL PAID
            </div>
            <div className="mt-1 font-mono text-[16px] font-bold text-emerald-700 tabular-nums">
              {formatINR(proFormaCash)}
            </div>
            <div className="mt-0.5 text-[11px] font-medium text-emerald-700">
              ~{proFormaMonths.toFixed(1)} months left
            </div>
          </div>
        </div>
        <p className="mt-3 text-center font-mono text-[11.5px] text-zinc-500">
          Monthly burn rate:{" "}
          <span className="font-semibold text-zinc-800">
            {formatINR(monthlyBurnRate)}
          </span>{" "}
          ({formatINR(dailySpend)}/day)
        </p>
      </div>
    </Card>
  );
}
