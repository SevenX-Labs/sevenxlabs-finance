"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { CreatePortalModal } from "@/components/portal/create-portal-modal";
import {
  adminUrl,
  CopyButton,
  ClaimTag,
  Placeholder,
  portalLink,
  PortalStateTag,
  primary,
  useAction,
  useLoad,
  type PortalSummary,
} from "@/components/portal/shared";
import { smallButton } from "@/components/settings/ui";
import { send } from "@/lib/portal-client";
import { getRelativeTime } from "@/lib/workspace-helpers";

export function PortalList({
  onManage,
  notify,
}: {
  onManage: (portalId: string) => void;
  notify: (message: string) => void;
}) {
  const { data, error, reload } = useLoad<{
    portals: PortalSummary[];
    collections: { id: string; name: string }[];
  }>("/api/portal/admin");
  const { busy, run } = useAction(notify);
  const [creating, setCreating] = useState(false);

  const toggle = async (p: PortalSummary) => {
    const ok = await run(
      () => send(adminUrl(p.id), "PATCH", { isActive: !p.isActive }),
      p.isActive ? "Portal paused" : "Portal resumed"
    );
    if (ok) reload();
  };

  return (
    <>
      <div className="mb-4 flex items-center justify-end gap-3">
        <button
          type="button"
          disabled={!data}
          onClick={() => setCreating(true)}
          className={primary}
        >
          <Plus className="h-4 w-4" /> Create Portal
        </button>
      </div>

      {!data ? (
        <Placeholder error={error}>Loading…</Placeholder>
      ) : data.portals.length === 0 ? (
        <Placeholder>
          No portals yet. Create one to give a client their own page.
        </Placeholder>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {data.portals.map((p) => (
            <li key={p.id} className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="min-w-0 text-[15px] font-semibold break-words text-zinc-950">
                  {p.name}
                </h3>
                {/* One "Active" is enough: the second only says when it is not */}
                {!p.hasPassword && <ClaimTag portal={p} />}
                <PortalStateTag portal={p} />
              </div>
              <p className="mt-0.5 font-mono text-[12px] break-all text-zinc-500">
                /portal/{p.slug}
              </p>
              <p className="mt-2 text-[13px] text-zinc-600">{statusLine(p)}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => onManage(p.id)} className={primary}>
                  Manage
                </button>
                <CopyButton text={() => portalLink(p)} label="Copy URL" />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => toggle(p)}
                  className={smallButton}
                >
                  {p.isActive ? "Pause" : "Resume"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {creating && data && (
        <CreatePortalModal
          collections={data.collections}
          onCreated={reload}
          onClose={() => setCreating(false)}
        />
      )}
    </>
  );
}

function statusLine(p: PortalSummary): string {
  const count = (n: number, word: string) =>
    n > 0 ? [`${n} ${word}${n === 1 ? "" : "s"}`] : [];
  return [
    ...count(p.pendingRequests, "pending request"),
    ...count(p.unreadMessages, "unread message"),
    ...count(p.pendingPayments, "payment").map((t) => `${t} to verify`),
    p.lastVisitAt ? `Last visit: ${getRelativeTime(p.lastVisitAt)}` : "Not visited yet",
  ].join(" · ");
}
