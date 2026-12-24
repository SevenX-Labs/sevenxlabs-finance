"use client";

import { useState } from "react";
import { Paperclip } from "lucide-react";
import {
  adminUrl,
  Item,
  Pills,
  Placeholder,
  primary,
  ReasonForm,
  Tag,
  useAction,
  useLoad,
  type TabProps,
} from "@/components/portal/shared";
import { smallButton } from "@/components/settings/ui";
import {
  formatMoment,
  isVoice,
  REQUEST_FLOW,
  REQUEST_STATUS_IDS,
  REQUEST_STATUSES,
  REQUEST_TYPE_IDS,
  REQUEST_TYPES,
  requestType,
  type RequestStatus,
  type RequestType,
} from "@/lib/portal";
import { send } from "@/lib/portal-client";

interface TaskRequest {
  id: string;
  type: string;
  title: string;
  description: string;
  items: string[];
  priority: string;
  status: RequestStatus;
  declineReason: string;
  attachmentNames: string[];
  createdAt: string;
}

const TONE: Record<RequestStatus, "amber" | "blue" | "orange" | "green" | "red"> = {
  pending_review: "amber",
  accepted: "blue",
  in_progress: "orange",
  done: "green",
  declined: "red",
};
/** The button that moves a request to each status, and what to say afterwards. */
const MOVE: Record<RequestStatus, { label: string; done: string }> = {
  accepted: { label: "Accept", done: "Accepted and on your board" },
  in_progress: { label: "In Progress", done: "Marked in progress" },
  done: { label: "Done", done: "Marked done" },
  declined: { label: "Decline", done: "Request declined" },
  pending_review: { label: "Re-open", done: "Re-opened" },
};
const TYPES = [
  { id: "all", label: "All types" },
  ...REQUEST_TYPE_IDS.map((id) => ({
    id,
    label: `${REQUEST_TYPES[id].icon} ${REQUEST_TYPES[id].plural}`,
  })),
] as const;
const STATUSES = [
  { id: "all", label: "Any status" },
  ...REQUEST_STATUS_IDS.map((id) => ({ id, label: REQUEST_STATUSES[id] })),
] as const;

export function ClientRequests({ portal, onChanged, notify }: TabProps) {
  const url = adminUrl(portal.id, "/tasks");
  const { data, error, reload } = useLoad<TaskRequest[]>(url);
  const { busy, run } = useAction(notify);
  const [declining, setDeclining] = useState<string | null>(null);
  const [type, setType] = useState<RequestType | "all">("all");
  const [status, setStatus] = useState<RequestStatus | "all">("all");

  const move = async (requestId: string, to: RequestStatus, declineReason?: string) => {
    await run(
      () => send(url, "PATCH", { requestId, status: to, declineReason }),
      MOVE[to].done
    );
    setDeclining(null);
    reload();
    onChanged();
  };

  if (!data) return <Placeholder error={error}>Loading…</Placeholder>;
  if (data.length === 0) return <Placeholder>No requests from this client yet.</Placeholder>;
  const shown = data.filter(
    (r) => (type === "all" || r.type === type) && (status === "all" || r.status === status)
  );
  return (
    <div className="space-y-3">
      <Pills label="Filter by type" options={TYPES} value={type} onChange={setType} />
      <Pills label="Filter by status" options={STATUSES} value={status} onChange={setStatus} />
      {shown.length === 0 && <Placeholder>No requests match these filters.</Placeholder>}
      <ul className="space-y-3">
        {shown.map((r) => (
          <Item key={r.id}>
            <div className="flex items-start justify-between gap-3">
              <h3 className="min-w-0 font-semibold break-words text-zinc-950">
                {requestType(r.type).icon}{" "}
                <span className="uppercase">{requestType(r.type).label}:</span> {r.title}
              </h3>
              <span className="flex shrink-0 flex-wrap justify-end gap-1.5">
                {r.priority === "high" && <Tag tone="red">🔥 Urgent</Tag>}
                <Tag tone={TONE[r.status]}>
                  {r.status === "done" && "✅ "}
                  {REQUEST_STATUSES[r.status]}
                </Tag>
              </span>
            </div>
            <p className="text-[12.5px] text-zinc-500">
              Client: {portal.name} · Submitted {formatMoment(r.createdAt)}
              {r.items.length > 0 &&
                ` · ${r.items.length} item${r.items.length === 1 ? "" : "s"}`}
              {r.priority === "low" && " · low priority"}
            </p>
            {r.items.length > 0 && (
              <ul className="list-disc space-y-1 pl-5">
                {r.items.map((item, i) => (
                  <li key={i} className="break-words">
                    {item}
                  </li>
                ))}
              </ul>
            )}
            {r.description && (
              <p className="break-words whitespace-pre-wrap">{r.description}</p>
            )}
            {r.attachmentNames.length > 0 && (
              <ul className="space-y-1.5">
                {r.attachmentNames.map((name, n) => (
                  <li key={n}>
                    <a
                      href={adminUrl(portal.id, `/file?request=${r.id}&n=${n}`)}
                      className="inline-flex max-w-full items-center gap-1.5 font-medium text-zinc-900 underline-offset-2 hover:underline"
                    >
                      <Paperclip className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{name}</span>
                    </a>
                    {isVoice(name) && (
                      <audio
                        controls
                        preload="none"
                        src={adminUrl(portal.id, `/file?request=${r.id}&n=${n}`)}
                        aria-label={`Play ${name}`}
                        className="mt-1.5 h-10 w-full max-w-sm"
                      />
                    )}
                  </li>
                ))}
              </ul>
            )}
            {r.status === "declined" && r.declineReason && (
              <p className="break-words text-rose-700">Reason: {r.declineReason}</p>
            )}
            {declining === r.id ? (
              <ReasonForm
                label="Reason (the client sees this)"
                action="Decline request"
                required
                busy={busy}
                onCancel={() => setDeclining(null)}
                onSubmit={(reason) => move(r.id, "declined", reason)}
              />
            ) : (
              <div className="flex flex-wrap gap-2 empty:hidden">
                {REQUEST_FLOW[r.status].map((to) => (
                  <button
                    key={to}
                    type="button"
                    disabled={busy}
                    onClick={() => (to === "declined" ? setDeclining(r.id) : move(r.id, to))}
                    className={
                      to === "declined" || to === "pending_review" ? smallButton : primary
                    }
                  >
                    {MOVE[to].label}
                  </button>
                ))}
              </div>
            )}
          </Item>
        ))}
      </ul>
    </div>
  );
}
