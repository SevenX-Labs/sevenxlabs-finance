import type {
  RetainerCycle,
  RetainerPaymentStatus,
  WorkspaceCollection,
  WorkspaceTask,
} from "@/types/workspace";

export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatOrdinalDay(day: number): string {
  const d = Math.max(1, Math.min(31, Math.round(day || 1)));
  if (d >= 11 && d <= 13) return `${d}th`;
  switch (d % 10) {
    case 1:
      return `${d}st`;
    case 2:
      return `${d}nd`;
    case 3:
      return `${d}rd`;
    default:
      return `${d}th`;
  }
}

export function formatShortDate(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function formatMonthYear(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function getCycleSuffix(cycle: RetainerCycle): string {
  switch (cycle) {
    case "quarterly":
      return "/qtr";
    case "yearly":
      return "/yr";
    default:
      return "/mo";
  }
}

export function getRelativeTime(iso?: string | null): string {
  if (!iso) return "No activity yet";
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return "No activity yet";

  const diffMs = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min${mins === 1 ? "" : "s"} ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} mo${months === 1 ? "" : "s"} ago`;
  const years = Math.floor(months / 12);
  return `${years} yr${years === 1 ? "" : "s"} ago`;
}

export function isTaskOverdue(task: WorkspaceTask): boolean {
  if (task.status === "done" || !task.dueDate) return false;
  const due = new Date(task.dueDate);
  if (Number.isNaN(due.getTime())) return false;
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  return due.getTime() < todayStart.getTime();
}

export function getLastActivityAt(collection: WorkspaceCollection): string {
  const timestamps: number[] = [];
  const push = (val?: string | null) => {
    if (!val) return;
    const t = new Date(val).getTime();
    if (!Number.isNaN(t)) timestamps.push(t);
  };

  push(collection.updatedAt ?? collection.createdAt);
  collection.tasks.forEach((t) => push(t.updatedAt ?? t.createdAt));
  collection.notes.forEach((n) => push(n.updatedAt ?? n.createdAt));
  collection.links.forEach((l) => push(l.createdAt));
  (collection.secrets ?? []).forEach((s) => push(s.updatedAt ?? s.createdAt));
  (collection.retainerPayments ?? []).forEach((p) =>
    push(p.updatedAt ?? p.createdAt)
  );

  if (timestamps.length === 0) return collection.createdAt;
  return new Date(Math.max(...timestamps)).toISOString();
}

export function getNextRetainerDueDate(
  dueDay: number,
  cycle: RetainerCycle = "monthly"
): Date {
  const now = new Date();
  const safeDay = Math.max(1, Math.min(28, Math.round(dueDay || 1)));
  const candidate = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), safeDay, 12, 0, 0)
  );
  if (candidate.getTime() < now.getTime() - 86400000) {
    const monthsToAdd = cycle === "yearly" ? 12 : cycle === "quarterly" ? 3 : 1;
    candidate.setUTCMonth(candidate.getUTCMonth() + monthsToAdd);
  }
  return candidate;
}

export function getCurrentRetainerStatus(
  collection: WorkspaceCollection
): RetainerPaymentStatus | "none" {
  if (!collection.retainerAmount || collection.retainerAmount <= 0) {
    return "none";
  }
  const payments = collection.retainerPayments ?? [];
  const now = new Date();
  const currentYear = now.getUTCFullYear();
  const currentMonth = now.getUTCMonth();

  const thisMonth = payments.find((p) => {
    const d = new Date(p.dueDate);
    return (
      d.getUTCFullYear() === currentYear && d.getUTCMonth() === currentMonth
    );
  });

  if (thisMonth) {
    if (thisMonth.status === "paid") return "paid";
    if (thisMonth.status === "partial") return "partial";
    if (
      thisMonth.status === "overdue" ||
      new Date(thisMonth.dueDate).getTime() < Date.now() - 86400000
    ) {
      return "overdue";
    }
    return "pending";
  }

  const anyOverdue = payments.some(
    (p) =>
      p.status === "overdue" ||
      (p.status === "pending" &&
        new Date(p.dueDate).getTime() < Date.now() - 86400000)
  );
  if (anyOverdue) return "overdue";

  return "pending";
}

export type ClientHealth = "active" | "attention" | "at-risk";

export function getClientHealth(collection: WorkspaceCollection): ClientHealth {
  const now = Date.now();
  const lastActivity = new Date(getLastActivityAt(collection)).getTime();
  const daysSinceActivity = Math.floor((now - lastActivity) / 86400000);
  const hasOverdueTasks = collection.tasks.some(isTaskOverdue);
  const retainerOverdue = getCurrentRetainerStatus(collection) === "overdue";

  if (retainerOverdue || (hasOverdueTasks && daysSinceActivity > 7)) {
    return "at-risk";
  }
  if (daysSinceActivity > 5 || hasOverdueTasks) {
    return "attention";
  }
  return "active";
}
