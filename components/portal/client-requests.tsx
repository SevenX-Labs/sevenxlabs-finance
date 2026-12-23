"use client";

import { useState } from "react";
import { Paperclip } from "lucide-react";
import {
  adminUrl,
  Item,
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
  REQUEST_TYPE_IDS,
  REQUEST_TYPES,
  requestType,
  type RequestType,
} from "@/lib/portal";
import { send } from "@/lib/portal-client";

interface TaskRequest {
  id: string;
  type: string;
  title: string;
  description: string;
  priority: string;
  status: string;
  declineReason: string;
  attachmentName: string | null;
  createdAt: string;
}

const STATUS: Record<string, { label: string; tone: "amber" | "blue" | "green" | "red" }> = {
  pending_review: { label: "Pending review", tone: "amber" },
  accepted: { label: "Accepted", tone: "blue" },
  in_progress: { label: "In progress", tone: "blue" },
  done: { label: "Done", tone: "green" },
  declined: { label: "Declined", tone: "red" },
};

export function ClientRequests({ portal, onChanged, notify }: TabProps) {
  const url = adminUrl(portal.id, "/tasks");
  const { data, error, reload } = useLoad<TaskRequest[]>(url);
  const { busy, run } = useAction(notify);
  const [declining, setDeclining] = useState<string | null>(null);

  const [type, setType] = useState<RequestType | "all">("all");

  const answer = async (requestId: string, body: object, message: string) => {
    await run(() => send(url, "PATCH", { requestId, ...body }), message);
    setDeclining(null);
    reload();
    onChanged();
  };

  if (!data) return <Placeholder error={error}>Loading…</Placeholder>;
  if (data.length === 0) return <Placeholder>No requests from this client yet.</Placeholder>;
  const shown = data.filter((r) => type === "all" || r.type === type);
  return (
    <div className="space-y-3">
      <div
        role="group"
        aria-label="Filter by type"
        className="flex gap-1.5 overflow-x-auto pb-1"
      >
        {(["all", ...REQUEST_TYPE_IDS] as const).map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={type === t}
            onClick={() => setType(t)}
            className={`min-h-10 shrink-0 rounded-full px-3.5 text-[13px] font-medium ${
              type === t
                ? "bg-zinc-950 text-white"
                : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
            }`}
          >
            {t === "all" ? "All" : `${REQUEST_TYPES[t].icon} ${REQUEST_TYPES[t].plural}`}
          </button>
        ))}
      </div>
      {shown.length === 0 && <Placeholder>No requests of this type.</Placeholder>}
      <ul className="space-y-3">
        {shown.map((r) => (
          <Item key={r.id}>
            <div className="flex items-start justify-between gap-3">
              <h3 className="min-w-0 font-semibold break-words text-zinc-950">
                {requestType(r.type).icon}{" "}
                <span className="uppercase">{requestType(r.type).label}:</span> {r.title}
              </h3>
              <Tag tone={STATUS[r.status]?.tone}>{STATUS[r.status]?.label ?? r.status}</Tag>
            </div>
            <p className="text-[12.5px] text-zinc-500">
              Submitted {formatMoment(r.createdAt)}
              {r.priority !== "normal" && ` · ${r.priority} priority`}
            </p>
            {r.description && (
              <p className="break-words whitespace-pre-wrap">{r.description}</p>
            )}
            {r.attachmentName && (
              <a
                href={adminUrl(portal.id, `/file?request=${r.id}`)}
                className="inline-flex max-w-full items-center gap-1.5 font-medium text-zinc-900 underline-offset-2 hover:underline"
              >
                <Paperclip className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{r.attachmentName}</span>
              </a>
            )}
            {r.status === "declined" && r.declineReason && (
              <p className="break-words text-rose-700">Reason: {r.declineReason}</p>
            )}
            {r.status === "pending_review" &&
              (declining === r.id ? (
                <ReasonForm
                  label="Reason (the client sees this)"
                  action="Decline request"
                  busy={busy}
                  onCancel={() => setDeclining(null)}
                  onSubmit={(declineReason) =>
                    answer(r.id, { status: "declined", declineReason }, "Request declined")
                  }
                />
              ) : (
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      answer(r.id, { status: "accepted" }, "Accepted and added to your board")
                    }
                    className={primary}
                  >
                    Accept
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeclining(r.id)}
                    className={smallButton}
                  >
                    Decline
                  </button>
                </div>
              ))}
          </Item>
        ))}
      </ul>
    </div>
  );
}
