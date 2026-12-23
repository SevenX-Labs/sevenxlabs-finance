"use client";

import { useState } from "react";
import { adminUrl, Placeholder, useLoad, type PortalSummary } from "@/components/portal/shared";
import { smallButton } from "@/components/settings/ui";
import { describeActivity, formatMoment } from "@/lib/portal";

interface ActivityPage {
  items: { id: string; action: string; details: unknown; createdAt: string }[];
  hasMore: boolean;
}

function ActivityRows({ items }: { items: ActivityPage["items"] }) {
  return (
    <ul className="divide-y divide-zinc-100 rounded-2xl border border-zinc-200 bg-white px-4">
      {items.map((a) => (
        <li key={a.id} className="flex flex-col gap-0.5 py-3 text-[13px] sm:flex-row sm:gap-4">
          <time dateTime={a.createdAt} className="w-36 shrink-0 text-zinc-500">
            {formatMoment(a.createdAt)}
          </time>
          <span className="min-w-0 break-words text-zinc-800">
            {describeActivity(a.action, a.details)}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function ActivityList({ portalId, limit }: { portalId: string; limit: number }) {
  const { data, error } = useLoad<ActivityPage>(adminUrl(portalId, "/activity"));
  if (!data) return <Placeholder error={error}>Loading…</Placeholder>;
  if (data.items.length === 0) return <Placeholder>Nothing yet.</Placeholder>;
  return <ActivityRows items={data.items.slice(0, limit)} />;
}

export function ClientActivityLog({ portal }: { portal: PortalSummary }) {
  const [page, setPage] = useState(1);
  const { data, error } = useLoad<ActivityPage>(
    adminUrl(portal.id, `/activity?page=${page}`)
  );
  if (!data) return <Placeholder error={error}>Loading…</Placeholder>;
  if (data.items.length === 0) return <Placeholder>Nothing yet.</Placeholder>;
  return (
    <div className="space-y-3">
      <ActivityRows items={data.items} />
      {(page > 1 || data.hasMore) && (
        <div className="flex items-center justify-between">
          <button
            type="button"
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
            className={smallButton}
          >
            Newer
          </button>
          <span className="text-[12px] text-zinc-500">Page {page}</span>
          <button
            type="button"
            disabled={!data.hasMore}
            onClick={() => setPage(page + 1)}
            className={smallButton}
          >
            Older
          </button>
        </div>
      )}
    </div>
  );
}
