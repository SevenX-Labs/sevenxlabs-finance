"use client";

import { ArrowLeft } from "lucide-react";
import { RegenerateCode } from "@/components/portal/access-code";
import { ClientDeliverables } from "@/components/portal/client-deliverables";
import { ClientFiles } from "@/components/portal/client-files";
import { ClientMessages } from "@/components/portal/client-messages";
import { ClientPayments } from "@/components/portal/client-payments";
import { ClientRequests } from "@/components/portal/client-requests";
import { PortalSettings } from "@/components/portal/portal-settings";
import {
  adminUrl,
  CopyButton,
  Pills,
  Placeholder,
  portalLink,
  PortalStateTag,
  useLoad,
  type PortalSummary,
  type TabProps,
} from "@/components/portal/shared";
import { smallButton } from "@/components/settings/ui";
import { describeActivity, formatMoment, formatMoney } from "@/lib/portal";
import { getRelativeTime } from "@/lib/workspace-helpers";

const VIEWS = [
  { id: "overview", label: "Overview", count: "pendingPayments" },
  { id: "requests", label: "Requests", count: "pendingRequests" },
  { id: "messages", label: "Messages", count: "unreadMessages" },
  { id: "deliverables", label: "Deliverables" },
  { id: "settings", label: "Settings" },
] as const;

const SHARING = [
  { id: "deliverables", label: "For review" },
  { id: "files", label: "Files" },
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
  // "files" is the second half of Deliverables
  const view =
    requested === "files"
      ? "deliverables"
      : (VIEWS.find((v) => v.id === requested)?.id ?? "overview");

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
        {view === "overview" && <Overview {...tab} onView={onView} />}
        {view === "requests" && <ClientRequests {...tab} />}
        {view === "messages" && <ClientMessages {...tab} />}
        {view === "deliverables" && (
          <div className="space-y-4">
            <Pills
              label="What to share"
              options={SHARING}
              value={requested === "files" ? "files" : "deliverables"}
              onChange={onView}
            />
            {requested === "files" ? <ClientFiles {...tab} /> : <ClientDeliverables {...tab} />}
          </div>
        )}
        {view === "settings" && <PortalSettings {...tab} onDeleted={onBack} />}
      </div>
    </div>
  );
}

function Overview({
  portal,
  onChanged,
  notify,
  onView,
}: TabProps & { onView: (view: string) => void }) {
  const { stats } = portal;
  const cards = stats && [
    { label: "Total requests", value: stats.totalRequests, view: "requests" },
    { label: "Pending requests", value: portal.pendingRequests, view: "requests" },
    { label: "Total paid", value: formatMoney(stats.paid, stats.currency) },
    { label: "Pending payments", value: formatMoney(stats.outstanding, stats.currency) },
  ];
  return (
    <div className="space-y-5">
      <div className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 text-[13px] text-zinc-600">
        <p className="font-mono text-[12.5px] break-all text-zinc-800">{portalLink(portal)}</p>
        <p>
          Collection: <span className="text-zinc-900">{portal.collectionName}</span> · Access code:{" "}
          <span className="text-zinc-900">{portal.hasAccessCode ? "set" : "not created yet"}</span>{" "}
          · Password:{" "}
          <span className="text-zinc-900">{portal.hasPassword ? "set" : "not set"}</span>{" "}
          · Last visit:{" "}
          <span className="text-zinc-900">
            {portal.lastVisitAt ? getRelativeTime(portal.lastVisitAt) : "never"}
          </span>
        </p>
        <div className="flex flex-wrap gap-2">
          <CopyButton text={() => portalLink(portal)} label="Copy URL" />
          <a
            href={adminUrl(portal.id, "/open")}
            target="_blank"
            rel="noopener noreferrer"
            className={smallButton}
          >
            Open portal
          </a>
          <RegenerateCode portal={portal} onChanged={onChanged} notify={notify} />
        </div>
      </div>
      {cards && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {cards.map((c) => {
            const body = (
              <>
                <span className="block text-[12px] text-zinc-500">{c.label}</span>
                <span className="mt-1 block text-[18px] font-bold break-words text-zinc-950">
                  {c.value}
                </span>
              </>
            );
            const { view } = c;
            return view ? (
              <button
                key={c.label}
                type="button"
                onClick={() => onView(view)}
                className="rounded-2xl border border-zinc-200 bg-white p-4 text-left hover:border-zinc-300"
              >
                {body}
              </button>
            ) : (
              <div key={c.label} className="rounded-2xl border border-zinc-200 bg-white p-4">
                {body}
              </div>
            );
          })}
        </div>
      )}
      <ClientPayments portal={portal} notify={notify} onChanged={onChanged} />
      <section>
        <h3 className="mb-2 text-[13px] font-semibold text-zinc-500">Recent activity</h3>
        <RecentActivity portalId={portal.id} />
      </section>
    </div>
  );
}

function RecentActivity({ portalId }: { portalId: string }) {
  const { data, error } = useLoad<{
    items: { id: string; action: string; details: unknown; createdAt: string }[];
  }>(adminUrl(portalId, "/activity"));
  if (!data) return <Placeholder error={error}>Loading…</Placeholder>;
  if (data.items.length === 0) return <Placeholder>Nothing yet.</Placeholder>;
  return (
    <ul className="divide-y divide-zinc-100 rounded-2xl border border-zinc-200 bg-white px-4">
      {data.items.map((a) => (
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
