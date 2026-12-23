"use client";

import { ArrowLeft } from "lucide-react";
import { ActivityList, ClientActivityLog } from "@/components/portal/client-activity-log";
import { ClientDeliverables } from "@/components/portal/client-deliverables";
import { ClientFiles } from "@/components/portal/client-files";
import { ClientMessages } from "@/components/portal/client-messages";
import { ClientMilestones } from "@/components/portal/client-milestones";
import { ClientPayments } from "@/components/portal/client-payments";
import { ClientRequests } from "@/components/portal/client-requests";
import { PortalSettings } from "@/components/portal/portal-settings";
import {
  adminUrl,
  CopyLinkButton,
  Placeholder,
  PortalStateTag,
  useLoad,
  type PortalSummary,
  type TabProps,
} from "@/components/portal/shared";
import { smallButton } from "@/components/settings/ui";
import { portalPath } from "@/lib/portal";
import { getRelativeTime } from "@/lib/workspace-helpers";

const VIEWS = [
  { id: "overview", label: "Overview" },
  { id: "requests", label: "Requests", count: "pendingRequests" },
  { id: "payments", label: "Payments", count: "pendingPayments" },
  { id: "messages", label: "Messages", count: "unreadMessages" },
  { id: "deliverables", label: "Deliverables" },
  { id: "files", label: "Files" },
  { id: "milestones", label: "Milestones" },
  { id: "activity", label: "Activity" },
  { id: "settings", label: "Settings" },
] as const;

export function PortalManager({
  portalId,
  view: requested,
  onView,
  onBack,
  notify,
}: {
  portalId: string;
  view: string | null;
  onView: (view: string) => void;
  onBack: () => void;
  notify: (message: string) => void;
}) {
  const { data: portal, error, reload } = useLoad<PortalSummary>(adminUrl(portalId));
  const view = VIEWS.find((v) => v.id === requested)?.id ?? "overview";

  const back = (
    <button type="button" onClick={onBack} className={smallButton}>
      <ArrowLeft className="h-3.5 w-3.5" /> All portals
    </button>
  );
  if (!portal) {
    return (
      <div className="space-y-4">
        {back}
        <Placeholder error={error}>Loading…</Placeholder>
      </div>
    );
  }

  const tab: TabProps = { portal, onChanged: reload, notify };
  return (
    <div>
      {back}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <h2 className="min-w-0 text-[20px] font-bold break-words text-zinc-950">{portal.name}</h2>
        <PortalStateTag portal={portal} />
      </div>
      <div className="my-4 flex gap-1 overflow-x-auto pb-1" role="tablist" aria-label="Portal">
        {VIEWS.map((v) => {
          const count = "count" in v ? portal[v.count] : 0;
          return (
            <button
              key={v.id}
              type="button"
              role="tab"
              aria-selected={view === v.id}
              onClick={() => onView(v.id)}
              className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium ${
                view === v.id ? "bg-zinc-950 text-white" : "text-zinc-600 hover:bg-zinc-100"
              }`}
            >
              {v.label}
              {count > 0 && (
                <span className="rounded-full bg-amber-100 px-1.5 text-[11px] font-bold text-amber-800">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div role="tabpanel">
        {view === "overview" && <Overview portal={portal} onView={onView} />}
        {view === "requests" && <ClientRequests {...tab} />}
        {view === "payments" && <ClientPayments {...tab} />}
        {view === "messages" && <ClientMessages {...tab} />}
        {view === "deliverables" && <ClientDeliverables {...tab} />}
        {view === "files" && <ClientFiles {...tab} />}
        {view === "milestones" && <ClientMilestones {...tab} />}
        {view === "activity" && <ClientActivityLog portal={portal} />}
        {view === "settings" && <PortalSettings {...tab} onDeleted={onBack} />}
      </div>
    </div>
  );
}

function Overview({
  portal,
  onView,
}: {
  portal: PortalSummary;
  onView: (view: string) => void;
}) {
  const stats = [
    { label: "Pending requests", value: portal.pendingRequests, view: "requests" },
    { label: "Unread messages", value: portal.unreadMessages, view: "messages" },
    { label: "Payments to verify", value: portal.pendingPayments, view: "payments" },
    {
      label: "Last visit",
      value: portal.lastVisitAt ? getRelativeTime(portal.lastVisitAt) : "Never",
      view: "activity",
    },
  ];
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-zinc-200 bg-white p-4">
        <span className="mr-auto font-mono text-[12.5px] break-all text-zinc-600">
          /portal/{portal.slug}
        </span>
        <CopyLinkButton portal={portal} />
        <a
          href={portalPath(portal.slug, portal.token)}
          target="_blank"
          rel="noopener noreferrer"
          className={smallButton}
        >
          Open portal
        </a>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <button
            key={s.label}
            type="button"
            onClick={() => onView(s.view)}
            className="rounded-2xl border border-zinc-200 bg-white p-4 text-left hover:border-zinc-300"
          >
            <span className="block text-[12px] text-zinc-500">{s.label}</span>
            <span className="mt-1 block text-[18px] font-bold text-zinc-950">{s.value}</span>
          </button>
        ))}
      </div>
      <section>
        <h3 className="mb-2 text-[13px] font-semibold text-zinc-500">Recent activity</h3>
        <ActivityList portalId={portal.id} limit={5} />
      </section>
    </div>
  );
}
