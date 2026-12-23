"use client";

import { Download, ExternalLink } from "lucide-react";
import { useState } from "react";
import { formatBytes, formatDay, LIMITS, type PortalData } from "@/lib/portal";
import { send } from "@/lib/portal-client";
import { INPUT, PRIMARY, SECONDARY } from "../../styles";
import { usePortalAction, usePortalBase } from "./portal-provider";
import { Empty, ErrorText, Section } from "./section";
import { StatusBadge } from "./status-badge";

type Item = NonNullable<PortalData["deliverables"]>[number];

export function DeliverablesSection({
  items,
  allowFeedback,
}: {
  items: Item[];
  allowFeedback: boolean;
}) {
  return (
    <Section>
      {items.length === 0 ? (
        <Empty>Finished work will appear here.</Empty>
      ) : (
        <ul className="divide-y divide-gray-200">
          {items.map((item) => (
            <Deliverable key={item.id} item={item} allowFeedback={allowFeedback} />
          ))}
        </ul>
      )}
    </Section>
  );
}

function Deliverable({ item, allowFeedback }: { item: Item; allowFeedback: boolean }) {
  const base = usePortalBase();
  const { busy, error, run } = usePortalAction();
  const [asking, setAsking] = useState(false);
  const [comment, setComment] = useState("");
  const completed = item.status === "completed";
  const waiting = completed && item.clientStatus === "pending";

  const give = async (feedbackType: "approved" | "changes_requested") => {
    const ok = await run(() =>
      send(`${base}/feedback`, "POST", { deliverableId: item.id, feedbackType, comment })
    );
    if (ok) {
      setAsking(false);
      setComment("");
    }
  };

  return (
    <li className="space-y-3 py-4 first:pt-0 last:pb-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium break-words">{item.title}</p>
          <p className="text-[12px] text-[#666666]">
            {formatDay(item.createdAt)}
            {item.fileSize !== null && ` · ${formatBytes(item.fileSize)}`}
          </p>
        </div>
        <StatusBadge status={!completed ? item.status : waiting ? "awaiting_review" : item.clientStatus} />
      </div>
      {item.note && <p className="break-words whitespace-pre-wrap text-[#666666]">{item.note}</p>}
      {(item.fileName || item.linkUrl || (waiting && allowFeedback)) && (
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          {item.fileName && (
            <a href={`${base}/file?deliverable=${item.id}`} className={SECONDARY}>
              <Download className="h-4 w-4 shrink-0" />
              Download
              <span className="max-w-44 truncate font-normal text-[#666666]">{item.fileName}</span>
            </a>
          )}
          {item.linkUrl && (
            <a
              href={item.linkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={SECONDARY}
            >
              <ExternalLink aria-hidden className="h-4 w-4 shrink-0" /> Open link
            </a>
          )}
          {waiting && allowFeedback && !asking && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => give("approved")}
                className={PRIMARY}
              >
                Approve
              </button>
              <button type="button" onClick={() => setAsking(true)} className={SECONDARY}>
                Request Changes
              </button>
            </>
          )}
        </div>
      )}
      {waiting && asking && (
        <div className="space-y-2">
          <textarea
            autoFocus
            rows={3}
            value={comment}
            maxLength={LIMITS.reason}
            onChange={(e) => setComment(e.target.value)}
            aria-label="What should change?"
            placeholder="What should change?"
            className={INPUT}
          />
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy || !comment.trim()}
              onClick={() => give("changes_requested")}
              className={PRIMARY}
            >
              Send
            </button>
            <button type="button" onClick={() => setAsking(false)} className={SECONDARY}>
              Cancel
            </button>
          </div>
        </div>
      )}
      <ErrorText>{error}</ErrorText>
    </li>
  );
}
