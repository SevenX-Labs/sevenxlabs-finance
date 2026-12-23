import type { ReactNode } from "react";
import {
  dueLabel,
  formatDay,
  formatMoney,
  formatMonth,
  type PortalData,
  type PortalTab,
} from "@/lib/portal";
import { MilestonesTimeline } from "./milestones-timeline";
import { TabLink } from "./portal-shell";
import { Empty, Section } from "./section";
import { StatusBadge } from "./status-badge";
import { isPrevious, listWork } from "./tasks-section";

const RECENT = 4;

/** Read only: everything here is acted on from its own page. */
export function DashboardSection({ data }: { data: PortalData }) {
  const { progress, payments, deliverables } = data;
  const percent = progress ? Math.round((progress.done / progress.total) * 100) : 0;
  const next = payments?.next;
  const work = data.requests || data.tasks ? listWork(data) : null;
  const active = work?.filter((w) => !isPrevious(w.status)).length ?? 0;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card label="Overall progress">
          {progress ? (
            <>
              <p className="text-[24px] font-semibold tabular-nums">{percent}%</p>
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
            <p className="mt-1">Work has not started yet.</p>
          )}
        </Card>
        {payments && (
          <Card label="Next payment">
            {next ? (
              <>
                <p className="text-[24px] font-semibold tabular-nums">
                  {formatMoney(next.amount, next.currency)}
                </p>
                <p className={`mt-1 ${next.daysLeft < 0 ? "text-red-600" : "text-[#666666]"}`}>
                  {formatDay(next.dueDate)} · {dueLabel(next.daysLeft)}
                </p>
              </>
            ) : (
              <p className="mt-1">No payment due right now.</p>
            )}
          </Card>
        )}
        {work && (
          <Card label={data.tasks ? "Active tasks" : "Active requests"}>
            <p className="text-[24px] font-semibold tabular-nums">{active}</p>
            <p className="mt-1 text-[#666666]">{work.length - active} previous</p>
          </Card>
        )}
      </div>

      {data.milestones && <MilestonesTimeline items={data.milestones} />}

      <div className="grid items-start gap-4 lg:grid-cols-2">
        {payments && (
          <Recent
            title="Recent payments"
            tab="payments"
            empty="No payments yet."
            rows={payments.items.map((p) => ({
              id: p.id,
              title: formatMonth(p.dueDate),
              note: formatMoney(p.amount, p.currency),
              status:
                p.status !== "paid" && p.submission?.status === "pending_verification"
                  ? "verifying"
                  : p.status,
            }))}
          />
        )}
        {work && (
          <Recent
            title={data.tasks ? "Recent tasks" : "Recent requests"}
            tab="tasks"
            empty="Nothing here yet."
            rows={work.map((w) => ({ ...w, note: formatDay(w.date) }))}
          />
        )}
        {deliverables && (
          <Recent
            title="Latest deliverables"
            tab="files"
            empty="Finished work will appear here."
            rows={deliverables.map((d) => ({
              id: d.id,
              title: d.title,
              note: formatDay(d.createdAt),
              status:
                d.status === "completed" && d.clientStatus !== "pending"
                  ? d.clientStatus
                  : d.status,
            }))}
          />
        )}
      </div>
    </>
  );
}

function Card({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Section>
      <p className="mb-1 text-[#666666]">{label}</p>
      {children}
    </Section>
  );
}

function Recent({
  title,
  tab,
  empty,
  rows,
}: {
  title: string;
  tab: PortalTab;
  empty: string;
  rows: { id: string; title: string; note: string; status: string }[];
}) {
  return (
    <Section
      title={title}
      action={
        <TabLink
          tab={tab}
          className="-my-3 inline-flex min-h-11 items-center text-[13px] font-medium text-blue-700 underline-offset-2 hover:underline"
        >
          View all<span className="sr-only"> {title.toLowerCase()}</span>
        </TabLink>
      }
    >
      {rows.length === 0 ? (
        <Empty>{empty}</Empty>
      ) : (
        <ul className="divide-y divide-gray-200">
          {rows.slice(0, RECENT).map((r) => (
            <li key={r.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{r.title}</p>
                <p className="text-[12px] text-[#666666]">{r.note}</p>
              </div>
              <StatusBadge status={r.status} />
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
