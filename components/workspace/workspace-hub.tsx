"use client";

import { requestType } from "@/lib/portal";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  FolderKanban,
  LayoutGrid,
  Link2,
  List,
  Plus,
  ReceiptText,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type {
  CollectionKind,
  RetainerCycle,
  RetainerPayment,
  RetainerPaymentStatus,
  TaskPriority,
  TaskStatus,
  WorkspaceCollection,
  WorkspaceLink,
  WorkspaceSecret,
  WorkspaceSectionId,
  WorkspaceTask,
} from "@/types/workspace";
import { Card } from "@/components/ui/card";
import { VaultGate } from "@/components/auth/vault-gate";
import { VaultSection } from "@/components/workspace/vault-section";
import { NoteCard, NoteEditorForm } from "@/components/workspace/note-card";
import { CollectionCard } from "@/components/workspace/collection-card";
import {
  RetainerDetailTab,
  RetainerOverviewWidget,
} from "@/components/workspace/retainer-panel";
import {
  formatShortDate,
  isTaskOverdue,
} from "@/lib/workspace-helpers";

interface WorkspaceHubProps {
  activeSection: WorkspaceSectionId;
  onSelectSection: (section: WorkspaceSectionId) => void;
  onShowToast: (message: string) => void;
  onBillTask?: (client: string, description: string) => void;
}

const COLOR_PRESETS = [
  "#09090B",
  "#3B82F6",
  "#10B981",
  "#8B5CF6",
  "#F59E0B",
  "#E11D48",
];

const KIND_LABELS: Record<CollectionKind, string> = {
  client: "Client",
  internal: "Internal",
  custom: "Collection",
};

const PRIORITY_STYLES: Record<TaskPriority, string> = {
  urgent: "bg-red-50 text-red-700 border-red-200/90",
  high: "bg-orange-50 text-orange-700 border-orange-200/80",
  medium: "bg-blue-50 text-blue-700 border-blue-200/80",
  low: "bg-zinc-100 text-zinc-600 border-zinc-200/80",
};

const STATUS_NEXT: Record<TaskStatus, TaskStatus> = {
  todo: "in_progress",
  in_progress: "review",
  review: "done",
  done: "todo",
};

const STATUS_META: Record<
  TaskStatus,
  { label: string; badge: string }
> = {
  todo: {
    label: "To Do",
    badge: "bg-zinc-100 text-zinc-700 border-zinc-200",
  },
  in_progress: {
    label: "In Progress",
    badge: "bg-blue-50 text-blue-700 border-blue-200/80",
  },
  review: {
    label: "Review",
    badge: "bg-amber-50 text-amber-700 border-amber-200/80",
  },
  done: {
    label: "Done",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  },
};

function getFaviconUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(parsed.hostname)}&sz=32`;
  } catch {
    return null;
  }
}

export function WorkspaceHub({
  activeSection,
  onShowToast,
  onBillTask,
}: WorkspaceHubProps) {
  const [collections, setCollections] = useState<WorkspaceCollection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<
    "tasks" | "notes" | "links" | "vault" | "retainer"
  >("tasks");
  const [showNewCol, setShowNewCol] = useState(false);
  const [generatingRetainers, setGeneratingRetainers] = useState(false);
  const [syncingInvoices, setSyncingInvoices] = useState(false);

  // Task quick add & filter state
  const [taskTitle, setTaskTitle] = useState("");
  const [taskPriority, setTaskPriority] = useState<TaskPriority>("medium");
  const [taskDue, setTaskDue] = useState("");
  const [taskTargetCol, setTaskTargetCol] = useState("");
  const [taskFilter, setTaskFilter] = useState<"all" | TaskStatus>("all");
  const [taskClientFilter, setTaskClientFilter] = useState<string>("all");
  const [taskPriorityFilter, setTaskPriorityFilter] = useState<"all" | TaskPriority>("all");
  const [taskTimeframeFilter, setTaskTimeframeFilter] = useState<
    "all" | "today" | "this_week" | "this_month" | "overdue"
  >("all");
  const [taskViewMode, setTaskViewMode] = useState<"list" | "kanban">("list");
  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null);
  const [dropColumnId, setDropColumnId] = useState<TaskStatus | null>(null);
  const [collectionSearch, setCollectionSearch] = useState("");
  const [noteSearch, setNoteSearch] = useState("");

  // Link quick add state
  const [linkLabel, setLinkLabel] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkTargetCol, setLinkTargetCol] = useState("");

  // Full view + Edit modals state for Tasks & Links
  const [activeTask, setActiveTask] = useState<{
    task: WorkspaceTask;
    mode: "view" | "edit";
    collectionName?: string;
    collectionColor?: string;
    collectionKind?: CollectionKind;
  } | null>(null);
  const [activeLink, setActiveLink] = useState<{
    link: WorkspaceLink;
    mode: "view" | "edit";
    collectionName?: string;
    collectionColor?: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/workspace/collections", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed to load workspace collections.");
        return res.json() as Promise<WorkspaceCollection[]>;
      })
      .then((data) => {
        if (active) {
          setCollections(data);
          setError(null);
          if (data.length > 0) {
            setTaskTargetCol((prev) => prev || data[0].id);
            setLinkTargetCol((prev) => prev || data[0].id);
          }
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Load error");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Credentials are only sent while the vault is unlocked
  const handleVaultOpen = useCallback(async () => {
    const res = await fetch("/api/workspace/collections", {
      cache: "no-store",
    }).catch(() => null);
    if (res?.ok) setCollections(await res.json());
    else onShowToast("Failed to load vault entries");
  }, [onShowToast]);
  const handleVaultClose = useCallback(() => {
    setCollections((prev) =>
      prev.map((c) => ({
        ...c,
        secrets: [],
        secretCount: c.secretCount ?? c.secrets.length,
      }))
    );
  }, []);

  const selectedCollection = useMemo(
    () => collections.find((c) => c.id === selectedId) ?? null,
    [collections, selectedId]
  );

  const allTasks = useMemo(
    () =>
      collections.flatMap((c) =>
        c.tasks.map((t) => ({ ...t, collectionName: c.name, collectionColor: c.color, collectionKind: c.kind }))
      ),
    [collections]
  );

  const allNotes = useMemo(
    () =>
      collections
        .flatMap((c) =>
          c.notes.map((n) => ({ ...n, collectionName: c.name, collectionColor: c.color }))
        )
        .sort((a, b) => new Date(b.noteDate).getTime() - new Date(a.noteDate).getTime()),
    [collections]
  );

  const allLinks = useMemo(
    () =>
      collections.flatMap((c) =>
        c.links.map((l) => ({ ...l, collectionName: c.name, collectionColor: c.color }))
      ),
    [collections]
  );

  const allSecrets = useMemo(
    () =>
      collections.flatMap((c) =>
        (c.secrets ?? []).map((s) => ({
          ...s,
          collectionName: c.name,
          collectionColor: c.color,
        }))
      ),
    [collections]
  );

  // Mutations
  const handleCreateCollection = async (payload: {
    name: string;
    description: string;
    color: string;
    kind: CollectionKind;
  }) => {
    const res = await fetch("/api/workspace/collections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      onShowToast("Collection name already exists or invalid");
      return;
    }
    const created = (await res.json()) as WorkspaceCollection;
    setCollections((prev) => [...prev, created]);
    setShowNewCol(false);
    setSelectedId(created.id);
    onShowToast(`Created "${created.name}"`);
  };

  const handleDeleteCollection = async (col: WorkspaceCollection) => {
    const res = await fetch(`/api/workspace/collections/${col.id}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      onShowToast("Failed to delete collection");
      return;
    }
    setCollections((prev) => prev.filter((c) => c.id !== col.id));
    if (selectedId === col.id) setSelectedId(null);
    onShowToast(`Deleted "${col.name}"`);
  };

  const handleAddTask = async (e: FormEvent, colId: string) => {
    e.preventDefault();
    if (!colId || !taskTitle.trim()) return;
    const res = await fetch("/api/workspace/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        collectionId: colId,
        title: taskTitle.trim(),
        priority: taskPriority,
        dueDate: taskDue || null,
      }),
    });
    if (!res.ok) {
      onShowToast("Failed to add task");
      return;
    }
    const created = (await res.json()) as WorkspaceTask;
    setCollections((prev) =>
      prev.map((c) =>
        c.id === colId ? { ...c, tasks: [created, ...c.tasks] } : c
      )
    );
    setTaskTitle("");
    setTaskDue("");
    onShowToast("Task added");
  };

  const handleMoveTaskStatus = async (taskId: string, nextStatus: TaskStatus) => {
    const res = await fetch(`/api/workspace/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (!res.ok) return;
    const updated = (await res.json()) as WorkspaceTask;
    setCollections((prev) =>
      prev.map((c) =>
        c.id === updated.collectionId
          ? {
              ...c,
              tasks: c.tasks.map((t) => (t.id === updated.id ? { ...t, ...updated } : t)),
            }
          : c
      )
    );
  };

  const handleCycleTaskStatus = async (task: WorkspaceTask) => {
    await handleMoveTaskStatus(task.id, STATUS_NEXT[task.status]);
  };

  const handleDeleteTask = async (colId: string, taskId: string) => {
    const res = await fetch(`/api/workspace/tasks/${taskId}`, {
      method: "DELETE",
    });
    if (!res.ok) return;
    setCollections((prev) =>
      prev.map((c) =>
        c.id === colId
          ? { ...c, tasks: c.tasks.filter((t) => t.id !== taskId) }
          : c
      )
    );
  };

  const handleCreateNote = async (payload: {
    collectionId: string;
    title: string;
    content: string;
    noteDate: string;
  }): Promise<boolean> => {
    const res = await fetch("/api/workspace/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      onShowToast("Failed to save note");
      return false;
    }
    const created = await res.json();
    setCollections((prev) =>
      prev.map((c) =>
        c.id === payload.collectionId
          ? { ...c, notes: [created, ...c.notes] }
          : c
      )
    );
    onShowToast("Note saved");
    return true;
  };

  const handleUpdateNote = async (
    noteId: string,
    collectionId: string,
    patch: { title: string; content: string; noteDate: string }
  ): Promise<boolean> => {
    const res = await fetch(`/api/workspace/notes/${noteId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      onShowToast("Failed to update note");
      return false;
    }
    const updated = await res.json();
    setCollections((prev) =>
      prev.map((c) =>
        c.id === collectionId
          ? {
              ...c,
              notes: c.notes.map((n) => (n.id === noteId ? updated : n)),
            }
          : c
      )
    );
    return true;
  };

  const handleDeleteNote = async (colId: string, noteId: string) => {
    const res = await fetch(`/api/workspace/notes/${noteId}`, {
      method: "DELETE",
    });
    if (!res.ok) return;
    setCollections((prev) =>
      prev.map((c) =>
        c.id === colId
          ? { ...c, notes: c.notes.filter((n) => n.id !== noteId) }
          : c
      )
    );
  };

  const handleAddLink = async (e: FormEvent, colId: string) => {
    e.preventDefault();
    if (!colId || !linkLabel.trim() || !linkUrl.trim()) return;
    const res = await fetch("/api/workspace/links", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        collectionId: colId,
        label: linkLabel.trim(),
        url: linkUrl.trim(),
      }),
    });
    if (!res.ok) {
      onShowToast("Failed to save link");
      return;
    }
    const created = await res.json();
    setCollections((prev) =>
      prev.map((c) =>
        c.id === colId ? { ...c, links: [created, ...c.links] } : c
      )
    );
    setLinkLabel("");
    setLinkUrl("");
    onShowToast("Link saved");
  };

  const handleDeleteLink = async (colId: string, linkId: string) => {
    const res = await fetch(`/api/workspace/links/${linkId}`, {
      method: "DELETE",
    });
    if (!res.ok) return;
    setCollections((prev) =>
      prev.map((c) =>
        c.id === colId
          ? { ...c, links: c.links.filter((l) => l.id !== linkId) }
          : c
      )
    );
  };

  const handleAddSecret = async (payload: {
    collectionId: string;
    service: string;
    username: string;
    password: string;
    url: string;
    notes: string;
  }): Promise<boolean> => {
    const res = await fetch("/api/workspace/vault", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      onShowToast("Failed to save vault secret");
      return false;
    }
    const created = (await res.json()) as WorkspaceSecret;
    setCollections((prev) =>
      prev.map((c) =>
        c.id === payload.collectionId
          ? { ...c, secrets: [created, ...(c.secrets ?? [])] }
          : c
      )
    );
    onShowToast(`Encrypted & saved "${created.service}"`);
    return true;
  };

  const handleDeleteSecret = async (colId: string, secretId: string) => {
    const res = await fetch(`/api/workspace/vault/${secretId}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      onShowToast("Failed to delete vault entry");
      return;
    }
    setCollections((prev) =>
      prev.map((c) =>
        c.id === colId
          ? {
              ...c,
              secrets: (c.secrets ?? []).filter((s) => s.id !== secretId),
            }
          : c
      )
    );
    onShowToast("Removed from vault");
  };

  const handleUpdateSecret = async (
    secretId: string,
    collectionId: string,
    patch: {
      service: string;
      username: string;
      password?: string;
      url: string;
      notes: string;
    }
  ): Promise<boolean> => {
    const res = await fetch(`/api/workspace/vault/${secretId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      onShowToast("Failed to update vault entry");
      return false;
    }
    const updated = (await res.json()) as WorkspaceSecret;
    setCollections((prev) =>
      prev.map((c) =>
        c.id === collectionId
          ? {
              ...c,
              secrets: (c.secrets ?? []).map((s) =>
                s.id === secretId ? updated : s
              ),
            }
          : c
      )
    );
    onShowToast(`Updated "${updated.service}"`);
    return true;
  };

  const handleUpdateTask = async (
    taskId: string,
    collectionId: string,
    patch: {
      title: string;
      status: TaskStatus;
      priority: TaskPriority;
      dueDate: string | null;
    }
  ): Promise<boolean> => {
    const res = await fetch(`/api/workspace/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      onShowToast("Failed to update task");
      return false;
    }
    const updated = (await res.json()) as WorkspaceTask;
    setCollections((prev) =>
      prev.map((c) =>
        c.id === collectionId
          ? {
              ...c,
              tasks: c.tasks.map((t) => (t.id === taskId ? { ...t, ...updated } : t)),
            }
          : c
      )
    );
    onShowToast("Task updated");
    return true;
  };

  const handleUpdateLink = async (
    linkId: string,
    collectionId: string,
    patch: { label: string; url: string }
  ): Promise<boolean> => {
    const res = await fetch(`/api/workspace/links/${linkId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      onShowToast("Failed to update link");
      return false;
    }
    const updated = (await res.json()) as WorkspaceLink;
    setCollections((prev) =>
      prev.map((c) =>
        c.id === collectionId
          ? {
              ...c,
              links: c.links.map((l) => (l.id === linkId ? updated : l)),
            }
          : c
      )
    );
    onShowToast("Link updated");
    return true;
  };

  // Retainer mutations
  const handleUpdateRetainer = async (
    collectionId: string,
    payload: {
      retainerAmount: number;
      retainerCycle: RetainerCycle;
      retainerDueDay: number;
    }
  ): Promise<boolean> => {
    const res = await fetch(`/api/workspace/collections/${collectionId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      onShowToast("Failed to update retainer settings");
      return false;
    }
    const updated = await res.json();
    setCollections((prev) =>
      prev.map((c) =>
        c.id === collectionId
          ? {
              ...c,
              retainerAmount: updated.retainerAmount,
              retainerCycle: updated.retainerCycle,
              retainerDueDay: updated.retainerDueDay,
              updatedAt: updated.updatedAt,
            }
          : c
      )
    );
    onShowToast("Retainer settings saved");
    return true;
  };

  const handleRecordPayment = async (payload: {
    collectionId: string;
    amount: number;
    dueDate: string;
    paidDate: string | null;
    status: RetainerPaymentStatus;
    paymentMethod: string;
    referenceNumber: string;
    notes: string;
    syncToInvoice?: boolean;
  }): Promise<boolean> => {
    const res = await fetch("/api/workspace/retainers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      onShowToast("Failed to record payment");
      return false;
    }
    const created = (await res.json()) as RetainerPayment;
    setCollections((prev) =>
      prev.map((c) =>
        c.id === payload.collectionId
          ? { ...c, retainerPayments: [created, ...(c.retainerPayments ?? [])] }
          : c
      )
    );
    onShowToast("Payment recorded");
    return true;
  };

  const handleUpdatePayment = async (
    paymentId: string,
    collectionId: string,
    patch: {
      status?: RetainerPaymentStatus;
      paidDate?: string | null;
      paymentMethod?: string;
      referenceNumber?: string;
      notes?: string;
      sendReceipt?: boolean;
    }
  ): Promise<boolean> => {
    const res = await fetch(`/api/workspace/retainers/${paymentId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      onShowToast("Failed to update payment");
      return false;
    }
    const { receiptSent, ...updated } = (await res.json()) as RetainerPayment & {
      receiptSent?: boolean;
    };
    setCollections((prev) =>
      prev.map((c) =>
        c.id === collectionId
          ? {
              ...c,
              retainerPayments: (c.retainerPayments ?? []).map((p) =>
                p.id === paymentId ? updated : p
              ),
            }
          : c
      )
    );
    onShowToast(
      receiptSent === undefined
        ? "Payment updated"
        : receiptSent
          ? "Payment updated and receipt sent"
          : "Payment updated, but the receipt could not be sent"
    );
    return true;
  };

  const handleDeletePayment = async (
    collectionId: string,
    paymentId: string
  ) => {
    const res = await fetch(`/api/workspace/retainers/${paymentId}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      onShowToast("Failed to delete payment");
      return;
    }
    setCollections((prev) =>
      prev.map((c) =>
        c.id === collectionId
          ? {
              ...c,
              retainerPayments: (c.retainerPayments ?? []).filter(
                (p) => p.id !== paymentId
              ),
            }
          : c
      )
    );
    onShowToast("Payment removed");
  };

  const handleGenerateMonthlyRetainers = async () => {
    setGeneratingRetainers(true);
    try {
      const res = await fetch("/api/workspace/retainers/generate", {
        method: "POST",
      });
      if (!res.ok) {
        onShowToast("Failed to sync monthly retainers");
        return;
      }
      const data = (await res.json()) as {
        created: number;
        markedOverdue: number;
      };
      const refresh = await fetch("/api/workspace/collections", {
        cache: "no-store",
      });
      if (refresh.ok) {
        const refreshed = (await refresh.json()) as WorkspaceCollection[];
        setCollections(refreshed);
      }
      onShowToast(
        `Synced: ${data.created} added, ${data.markedOverdue} marked overdue`
      );
    } finally {
      setGeneratingRetainers(false);
    }
  };

  const handleSyncFromInvoices = async (collectionId?: string) => {
    setSyncingInvoices(true);
    try {
      const res = await fetch("/api/workspace/retainers/sync-invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(collectionId ? { collectionId } : {}),
      });
      if (!res.ok) {
        onShowToast("Failed to sync from invoices");
        return;
      }
      const data = (await res.json()) as {
        created: number;
        updated: number;
      };
      const refresh = await fetch("/api/workspace/collections", {
        cache: "no-store",
      });
      if (refresh.ok) {
        const refreshed = (await refresh.json()) as WorkspaceCollection[];
        setCollections(refreshed);
      }
      onShowToast(
        `Synced from Invoices: ${data.created} added, ${data.updated} updated`
      );
    } finally {
      setSyncingInvoices(false);
    }
  };

  // Keyboard shortcut: B toggles List / Kanban on Tasks view
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (activeSection !== "tasks") return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key.toLowerCase() === "b") {
        setTaskViewMode((prev) => (prev === "list" ? "kanban" : "list"));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeSection]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-12 w-56 animate-pulse rounded-2xl bg-zinc-200/70" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-36 animate-pulse rounded-2xl border border-zinc-200/70 bg-white"
            />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <Card className="border-rose-200 bg-rose-50 p-6 text-center text-rose-800">
        {error}
      </Card>
    );
  }

  // DETAIL VIEW inside one selected Collection
  if (activeSection === "collections" && selectedCollection) {
    const col = selectedCollection;
    const openCount = col.tasks.filter((t) => t.status !== "done").length;

    return (
      <div className="space-y-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="mb-2 inline-flex items-center gap-1.5 text-[13px] font-medium text-zinc-500 transition-colors hover:text-zinc-950"
            >
              <ArrowLeft className="h-4 w-4" />
              All Collections
            </button>
            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className="h-3.5 w-3.5 rounded-full"
                style={{ backgroundColor: col.color }}
              />
              <h1 className="text-[28px] font-bold tracking-[-0.03em] text-zinc-950">
                {col.name}
              </h1>
              <span className="rounded-full border border-zinc-200 bg-white px-2.5 py-0.5 font-mono text-[11px] font-semibold text-zinc-600">
                {KIND_LABELS[col.kind]}
              </span>
            </div>
            {col.description ? (
              <p className="mt-1 text-[14px] text-zinc-500">
                {col.description}
              </p>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => handleDeleteCollection(col)}
            className="inline-flex w-fit items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3.5 py-2 text-[12.5px] font-medium text-rose-700 hover:bg-rose-100"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete Collection
          </button>
        </div>

        {/* Inside-collection tabs */}
        <div className="inline-flex flex-wrap items-center rounded-full border border-zinc-200/80 bg-zinc-100/80 p-1">
          {[
            { id: "tasks" as const, label: `Tasks (${openCount} open)` },
            { id: "notes" as const, label: `Notes (${col.notes.length})` },
            { id: "links" as const, label: `Links (${col.links.length})` },
            {
              id: "vault" as const,
              label: `Vault (${col.secretCount ?? col.secrets.length})`,
            },
            { id: "retainer" as const, label: "Retainer" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setDetailTab(tab.id)}
              className={`rounded-full px-4 py-1.5 text-[13px] font-medium transition-all ${
                detailTab === tab.id
                  ? "bg-zinc-950 text-white shadow-sm"
                  : "text-zinc-600 hover:text-zinc-950"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {detailTab === "tasks" && (
          <Card className="p-5 sm:p-6">
            <form
              onSubmit={(e) => handleAddTask(e, col.id)}
              className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_130px_150px_auto]"
            >
              <input
                type="text"
                required
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder={`Add a task for ${col.name}...`}
                className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-[13.5px] text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:bg-white focus:outline-none"
              />
              <select
                value={taskPriority}
                onChange={(e) =>
                  setTaskPriority(e.target.value as TaskPriority)
                }
                className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-[13px] text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
              <input
                type="date"
                value={taskDue}
                onChange={(e) => setTaskDue(e.target.value)}
                className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-[13px] text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-zinc-800"
              >
                <Plus className="h-4 w-4" />
                Add
              </button>
            </form>

            <div className="mt-5 space-y-2">
              {col.tasks.map((task) => {
                const statusMeta = STATUS_META[task.status];
                return (
                  <div
                    key={task.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200/70 bg-zinc-50/60 px-4 py-3 transition-colors hover:bg-white"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <button
                        type="button"
                        onClick={() => handleCycleTaskStatus(task)}
                        className="shrink-0 text-zinc-500 hover:text-zinc-950"
                        title="Click to change status"
                      >
                        {task.status === "done" ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                        ) : task.status === "in_progress" ? (
                          <Clock className="h-5 w-5 text-blue-600" />
                        ) : (
                          <Circle className="h-5 w-5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setActiveTask({
                            task,
                            mode: "view",
                            collectionName: col.name,
                            collectionColor: col.color,
                            collectionKind: col.kind,
                          })
                        }
                        className="min-w-0 text-left"
                        title="Click to view full task"
                      >
                        <div
                          className={`truncate text-[14px] font-medium hover:underline ${
                            task.status === "done"
                              ? "text-zinc-400 line-through"
                              : "text-zinc-900"
                          }`}
                        >
                          {task.title}
                          {task.clientRequest && <ClientRequestTag type={task.clientRequest.type} />}
                        </div>
                        {task.dueDate ? (
                          <div className="mt-0.5 flex items-center gap-1 font-mono text-[11px] text-zinc-500">
                            <Calendar className="h-3 w-3" />
                            Due {formatShortDate(task.dueDate)}
                          </div>
                        ) : null}
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${PRIORITY_STYLES[task.priority]}`}
                      >
                        {task.priority}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCycleTaskStatus(task)}
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.badge}`}
                      >
                        {statusMeta.label}
                      </button>
                      {col.kind === "client" && onBillTask && (
                        <button
                          type="button"
                          onClick={() => onBillTask(col.name, task.title)}
                          title="Send to Income as extra invoice"
                          className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-[11.5px] font-medium text-zinc-700 hover:bg-emerald-50 hover:text-emerald-700"
                        >
                          <ReceiptText className="h-3.5 w-3.5" />
                          Bill
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setActiveTask({
                            task,
                            mode: "view",
                            collectionName: col.name,
                            collectionColor: col.color,
                            collectionKind: col.kind,
                          })
                        }
                        className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
                        aria-label="View task"
                        title="Full view"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setActiveTask({
                            task,
                            mode: "edit",
                            collectionName: col.name,
                            collectionColor: col.color,
                            collectionKind: col.kind,
                          })
                        }
                        className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
                        aria-label="Edit task"
                        title="Edit task"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTask(col.id, task.id)}
                        className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                        aria-label="Delete task"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}

              {col.tasks.length === 0 && (
                <p className="py-8 text-center text-[13.5px] text-zinc-500">
                  No tasks yet in {col.name}. Add your first one above!
                </p>
              )}
            </div>
          </Card>
        )}

        {detailTab === "notes" && (
          <Card className="p-4 sm:p-6">
            <NoteEditorForm
              fixedCollectionId={col.id}
              onSave={handleCreateNote}
            />

            <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
              {col.notes.map((note) => (
                <NoteCard
                  key={note.id}
                  note={note}
                  onUpdate={handleUpdateNote}
                  onDelete={handleDeleteNote}
                />
              ))}
              {col.notes.length === 0 && (
                <p className="col-span-full py-8 text-center text-[13.5px] text-zinc-500">
                  No meeting notes yet for {col.name}.
                </p>
              )}
            </div>
          </Card>
        )}

        {detailTab === "links" && (
          <Card className="p-5 sm:p-6">
            <form
              onSubmit={(e) => handleAddLink(e, col.id)}
              className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_1.4fr_auto]"
            >
              <input
                type="text"
                required
                value={linkLabel}
                onChange={(e) => setLinkLabel(e.target.value)}
                placeholder="Label (e.g. Canva Invoice, Admin Panel)"
                className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-[13.5px] text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:bg-white focus:outline-none"
              />
              <input
                type="text"
                required
                value={linkUrl}
                onChange={(e) => setLinkUrl(e.target.value)}
                placeholder="https://..."
                className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-[13.5px] text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-zinc-800"
              >
                <Plus className="h-4 w-4" />
                Save
              </button>
            </form>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {col.links.map((link) => (
                <div
                  key={link.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3.5"
                >
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex min-w-0 flex-1 items-center gap-2.5 hover:underline"
                  >
                    <ExternalLink className="h-4 w-4 shrink-0 text-zinc-500" />
                    <div className="min-w-0">
                      <div className="truncate text-[13.5px] font-semibold text-zinc-950">
                        {link.label}
                      </div>
                      <div className="truncate font-mono text-[11px] text-zinc-500">
                        {link.url}
                      </div>
                    </div>
                  </a>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() =>
                        setActiveLink({
                          link,
                          mode: "view",
                          collectionName: col.name,
                          collectionColor: col.color,
                        })
                      }
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
                      aria-label="View link"
                      title="Full view"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveLink({
                          link,
                          mode: "edit",
                          collectionName: col.name,
                          collectionColor: col.color,
                        })
                      }
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
                      aria-label="Edit link"
                      title="Edit link"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteLink(col.id, link.id)}
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label="Delete link"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              {col.links.length === 0 && (
                <p className="col-span-full py-8 text-center text-[13.5px] text-zinc-500">
                  No saved links yet for {col.name}.
                </p>
              )}
            </div>
          </Card>
        )}
        {detailTab === "vault" && (
          <VaultGate onOpen={handleVaultOpen} onClose={handleVaultClose}>
            <VaultSection
              items={col.secrets ?? []}
              fixedCollectionId={col.id}
              fixedCollectionName={col.name}
              onAddSecret={handleAddSecret}
              onUpdateSecret={handleUpdateSecret}
              onDeleteSecret={handleDeleteSecret}
              onShowToast={onShowToast}
            />
          </VaultGate>
        )}
        {detailTab === "retainer" && (
          <RetainerDetailTab
            collection={col}
            onUpdateRetainer={handleUpdateRetainer}
            onRecordPayment={handleRecordPayment}
            onUpdatePayment={handleUpdatePayment}
            onShowToast={onShowToast}
            onDeletePayment={handleDeletePayment}
            onSyncFromInvoices={handleSyncFromInvoices}
            syncingInvoices={syncingInvoices}
          />
        )}
        {activeTask && (
          <TaskDetailModal
            task={activeTask.task}
            initialMode={activeTask.mode}
            collectionName={activeTask.collectionName}
            collectionColor={activeTask.collectionColor}
            collectionKind={activeTask.collectionKind}
            onBillTask={onBillTask}
            onClose={() => setActiveTask(null)}
            onSave={async (patch) => {
              const ok = await handleUpdateTask(
                activeTask.task.id,
                activeTask.task.collectionId,
                patch
              );
              if (ok) setActiveTask(null);
            }}
            onDelete={async () => {
              await handleDeleteTask(
                activeTask.task.collectionId,
                activeTask.task.id
              );
              setActiveTask(null);
              onShowToast("Task deleted");
            }}
          />
        )}
        {activeLink && (
          <LinkDetailModal
            link={activeLink.link}
            initialMode={activeLink.mode}
            collectionName={activeLink.collectionName}
            collectionColor={activeLink.collectionColor}
            onShowToast={onShowToast}
            onClose={() => setActiveLink(null)}
            onSave={async (patch) => {
              const ok = await handleUpdateLink(
                activeLink.link.id,
                activeLink.link.collectionId,
                patch
              );
              if (ok) setActiveLink(null);
            }}
            onDelete={async () => {
              await handleDeleteLink(
                activeLink.link.collectionId,
                activeLink.link.id
              );
              setActiveLink(null);
              onShowToast("Link deleted");
            }}
          />
        )}
      </div>
    );
  }

  // COLLECTIONS GRID (default Workspace view)
  if (activeSection === "collections") {
    const colQuery = collectionSearch.trim().toLowerCase();
    const visibleCols = collections.filter(
      (c) =>
        !colQuery ||
        c.name.toLowerCase().includes(colQuery) ||
        c.description.toLowerCase().includes(colQuery)
    );

    return (
      <div className="space-y-5">
        <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-[28px] font-bold tracking-[-0.03em] text-zinc-950">
              Collections
            </h1>
            <p className="mt-1 text-[14px] text-zinc-500">
              Organize tasks, meeting notes, links &amp; encrypted logins by client
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:w-56 sm:flex-initial">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                value={collectionSearch}
                onChange={(e) => setCollectionSearch(e.target.value)}
                placeholder="Search collections..."
                className="min-h-[44px] w-full rounded-full border border-zinc-200 bg-white py-2 pr-4 pl-10 text-[13.5px] text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => setShowNewCol(true)}
              className="inline-flex min-h-[44px] w-fit items-center gap-2 rounded-full bg-zinc-950 px-5 py-2.5 text-[13.5px] font-semibold text-white shadow-sm hover:bg-zinc-800"
            >
              <Plus className="h-4 w-4" strokeWidth={2.5} />
              New Collection
            </button>
          </div>
        </header>

        <RetainerOverviewWidget
          collections={collections}
          onSelectCollection={(id) => {
            setSelectedId(id);
            setDetailTab("retainer");
          }}
          onGenerateMonthly={handleGenerateMonthlyRetainers}
          onSyncFromInvoices={() => handleSyncFromInvoices()}
          generating={generatingRetainers}
          syncingInvoices={syncingInvoices}
        />

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleCols.map((col) => (
            <CollectionCard
              key={col.id}
              collection={col}
              onClick={() => {
                setSelectedId(col.id);
                setDetailTab("tasks");
              }}
            />
          ))}
        </section>

        {visibleCols.length === 0 && (
          <Card className="py-12 text-center text-[14px] text-zinc-500">
            No collections match your search.
          </Card>
        )}

        {showNewCol && (
          <NewCollectionModal
            onClose={() => setShowNewCol(false)}
            onSubmit={handleCreateCollection}
          />
        )}
      </div>
    );
  }

  // ALL TASKS view (List + 4-column Kanban Drag-and-Drop + Filters)
  if (activeSection === "tasks") {
    const doneCount = allTasks.filter((t) => t.status === "done").length;

    const now = new Date();
    const todayStart = new Date(now);
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date(now);
    todayEnd.setHours(23, 59, 59, 999);
    const weekEnd = new Date(todayStart);
    weekEnd.setDate(weekEnd.getDate() + 7);
    const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

    const filteredTasks = allTasks.filter((t) => {
      if (taskClientFilter !== "all" && t.collectionId !== taskClientFilter) {
        return false;
      }
      if (taskPriorityFilter !== "all" && t.priority !== taskPriorityFilter) {
        return false;
      }
      if (taskTimeframeFilter !== "all") {
        if (taskTimeframeFilter === "overdue") {
          if (!isTaskOverdue(t)) return false;
        } else {
          if (!t.dueDate) return false;
          const due = new Date(t.dueDate).getTime();
          if (taskTimeframeFilter === "today") {
            if (due < todayStart.getTime() || due > todayEnd.getTime()) return false;
          } else if (taskTimeframeFilter === "this_week") {
            if (due < todayStart.getTime() || due > weekEnd.getTime()) return false;
          } else if (taskTimeframeFilter === "this_month") {
            if (due < todayStart.getTime() || due > monthEnd.getTime()) return false;
          }
        }
      }
      return true;
    });

    const visibleTasks = filteredTasks.filter((t) =>
      taskFilter === "all" ? true : t.status === taskFilter
    );

    const kanbanColumns: {
      id: TaskStatus;
      label: string;
      dot: string;
      borderAccent: string;
    }[] = [
      {
        id: "todo",
        label: "To Do",
        dot: "bg-zinc-400",
        borderAccent: "border-t-zinc-300",
      },
      {
        id: "in_progress",
        label: "In Progress",
        dot: "bg-blue-500",
        borderAccent: "border-t-blue-400",
      },
      {
        id: "review",
        label: "Review",
        dot: "bg-amber-500",
        borderAccent: "border-t-amber-400",
      },
      {
        id: "done",
        label: "Done",
        dot: "bg-emerald-500",
        borderAccent: "border-t-emerald-400",
      },
    ];

    return (
      <div className="space-y-5">
        <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[28px] font-bold tracking-[-0.03em] text-zinc-950">
                All Tasks
              </h1>
              <span className="rounded-full border border-emerald-200/80 bg-emerald-50 px-3 py-1 font-mono text-[12px] font-semibold text-emerald-700">
                {doneCount}/{allTasks.length} done
              </span>
            </div>
            <p className="mt-1 text-[14px] text-zinc-500">
              Every task across all clients and SevenX Labs internal collections
            </p>
          </div>

          <div className="inline-flex w-fit items-center rounded-full border border-zinc-200/80 bg-zinc-100/80 p-1">
            <button
              type="button"
              onClick={() => setTaskViewMode("list")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition-all ${
                taskViewMode === "list"
                  ? "bg-zinc-950 text-white shadow-sm"
                  : "text-zinc-600 hover:text-zinc-950"
              }`}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
            <button
              type="button"
              onClick={() => setTaskViewMode("kanban")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition-all ${
                taskViewMode === "kanban"
                  ? "bg-zinc-950 text-white shadow-sm"
                  : "text-zinc-600 hover:text-zinc-950"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Kanban
            </button>
          </div>
        </header>

        <Card className="p-4 sm:p-6">
          <form
            onSubmit={(e) => handleAddTask(e, taskTargetCol)}
            className="grid grid-cols-1 gap-2.5 sm:grid-cols-[160px_1fr_110px_145px_auto]"
          >
            <select
              value={taskTargetCol}
              onChange={(e) => setTaskTargetCol(e.target.value)}
              className="min-h-[44px] rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-[13px] font-medium text-zinc-900"
            >
              {collections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="Add a new task..."
              className="min-h-[44px] rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-[13.5px] text-zinc-900"
            />
            <select
              value={taskPriority}
              onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
              className="min-h-[44px] rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-[13px] text-zinc-900"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
            <input
              type="date"
              value={taskDue}
              onChange={(e) => setTaskDue(e.target.value)}
              className="min-h-[44px] rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-[13px] text-zinc-900"
            />
            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-zinc-800"
            >
              <Plus className="h-4 w-4" />
              Add
            </button>
          </form>

          {/* Filter bar (shared between List and Kanban views) */}
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3.5">
            <select
              value={taskClientFilter}
              onChange={(e) => setTaskClientFilter(e.target.value)}
              className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-[12.5px] font-medium text-zinc-700"
              aria-label="Filter by client"
            >
              <option value="all">All Clients</option>
              {collections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={taskPriorityFilter}
              onChange={(e) =>
                setTaskPriorityFilter(e.target.value as "all" | TaskPriority)
              }
              className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-[12.5px] font-medium text-zinc-700"
              aria-label="Filter by priority"
            >
              <option value="all">All Priorities</option>
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <select
              value={taskTimeframeFilter}
              onChange={(e) =>
                setTaskTimeframeFilter(
                  e.target.value as
                    | "all"
                    | "today"
                    | "this_week"
                    | "this_month"
                    | "overdue"
                )
              }
              className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-[12.5px] font-medium text-zinc-700"
              aria-label="Filter by timeframe"
            >
              <option value="all">All Dates</option>
              <option value="today">Today</option>
              <option value="this_week">This Week</option>
              <option value="this_month">This Month</option>
              <option value="overdue">Overdue</option>
            </select>
            {(taskClientFilter !== "all" ||
              taskPriorityFilter !== "all" ||
              taskTimeframeFilter !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setTaskClientFilter("all");
                  setTaskPriorityFilter("all");
                  setTaskTimeframeFilter("all");
                }}
                className="rounded-lg px-2.5 py-1.5 text-[12px] font-semibold text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
              >
                Clear filters
              </button>
            )}
            <span className="ml-auto hidden text-[11px] text-zinc-400 sm:inline">
              Press <kbd className="rounded border border-zinc-200 bg-zinc-50 px-1 font-mono">B</kbd> to switch view
            </span>
          </div>

          {taskViewMode === "kanban" ? (
            <div className="mt-4 overflow-x-auto pb-2">
              <div className="grid min-w-[960px] grid-cols-4 gap-3.5 xl:min-w-0">
                {kanbanColumns.map((col) => {
                  const colTasks = filteredTasks.filter(
                    (t) => t.status === col.id
                  );
                  const isOver = dropColumnId === col.id;
                  return (
                    <div
                      key={col.id}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (dropColumnId !== col.id) setDropColumnId(col.id);
                      }}
                      onDragLeave={() => {
                        if (dropColumnId === col.id) setDropColumnId(null);
                      }}
                      onDrop={() => {
                        if (draggingTaskId) {
                          void handleMoveTaskStatus(draggingTaskId, col.id);
                          setDraggingTaskId(null);
                        }
                        setDropColumnId(null);
                      }}
                      className={`flex min-h-[320px] flex-col rounded-2xl border border-t-4 bg-zinc-50/70 p-3 transition-colors ${col.borderAccent} ${
                        isOver
                          ? "border-indigo-300 bg-indigo-50/40 ring-2 ring-indigo-200"
                          : "border-zinc-200/80"
                      }`}
                    >
                      <div className="mb-3 flex items-center justify-between px-1">
                        <div className="flex items-center gap-2">
                          <span className={`h-2 w-2 rounded-full ${col.dot}`} />
                          <span className="text-[13px] font-bold text-zinc-800">
                            {col.label}
                          </span>
                        </div>
                        <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-zinc-500 ring-1 ring-zinc-200/70">
                          {colTasks.length}
                        </span>
                      </div>

                      <div className="space-y-2.5">
                        {colTasks.map((task) => {
                          const overdue = isTaskOverdue(task);
                          return (
                            <div
                              key={task.id}
                              draggable
                              onDragStart={() => setDraggingTaskId(task.id)}
                              onDragEnd={() => {
                                setDraggingTaskId(null);
                                setDropColumnId(null);
                              }}
                              className={`cursor-grab rounded-xl border bg-white p-3.5 shadow-xs transition-all active:cursor-grabbing ${
                                overdue
                                  ? "border-rose-200 ring-1 ring-rose-100"
                                  : "border-zinc-200/80 hover:border-zinc-300 hover:shadow-sm"
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setActiveTask({
                                      task,
                                      mode: "view",
                                      collectionName: task.collectionName,
                                      collectionColor: task.collectionColor,
                                      collectionKind: task.collectionKind,
                                    })
                                  }
                                  className={`min-w-0 text-left text-[13.5px] font-semibold hover:underline ${
                                    task.status === "done"
                                      ? "text-zinc-400 line-through"
                                      : "text-zinc-900"
                                  }`}
                                >
                                  {task.title}
                                  {task.clientRequest && <ClientRequestTag type={task.clientRequest.type} />}
                                </button>
                                <div className="flex shrink-0 items-center gap-0.5">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setActiveTask({
                                        task,
                                        mode: "view",
                                        collectionName: task.collectionName,
                                        collectionColor: task.collectionColor,
                                        collectionKind: task.collectionKind,
                                      })
                                    }
                                    className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
                                    aria-label="View task"
                                    title="Full view"
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setActiveTask({
                                        task,
                                        mode: "edit",
                                        collectionName: task.collectionName,
                                        collectionColor: task.collectionColor,
                                        collectionKind: task.collectionKind,
                                      })
                                    }
                                    className="rounded p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
                                    aria-label="Edit task"
                                    title="Edit task"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleDeleteTask(task.collectionId, task.id)
                                    }
                                    className="rounded p-1 text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                                    aria-label="Delete task"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>
                              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                                <span className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[10.5px] font-medium text-zinc-600">
                                  <span
                                    className="h-1.5 w-1.5 rounded-full"
                                    style={{
                                      backgroundColor: task.collectionColor,
                                    }}
                                  />
                                  {task.collectionName}
                                </span>
                                <span
                                  className={`rounded-full border px-2 py-0.5 text-[10.5px] font-semibold capitalize ${PRIORITY_STYLES[task.priority]}`}
                                >
                                  {task.priority}
                                </span>
                                {task.dueDate ? (
                                  <span
                                    className={`rounded-full px-2 py-0.5 font-mono text-[10.5px] font-semibold ${
                                      overdue
                                        ? "bg-rose-50 text-rose-700"
                                        : "bg-zinc-100 text-zinc-500"
                                    }`}
                                  >
                                    {overdue ? "Overdue · " : ""}
                                    {formatShortDate(task.dueDate)}
                                  </span>
                                ) : null}
                              </div>
                            </div>
                          );
                        })}
                        {colTasks.length === 0 && (
                          <p className="py-10 text-center text-[12px] text-zinc-400">
                            No tasks in {col.label}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <>
              <div className="mt-4 inline-flex flex-wrap items-center rounded-full border border-zinc-200/80 bg-zinc-100/80 p-1">
                {(
                  [
                    { id: "all", label: `All (${filteredTasks.length})` },
                    { id: "todo", label: "To Do" },
                    { id: "in_progress", label: "In Progress" },
                    { id: "review", label: "Review" },
                    { id: "done", label: "Done" },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setTaskFilter(f.id)}
                    className={`rounded-full px-3.5 py-1 text-[12.5px] font-medium ${
                      taskFilter === f.id
                        ? "bg-zinc-950 text-white"
                        : "text-zinc-600"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="mt-4 space-y-2">
                {visibleTasks.map((task) => {
                  const statusMeta = STATUS_META[task.status];
                  const overdue = isTaskOverdue(task);
                  return (
                    <div
                      key={task.id}
                      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
                        overdue
                          ? "border-rose-200 bg-rose-50/40"
                          : "border-zinc-200/70 bg-zinc-50/60"
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <button
                          type="button"
                          onClick={() => handleCycleTaskStatus(task)}
                          className="shrink-0"
                        >
                          {task.status === "done" ? (
                            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                          ) : task.status === "in_progress" ? (
                            <Clock className="h-5 w-5 text-blue-600" />
                          ) : (
                            <Circle className="h-5 w-5 text-zinc-400" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setActiveTask({
                              task,
                              mode: "view",
                              collectionName: task.collectionName,
                              collectionColor: task.collectionColor,
                              collectionKind: task.collectionKind,
                            })
                          }
                          className="min-w-0 text-left"
                          title="Click to view full task"
                        >
                          <div
                            className={`truncate text-[14px] font-medium hover:underline ${
                              task.status === "done"
                                ? "text-zinc-400 line-through"
                                : "text-zinc-900"
                            }`}
                          >
                            {task.title}
                            {task.clientRequest && <ClientRequestTag type={task.clientRequest.type} />}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[12px] text-zinc-500">
                            <span className="inline-flex items-center gap-1">
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{
                                  backgroundColor: task.collectionColor,
                                }}
                              />
                              {task.collectionName}
                            </span>
                            {task.dueDate ? (
                              <span
                                className={`font-mono text-[11px] font-semibold ${
                                  overdue ? "text-rose-600" : "text-zinc-500"
                                }`}
                              >
                                {overdue ? "Overdue · " : "Due "}
                                {formatShortDate(task.dueDate)}
                              </span>
                            ) : null}
                          </div>
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${PRIORITY_STYLES[task.priority]}`}
                        >
                          {task.priority}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCycleTaskStatus(task)}
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.badge}`}
                        >
                          {statusMeta.label}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setActiveTask({
                              task,
                              mode: "view",
                              collectionName: task.collectionName,
                              collectionColor: task.collectionColor,
                              collectionKind: task.collectionKind,
                            })
                          }
                          className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
                          aria-label="View task"
                          title="Full view"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setActiveTask({
                              task,
                              mode: "edit",
                              collectionName: task.collectionName,
                              collectionColor: task.collectionColor,
                              collectionKind: task.collectionKind,
                            })
                          }
                          className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
                          aria-label="Edit task"
                          title="Edit task"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleDeleteTask(task.collectionId, task.id)
                          }
                          className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                          aria-label="Delete task"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
                {visibleTasks.length === 0 && (
                  <p className="py-8 text-center text-[13.5px] text-zinc-500">
                    No tasks found.
                  </p>
                )}
              </div>
            </>
          )}
        </Card>

        {activeTask && (
          <TaskDetailModal
            task={activeTask.task}
            initialMode={activeTask.mode}
            collectionName={activeTask.collectionName}
            collectionColor={activeTask.collectionColor}
            collectionKind={activeTask.collectionKind}
            onBillTask={onBillTask}
            onClose={() => setActiveTask(null)}
            onSave={async (patch) => {
              const ok = await handleUpdateTask(
                activeTask.task.id,
                activeTask.task.collectionId,
                patch
              );
              if (ok) setActiveTask(null);
            }}
            onDelete={async () => {
              await handleDeleteTask(
                activeTask.task.collectionId,
                activeTask.task.id
              );
              setActiveTask(null);
              onShowToast("Task deleted");
            }}
          />
        )}
      </div>
    );
  }

  // ALL NOTES view
  if (activeSection === "notes") {
    const nq = noteSearch.trim().toLowerCase();
    const visibleNotes = allNotes.filter(
      (n) =>
        !nq ||
        n.title.toLowerCase().includes(nq) ||
        n.content.toLowerCase().includes(nq) ||
        n.collectionName.toLowerCase().includes(nq)
    );
    return (
      <div className="space-y-5">
        <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-[28px] font-bold tracking-[-0.03em] text-zinc-950">
              Meeting Notes
            </h1>
            <p className="mt-1 text-[14px] text-zinc-500">
              Client call notes and SevenX Labs internal updates
            </p>
          </div>
          <div className="relative sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={noteSearch}
              onChange={(e) => setNoteSearch(e.target.value)}
              placeholder="Search notes..."
              className="min-h-[44px] w-full rounded-full border border-zinc-200 bg-white py-2 pr-4 pl-10 text-[13px] text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:outline-none"
            />
          </div>
        </header>

        <Card className="p-4 sm:p-6">
          <NoteEditorForm
            collections={collections}
            onSave={handleCreateNote}
          />

          <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
            {visibleNotes.map((note) => (
              <NoteCard
                key={note.id}
                note={note}
                showCollectionBadge
                onUpdate={handleUpdateNote}
                onDelete={handleDeleteNote}
              />
            ))}
            {visibleNotes.length === 0 && (
              <p className="col-span-full py-8 text-center text-[13.5px] text-zinc-500">
                No meeting notes match your search.
              </p>
            )}
          </div>
        </Card>
      </div>
    );
  }

  // VAULT view (across all collections)
  if (activeSection === "vault") {
    return (
      <div className="space-y-5">
        <header>
          <h1 className="text-[28px] font-bold tracking-[-0.03em] text-zinc-950">
            Vault
          </h1>
          <p className="mt-1 text-[14px] text-zinc-500">
            Encrypted third-party logins &amp; keys across all client and agency collections
          </p>
        </header>

        <VaultGate onOpen={handleVaultOpen} onClose={handleVaultClose}>
          <VaultSection
            items={allSecrets}
            collections={collections}
            onAddSecret={handleAddSecret}
            onUpdateSecret={handleUpdateSecret}
            onDeleteSecret={handleDeleteSecret}
            onShowToast={onShowToast}
          />
        </VaultGate>
      </div>
    );
  }

  // ALL LINKS view
  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-[28px] font-bold tracking-[-0.03em] text-zinc-950">
          Links &amp; Resources
        </h1>
        <p className="mt-1 text-[14px] text-zinc-500">
          Quick access to Canva templates, GitHub repos, admin panels, and live URLs
        </p>
      </header>

      <Card className="p-5 sm:p-6">
        <form
          onSubmit={(e) => handleAddLink(e, linkTargetCol)}
          className="grid grid-cols-1 gap-2.5 sm:grid-cols-[170px_1fr_1.4fr_auto]"
        >
          <select
            value={linkTargetCol}
            onChange={(e) => setLinkTargetCol(e.target.value)}
            className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-[13px] font-medium text-zinc-900"
          >
            {collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            value={linkLabel}
            onChange={(e) => setLinkLabel(e.target.value)}
            placeholder="Label (e.g. Canva Template)"
            className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-[13.5px] text-zinc-900"
          />
          <input
            type="text"
            required
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            placeholder="https://..."
            className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-[13.5px] text-zinc-900"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2.5 text-[13px] font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            Save
          </button>
        </form>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {allLinks.map((link) => {
            const favicon = getFaviconUrl(link.url);
            return (
              <div
                key={link.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3.5 transition-all hover:border-zinc-300 hover:bg-white hover:shadow-xs"
              >
                <a
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex min-w-0 flex-1 items-center gap-3 hover:underline"
                >
                  {favicon ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={favicon}
                      alt=""
                      width={20}
                      height={20}
                      className="h-5 w-5 shrink-0 rounded-sm object-contain"
                    />
                  ) : (
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: link.collectionColor }}
                    />
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-[13.5px] font-semibold text-zinc-950">
                      {link.label}
                    </div>
                    <div className="truncate font-mono text-[11px] text-zinc-500">
                      {link.collectionName}
                    </div>
                  </div>
                </a>
                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() =>
                      setActiveLink({
                        link,
                        mode: "view",
                        collectionName: link.collectionName,
                        collectionColor: link.collectionColor,
                      })
                    }
                    className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
                    aria-label="View link"
                    title="Full view"
                  >
                    <Eye className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveLink({
                        link,
                        mode: "edit",
                        collectionName: link.collectionName,
                        collectionColor: link.collectionColor,
                      })
                    }
                    className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
                    aria-label="Edit link"
                    title="Edit link"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteLink(link.collectionId, link.id)}
                    className="rounded-lg p-2 text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Delete link"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
          {allLinks.length === 0 && (
            <p className="col-span-full py-8 text-center text-[13.5px] text-zinc-500">
              No links saved yet.
            </p>
          )}
        </div>
      </Card>

      {activeLink && (
        <LinkDetailModal
          link={activeLink.link}
          initialMode={activeLink.mode}
          collectionName={activeLink.collectionName}
          collectionColor={activeLink.collectionColor}
          onShowToast={onShowToast}
          onClose={() => setActiveLink(null)}
          onSave={async (patch) => {
            const ok = await handleUpdateLink(
              activeLink.link.id,
              activeLink.link.collectionId,
              patch
            );
            if (ok) setActiveLink(null);
          }}
          onDelete={async () => {
            await handleDeleteLink(
              activeLink.link.collectionId,
              activeLink.link.id
            );
            setActiveLink(null);
            onShowToast("Link deleted");
          }}
        />
      )}
    </div>
  );
}

function ClientRequestTag({ type }: { type: string }) {
  const { icon, tag } = requestType(type);
  return (
    <span className="mx-1.5 inline-block rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10.5px] font-semibold text-blue-700">
      {icon} {tag}
    </span>
  );
}

function TaskDetailModal({
  task,
  initialMode,
  collectionName,
  collectionColor,
  collectionKind,
  onBillTask,
  onClose,
  onSave,
  onDelete,
}: {
  task: WorkspaceTask;
  initialMode: "view" | "edit";
  collectionName?: string;
  collectionColor?: string;
  collectionKind?: CollectionKind;
  onBillTask?: (client: string, description: string) => void;
  onClose: () => void;
  onSave: (patch: {
    title: string;
    status: TaskStatus;
    priority: TaskPriority;
    dueDate: string | null;
  }) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [mode, setMode] = useState<"view" | "edit">(initialMode);
  const [title, setTitle] = useState(task.title);
  const [status, setStatus] = useState<TaskStatus>(task.status);
  const [priority, setPriority] = useState<TaskPriority>(task.priority);
  const [dueDate, setDueDate] = useState(
    task.dueDate ? task.dueDate.slice(0, 10) : ""
  );
  const [saving, setSaving] = useState(false);

  const overdue = isTaskOverdue(task);
  const statusMeta = STATUS_META[task.status];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await onSave({
        title: title.trim(),
        status,
        priority,
        dueDate: dueDate || null,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="animate-overlay-in fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/45 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-scale-in w-full max-w-lg rounded-t-3xl border border-zinc-200 bg-white p-6 shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-zinc-100 pb-3.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[17px] font-bold text-zinc-950">
                {mode === "view" ? "Task Details" : "Edit Task"}
              </h2>
              {collectionName && (
                <span className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-zinc-600">
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: collectionColor ?? "#09090B" }}
                  />
                  {collectionName}
                </span>
              )}
            </div>
            {task.createdAt ? (
              <p className="mt-1 font-mono text-[11px] text-zinc-400">
                Created {formatShortDate(task.createdAt)}
              </p>
            ) : null}
          </div>
          <div className="flex items-center gap-1">
            <div className="inline-flex rounded-full border border-zinc-200 bg-zinc-100/80 p-0.5">
              <button
                type="button"
                onClick={() => setMode("view")}
                className={`rounded-full px-3 py-1 text-[11.5px] font-semibold ${
                  mode === "view"
                    ? "bg-zinc-950 text-white"
                    : "text-zinc-600 hover:text-zinc-950"
                }`}
              >
                View
              </button>
              <button
                type="button"
                onClick={() => setMode("edit")}
                className={`rounded-full px-3 py-1 text-[11.5px] font-semibold ${
                  mode === "edit"
                    ? "bg-zinc-950 text-white"
                    : "text-zinc-600 hover:text-zinc-950"
                }`}
              >
                Edit
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {mode === "view" ? (
          <div className="mt-4 space-y-4">
            <p
              className={`whitespace-pre-wrap break-words text-[16px] leading-relaxed font-semibold ${
                task.status === "done"
                  ? "text-zinc-400 line-through"
                  : "text-zinc-950"
              }`}
            >
              {task.title}
            </p>
            {task.clientRequest && (
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-[13px] text-zinc-700">
                <ClientRequestTag type={task.clientRequest.type} />
                {task.clientRequest.description && (
                  <p className="mt-2 break-words whitespace-pre-wrap">
                    {task.clientRequest.description}
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full border px-3 py-1 text-[12px] font-semibold ${statusMeta.badge}`}
              >
                {statusMeta.label}
              </span>
              <span
                className={`rounded-full border px-3 py-1 text-[12px] font-semibold capitalize ${PRIORITY_STYLES[task.priority]}`}
              >
                {task.priority} Priority
              </span>
              {task.dueDate ? (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-mono text-[11.5px] font-semibold ${
                    overdue
                      ? "bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                      : "bg-zinc-100 text-zinc-600"
                  }`}
                >
                  <Calendar className="h-3.5 w-3.5" />
                  {overdue ? "Overdue · " : "Due "}
                  {formatShortDate(task.dueDate)}
                </span>
              ) : (
                <span className="rounded-full bg-zinc-100 px-3 py-1 text-[11.5px] text-zinc-500">
                  No due date
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-4">
              <button
                type="button"
                onClick={onDelete}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-4 py-2 text-[12.5px] font-semibold text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
              <div className="flex flex-wrap items-center gap-2">
                {collectionKind === "client" && collectionName && onBillTask && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onBillTask(collectionName, task.title);
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-4 py-2 text-[12.5px] font-semibold text-zinc-700 hover:bg-emerald-50 hover:text-emerald-700"
                  >
                    <ReceiptText className="h-3.5 w-3.5" />
                    Bill Task
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMode("edit")}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-zinc-950 px-5 py-2 text-[13px] font-semibold text-white hover:bg-zinc-800"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit Task
                </button>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-zinc-700">
                Task Title
              </label>
              <textarea
                rows={3}
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-[14px] text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-[12px] font-semibold text-zinc-700">
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as TaskStatus)}
                  className="min-h-[44px] w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-[13px] text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none"
                >
                  <option value="todo">To Do</option>
                  <option value="in_progress">In Progress</option>
                  <option value="review">Review</option>
                  <option value="done">Done</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[12px] font-semibold text-zinc-700">
                  Priority
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  className="min-h-[44px] w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-[13px] text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-[12px] font-semibold text-zinc-700">
                  Due Date
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-[13px] text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-4">
              <button
                type="button"
                onClick={onDelete}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-4 py-2 text-[12.5px] font-semibold text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[40px] rounded-full border border-zinc-200 px-4 py-2 text-[13px] font-medium text-zinc-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[40px] rounded-full bg-zinc-950 px-5 py-2 text-[13px] font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function LinkDetailModal({
  link,
  initialMode,
  collectionName,
  collectionColor,
  onShowToast,
  onClose,
  onSave,
  onDelete,
}: {
  link: WorkspaceLink;
  initialMode: "view" | "edit";
  collectionName?: string;
  collectionColor?: string;
  onShowToast: (message: string) => void;
  onClose: () => void;
  onSave: (patch: { label: string; url: string }) => Promise<void>;
  onDelete: () => Promise<void>;
}) {
  const [mode, setMode] = useState<"view" | "edit">(initialMode);
  const [label, setLabel] = useState(link.label);
  const [url, setUrl] = useState(link.url);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  const favicon = getFaviconUrl(link.url);

  const handleCopyUrl = () => {
    navigator.clipboard?.writeText(link.url).catch(() => {});
    setCopied(true);
    onShowToast("Copied link URL");
    setTimeout(() => setCopied(false), 1500);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!label.trim() || !url.trim()) return;
    setSaving(true);
    try {
      await onSave({ label: label.trim(), url: url.trim() });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="animate-overlay-in fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/45 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-scale-in w-full max-w-lg rounded-t-3xl border border-zinc-200 bg-white p-6 shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-zinc-100 pb-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            {favicon ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={favicon}
                alt=""
                width={22}
                height={22}
                className="h-5.5 w-5.5 shrink-0 rounded-sm object-contain"
              />
            ) : (
              <Link2 className="h-4 w-4 shrink-0 text-zinc-500" />
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[17px] font-bold text-zinc-950">
                  {mode === "view" ? "Link Details" : "Edit Link"}
                </h2>
                {collectionName && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-zinc-600">
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: collectionColor ?? "#09090B" }}
                    />
                    {collectionName}
                  </span>
                )}
              </div>
              {link.createdAt ? (
                <p className="mt-0.5 font-mono text-[11px] text-zinc-400">
                  Saved {formatShortDate(link.createdAt)}
                </p>
              ) : null}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <div className="inline-flex rounded-full border border-zinc-200 bg-zinc-100/80 p-0.5">
              <button
                type="button"
                onClick={() => setMode("view")}
                className={`rounded-full px-3 py-1 text-[11.5px] font-semibold ${
                  mode === "view"
                    ? "bg-zinc-950 text-white"
                    : "text-zinc-600 hover:text-zinc-950"
                }`}
              >
                View
              </button>
              <button
                type="button"
                onClick={() => setMode("edit")}
                className={`rounded-full px-3 py-1 text-[11.5px] font-semibold ${
                  mode === "edit"
                    ? "bg-zinc-950 text-white"
                    : "text-zinc-600 hover:text-zinc-950"
                }`}
              >
                Edit
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {mode === "view" ? (
          <div className="mt-4 space-y-3.5">
            <div>
              <div className="font-mono text-[10px] font-semibold text-zinc-400 uppercase">
                Label
              </div>
              <p className="mt-1 break-words text-[16px] font-bold text-zinc-950">
                {link.label}
              </p>
            </div>

            <div className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-3.5">
              <div className="font-mono text-[10px] font-semibold text-zinc-400 uppercase">
                URL
              </div>
              <div className="mt-1 flex items-center justify-between gap-2">
                <a
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-w-0 items-center gap-1.5 break-all font-mono text-[12.5px] text-blue-600 hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  <span>{link.url}</span>
                </a>
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="shrink-0 rounded-lg p-2 text-zinc-500 hover:bg-white hover:text-zinc-950"
                  title="Copy URL"
                >
                  {copied ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-4">
              <button
                type="button"
                onClick={onDelete}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-4 py-2 text-[12.5px] font-semibold text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-4 py-2 text-[13px] font-semibold text-zinc-800 hover:bg-zinc-50"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open
                </a>
                <button
                  type="button"
                  onClick={() => setMode("edit")}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-zinc-950 px-5 py-2 text-[13px] font-semibold text-white hover:bg-zinc-800"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit Link
                </button>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-zinc-700">
                Label
              </label>
              <input
                type="text"
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                className="min-h-[44px] w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-[13.5px] text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[12px] font-semibold text-zinc-700">
                URL
              </label>
              <input
                type="text"
                required
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://..."
                className="min-h-[44px] w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 font-mono text-[13px] text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-4">
              <button
                type="button"
                onClick={onDelete}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-4 py-2 text-[12.5px] font-semibold text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[40px] rounded-full border border-zinc-200 px-4 py-2 text-[13px] font-medium text-zinc-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[40px] rounded-full bg-zinc-950 px-5 py-2 text-[13px] font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function NewCollectionModal({
  onClose,
  onSubmit,
}: {
  onClose: () => void;
  onSubmit: (payload: {
    name: string;
    description: string;
    color: string;
    kind: CollectionKind;
  }) => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [kind, setKind] = useState<CollectionKind>("client");
  const [color, setColor] = useState(COLOR_PRESETS[1]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSubmit({ name: name.trim(), description: description.trim(), color, kind });
  };

  return (
    <div
      className="animate-overlay-in fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/40 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-scale-in w-full max-w-md rounded-t-3xl border border-zinc-200 bg-white p-6 shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between">
          <div>
            <h2 className="text-[18px] font-bold text-zinc-950">
              New Collection
            </h2>
            <p className="mt-0.5 text-[13px] text-zinc-500">
              Create a dedicated space for a client or internal project.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-[12.5px] font-semibold text-zinc-700">
              Type
            </label>
            <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-zinc-200/80 bg-zinc-100/80 p-1">
              {(["client", "internal", "custom"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKind(k)}
                  className={`rounded-lg py-2 text-[13px] font-medium ${
                    kind === k
                      ? "bg-zinc-950 text-white shadow-sm"
                      : "text-zinc-600"
                  }`}
                >
                  {KIND_LABELS[k]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[12.5px] font-semibold text-zinc-700">
              Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Acme Corp, Q1 Marketing"
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-[14px] text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[12.5px] font-semibold text-zinc-700">
              Description
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short description..."
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-[14px] text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[12.5px] font-semibold text-zinc-700">
              Color Accent
            </label>
            <div className="flex items-center gap-2">
              {COLOR_PRESETS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`h-7 w-7 rounded-full transition-transform ${
                    color === c ? "scale-110 ring-2 ring-zinc-950 ring-offset-2" : ""
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-zinc-200 px-4 py-2 text-[13px] font-medium text-zinc-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-full bg-zinc-950 px-5 py-2 text-[13px] font-semibold text-white"
            >
              <FolderKanban className="h-4 w-4" />
              Create
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
