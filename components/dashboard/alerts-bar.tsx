"use client";

import { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { useSettings } from "@/components/settings/settings-context";
import { formatINR } from "@/lib/format";

interface AlertCounts {
  overdueInvoices: number;
  overdueAmount: number;
  overdueTasks: number;
}

export function AlertsBar({
  runwayDays,
  onOpenReceivables,
  onOpenTasks,
}: {
  /** null when there is no spending to measure against */
  runwayDays: number | null;
  onOpenReceivables: () => void;
  onOpenTasks: () => void;
}) {
  const { settings } = useSettings();
  const [counts, setCounts] = useState<AlertCounts | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/alerts", { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<AlertCounts>) : null))
      .then((data) => {
        if (active) setCounts(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const alerts: { id: string; text: string; onClick?: () => void }[] = [];
  if (settings.overdueInvoices && counts?.overdueInvoices) {
    alerts.push({
      id: "invoices",
      text: `${plural(counts.overdueInvoices, "invoice")} overdue by 60+ days (${formatINR(counts.overdueAmount)})`,
      onClick: onOpenReceivables,
    });
  }
  if (settings.tasksPastDue && counts?.overdueTasks) {
    alerts.push({
      id: "tasks",
      text: `${plural(counts.overdueTasks, "task")} past due`,
      onClick: onOpenTasks,
    });
  }
  if (settings.lowCashRunway && runwayDays !== null && runwayDays < 30) {
    alerts.push({
      id: "runway",
      text: `Low cash runway: ${plural(runwayDays, "day")} left`,
    });
  }
  if (alerts.length === 0) return null;

  const pill =
    "inline-flex min-h-9 items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3.5 py-1.5 text-left text-[12.5px] font-medium text-amber-800";
  return (
    <div role="status" className="flex flex-wrap gap-2">
      {alerts.map((a) => {
        const content = (
          <>
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            {a.text}
          </>
        );
        return a.onClick ? (
          <button key={a.id} type="button" onClick={a.onClick} className={`${pill} hover:bg-amber-100`}>
            {content}
          </button>
        ) : (
          <span key={a.id} className={pill}>
            {content}
          </span>
        );
      })}
    </div>
  );
}
