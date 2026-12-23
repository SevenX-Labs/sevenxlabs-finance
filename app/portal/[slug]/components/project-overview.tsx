import { dueLabel, formatDay, formatMoney, type PortalData } from "@/lib/portal";
import { Section } from "./section";

export function ProjectOverview({ data }: { data: PortalData }) {
  const { progress, payments } = data;
  const percent = progress ? Math.round((progress.done / progress.total) * 100) : 0;
  const next = payments?.next;

  return (
    <Section title="Project overview">
      <div className={`grid gap-5 ${payments ? "sm:grid-cols-2" : ""}`}>
        <div>
          <div className="flex items-baseline justify-between">
            <span className="text-[#666666]">Overall progress</span>
            {progress && <span className="text-[20px] font-semibold">{percent}%</span>}
          </div>
          {progress ? (
            <>
              <div
                role="progressbar"
                aria-label="Overall progress"
                aria-valuenow={percent}
                aria-valuemin={0}
                aria-valuemax={100}
                className="mt-2 h-2 overflow-hidden rounded-full bg-gray-100"
              >
                <div className="h-full rounded-full bg-[#2563EB]" style={{ width: `${percent}%` }} />
              </div>
              <p className="mt-2 text-[12px] text-[#666666]">
                {progress.done} of {progress.total} tasks completed
              </p>
            </>
          ) : (
            <p className="mt-2">Work has not started yet.</p>
          )}
        </div>
        {payments && (
          <div className="border-t border-gray-200 pt-5 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-5">
            <span className="text-[#666666]">Next payment</span>
            {next ? (
              <>
                <p className="mt-1 text-[20px] font-semibold">
                  {formatMoney(next.amount, next.currency)}{" "}
                  <span
                    className={`text-[14px] font-medium ${
                      next.daysLeft < 0 ? "text-red-600" : "text-[#666666]"
                    }`}
                  >
                    {dueLabel(next.daysLeft)}
                  </span>
                </p>
                <p className="mt-1 text-[12px] text-[#666666]">{formatDay(next.dueDate)}</p>
              </>
            ) : (
              <p className="mt-1">No payment due right now.</p>
            )}
          </div>
        )}
      </div>
    </Section>
  );
}
