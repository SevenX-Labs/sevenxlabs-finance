"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Link2,
  NotebookPen,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import type { CollectionKind, WorkspaceCollection } from "@/types/workspace";
import { Card } from "@/components/ui/card";
import {
  formatINR,
  formatOrdinalDay,
  formatShortDate,
  getClientHealth,
  getCurrentRetainerStatus,
  getCycleSuffix,
  getLastActivityAt,
  getNextRetainerDueDate,
  getRelativeTime,
  isTaskOverdue,
  type ClientHealth,
} from "@/lib/workspace-helpers";
import { RetainerBadge } from "@/components/workspace/retainer-panel";

const KIND_LABELS: Record<CollectionKind, string> = {
  client: "Client",
  internal: "Internal",
  custom: "Collection",
};

const HEALTH_META: Record<ClientHealth, { color: string; label: string }> = {
  active: { color: "#22C55E", label: "Active & healthy" },
  attention: { color: "#EAB308", label: "Needs attention" },
  "at-risk": { color: "#EF4444", label: "At risk (overdue)" },
};

interface CollectionCardProps {
  collection: WorkspaceCollection;
  onClick: () => void;
}

export function CollectionCard({ collection, onClick }: CollectionCardProps) {
  const totalTasks = collection.tasks.length;
  const doneTasks = collection.tasks.filter((t) => t.status === "done").length;
  const overdueTasks = collection.tasks.filter(isTaskOverdue).length;
  const pendingTasks = Math.max(0, totalTasks - doneTasks);
  const progressPct =
    totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

  const health = getClientHealth(collection);
  const healthMeta = HEALTH_META[health];
  const retainerStatus = getCurrentRetainerStatus(collection);
  const hasRetainer = collection.retainerAmount > 0;
  const nextDue = hasRetainer
    ? getNextRetainerDueDate(
        collection.retainerDueDay,
        collection.retainerCycle
      )
    : null;
  const lastActivity = getLastActivityAt(collection);
  const vaultCount =
    collection.secretCount !== undefined
      ? collection.secretCount
      : (collection.secrets ?? []).length;

  return (
    <Card
      hover
      onClick={onClick}
      className="group relative flex w-full flex-col justify-between overflow-hidden p-5 hover:-translate-y-0.5 hover:shadow-md"
    >
      {/* Top client color bar */}
      <div
        className="absolute inset-x-0 top-0 h-1"
        style={{ backgroundColor: collection.color }}
      />

      <div>
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full ring-2 ring-white"
              style={{ backgroundColor: healthMeta.color }}
              title={healthMeta.label}
            />
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: collection.color }}
            />
            <h2 className="truncate text-[16.5px] font-bold text-zinc-950">
              {collection.name}
            </h2>
          </div>
          <span className="shrink-0 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-zinc-600">
            {KIND_LABELS[collection.kind]}
          </span>
        </div>

        <p className="mt-1.5 line-clamp-2 text-[13px] text-zinc-500">
          {collection.description || "Tasks, meeting notes & links"}
        </p>

        {/* Retainer box */}
        {hasRetainer ? (
          <div className="mt-3.5 rounded-xl border border-zinc-200/80 bg-zinc-50/80 px-3.5 py-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-zinc-900">
                <Wallet className="h-3.5 w-3.5 text-zinc-500" />
                <span>
                  {formatINR(collection.retainerAmount)}
                  <span className="font-normal text-zinc-500">
                    {getCycleSuffix(collection.retainerCycle)}
                  </span>
                </span>
              </div>
              {retainerStatus !== "none" && (
                <RetainerBadge status={retainerStatus} />
              )}
            </div>
            <div className="mt-1 text-[11px] text-zinc-500">
              Due {formatOrdinalDay(collection.retainerDueDay)} · Next:{" "}
              {nextDue ? formatShortDate(nextDue.toISOString()) : "—"}
            </div>
          </div>
        ) : (
          <div className="mt-3.5 rounded-xl border border-dashed border-zinc-200/90 bg-zinc-50/40 px-3.5 py-2 text-[11.5px] text-zinc-400">
            No retainer set — open to configure
          </div>
        )}

        {/* Task stats row */}
        <div className="mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11.5px] font-medium">
          <span className="inline-flex items-center gap-1 text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {doneTasks} done
          </span>
          <span className="inline-flex items-center gap-1 text-zinc-600">
            <Clock className="h-3.5 w-3.5 text-zinc-400" />
            {pendingTasks} pending
          </span>
          {overdueTasks > 0 && (
            <span className="inline-flex items-center gap-1 font-semibold text-rose-600">
              <AlertTriangle className="h-3.5 w-3.5" />
              {overdueTasks} overdue
            </span>
          )}
        </div>

        {/* Notes, Links, Vault counts */}
        <div className="mt-2.5 flex items-center gap-4 text-[11.5px] font-medium text-zinc-500">
          <span className="inline-flex items-center gap-1">
            <NotebookPen className="h-3.5 w-3.5 text-zinc-400" />
            {collection.notes.length} notes
          </span>
          <span className="inline-flex items-center gap-1">
            <Link2 className="h-3.5 w-3.5 text-zinc-400" />
            {collection.links.length} links
          </span>
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            {vaultCount} vault
          </span>
        </div>
      </div>

      {/* Progress bar & Last activity */}
      <div className="mt-4 border-t border-zinc-100 pt-3">
        <div className="flex items-center justify-between text-[11px] font-medium text-zinc-500">
          <span>Task progress</span>
          <span className="font-mono font-semibold text-zinc-700">
            {totalTasks > 0 ? `${progressPct}% done` : "No tasks"}
          </span>
        </div>
        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-100">
          <div
            className="h-full rounded-full bg-indigo-500 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="mt-2.5 flex items-center justify-between text-[11px] text-zinc-400">
          <span>Last activity: {getRelativeTime(lastActivity)}</span>
          <span
            className="text-[10.5px] font-medium"
            style={{ color: healthMeta.color }}
          >
            {health === "active"
              ? "Healthy"
              : health === "attention"
                ? "Attention"
                : "At risk"}
          </span>
        </div>
      </div>
    </Card>
  );
}
