"use client";

import { Plus } from "lucide-react";
import dynamic from "next/dynamic";
import { useState } from "react";
import { formatDay, requestType, type PortalData } from "@/lib/portal";
import { PRIMARY, SECONDARY } from "../../styles";
import { Empty, Section } from "./section";
import { StatusBadge } from "./status-badge";

/** Loaded when it is opened: voice and file handling are a fair bit of code. */
const TaskRequestForm = dynamic(
  () => import("./task-request-form").then((m) => m.TaskRequestForm),
  { loading: () => <div className="h-96 animate-pulse rounded-lg bg-gray-100" /> }
);

interface Work {
  id: string;
  title: string;
  status: string;
  date: string;
  /** Only for what the client asked for themselves */
  request?: NonNullable<PortalData["requests"]>[number];
}

export const isPrevious = (status: string) => status === "done" || status === "declined";

/** The client's requests and, if shared, the team's tasks. Newest first. */
export function listWork({ requests, tasks }: PortalData): Work[] {
  return [
    ...(requests ?? []).map((r) => ({
      id: r.id,
      title: r.title,
      status: r.status,
      date: r.createdAt,
      request: r,
    })),
    ...(tasks ?? []),
  ].sort((a, b) => b.date.localeCompare(a.date));
}

export function TasksSection({ data }: { data: PortalData }) {
  const [adding, setAdding] = useState(false);
  const [view, setView] = useState<"active" | "previous">("active");
  const work = listWork(data);
  const lists = {
    active: work.filter((w) => !isPrevious(w.status)),
    previous: work.filter((w) => isPrevious(w.status)),
  };
  const items = lists[view];

  return (
    <div className="space-y-4 md:space-y-5">
      {data.requests &&
        (adding ? (
          <Section
            title="New request"
            action={
              <button type="button" onClick={() => setAdding(false)} className={SECONDARY}>
                Close
              </button>
            }
          >
            <TaskRequestForm uploadsEnabled={data.uploadsEnabled} />
          </Section>
        ) : (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className={`${PRIMARY} w-full sm:w-auto`}
          >
            <Plus aria-hidden className="h-4 w-4" /> New request
          </button>
        ))}

      <Section>
        <div role="group" aria-label="Which tasks" className="flex gap-1 rounded-xl bg-gray-100 p-1">
          {(["active", "previous"] as const).map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={`min-h-11 flex-1 rounded-lg font-medium ${
                view === v ? "bg-white shadow-sm" : "text-[#666666] hover:text-[#111111]"
              }`}
            >
              {v === "active" ? "Active" : "Previous"} ({lists[v].length})
            </button>
          ))}
        </div>
        {items.length === 0 ? (
          <div className="mt-4">
            <Empty>
              {view === "active" ? "Nothing in progress right now." : "Finished tasks will appear here."}
            </Empty>
          </div>
        ) : (
          <ul className="mt-2 divide-y divide-gray-200">
            {items.map(({ id, title, status, date, request }) => (
              <li key={id} className="py-4 last:pb-0">
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 font-medium break-words">
                    {request && (
                      <>
                        <span aria-hidden>{requestType(request.type).icon} </span>
                        <span className="sr-only">{requestType(request.type).label}: </span>
                      </>
                    )}
                    {title}
                  </p>
                  <StatusBadge status={status} />
                </div>
                {request && request.items.length > 0 && (
                  <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-[#666666]">
                    {request.items.map((item, i) => (
                      <li key={i} className="break-words">
                        {item}
                      </li>
                    ))}
                  </ul>
                )}
                {request?.description && (
                  <p className="mt-1 break-words whitespace-pre-wrap text-[#666666]">
                    {request.description}
                  </p>
                )}
                <p className="mt-1.5 text-[12px] text-[#666666]">
                  {request?.urgent && (
                    <span className="font-medium text-red-700">🔥 Urgent · </span>
                  )}
                  {request
                    ? `Requested by you · ${formatDay(date)}`
                    : `Updated ${formatDay(date)}`}
                </p>
                {status === "declined" && request?.declineReason && (
                  <p className="mt-1.5 text-[13px] break-words text-red-700">
                    Declined: {request.declineReason}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
