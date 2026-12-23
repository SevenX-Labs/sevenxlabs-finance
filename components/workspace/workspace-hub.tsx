"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Circle,
  Clock,
  ExternalLink,
  FolderKanban,
  LayoutGrid,
  Link2,
  List,
  NotebookPen,
  Plus,
  ReceiptText,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import type {
  CollectionKind,
  TaskPriority,
  TaskStatus,
  WorkspaceCollection,
  WorkspaceSecret,
  WorkspaceSectionId,
  WorkspaceTask,
} from "@/types/workspace";
import { Card } from "@/components/ui/card";
import { VaultSection } from "@/components/workspace/vault-section";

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
  high: "bg-rose-50 text-rose-700 border-rose-200/80",
  medium: "bg-amber-50 text-amber-700 border-amber-200/80",
  low: "bg-zinc-100 text-zinc-600 border-zinc-200/80",
};

const STATUS_NEXT: Record<TaskStatus, TaskStatus> = {
  todo: "in_progress",
  in_progress: "done",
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
    label: "Doing",
    badge: "bg-blue-50 text-blue-700 border-blue-200/80",
  },
  done: {
    label: "Done",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  },
};

function formatShortDate(iso?: string | null): string {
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

function getFaviconUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(parsed.hostname)}&sz=32`;
  } catch {
    return null;
  }
}

function isTaskOverdue(task: WorkspaceTask): boolean {
  if (task.status === "done" || !task.dueDate) return false;
  return new Date(task.dueDate).getTime() < Date.now() - 86400000;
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
    "tasks" | "notes" | "links" | "vault"
  >("tasks");
  const [showNewCol, setShowNewCol] = useState(false);

  // Task quick add state
  const [taskTitle, setTaskTitle] = useState("");
  const [taskPriority, setTaskPriority] = useState<TaskPriority>("medium");
  const [taskDue, setTaskDue] = useState("");
  const [taskTargetCol, setTaskTargetCol] = useState("");
  const [taskFilter, setTaskFilter] = useState<"all" | TaskStatus>("all");
  const [taskViewMode, setTaskViewMode] = useState<"list" | "kanban">("list");
  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null);
  const [collectionSearch, setCollectionSearch] = useState("");
  const [noteSearch, setNoteSearch] = useState("");

  // Note quick add state
  const [noteTitle, setNoteTitle] = useState("");
  const [noteContent, setNoteContent] = useState("");
  const [noteDate, setNoteDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [noteTargetCol, setNoteTargetCol] = useState("");

  // Link quick add state
  const [linkLabel, setLinkLabel] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkTargetCol, setLinkTargetCol] = useState("");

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
            setNoteTargetCol((prev) => prev || data[0].id);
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
              tasks: c.tasks.map((t) => (t.id === updated.id ? updated : t)),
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

  const handleAddNote = async (e: FormEvent, colId: string) => {
    e.preventDefault();
    if (!colId || !noteTitle.trim()) return;
    const res = await fetch("/api/workspace/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        collectionId: colId,
        title: noteTitle.trim(),
        content: noteContent.trim(),
        noteDate,
      }),
    });
    if (!res.ok) {
      onShowToast("Failed to save note");
      return;
    }
    const created = await res.json();
    setCollections((prev) =>
      prev.map((c) =>
        c.id === colId ? { ...c, notes: [created, ...c.notes] } : c
      )
    );
    setNoteTitle("");
    setNoteContent("");
    onShowToast("Note saved");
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
              label: `Vault (${(col.secrets ?? []).length})`,
            },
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
                      <div className="min-w-0">
                        <div
                          className={`truncate text-[14px] font-medium ${
                            task.status === "done"
                              ? "text-zinc-400 line-through"
                              : "text-zinc-900"
                          }`}
                        >
                          {task.title}
                        </div>
                        {task.dueDate ? (
                          <div className="mt-0.5 flex items-center gap-1 font-mono text-[11px] text-zinc-500">
                            <Calendar className="h-3 w-3" />
                            Due {formatShortDate(task.dueDate)}
                          </div>
                        ) : null}
                      </div>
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
          <Card className="p-5 sm:p-6">
            <form
              onSubmit={(e) => handleAddNote(e, col.id)}
              className="space-y-3"
            >
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_160px]">
                <input
                  type="text"
                  required
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder="Note / meeting title (e.g. Monthly Sync Call)"
                  className="rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-[13.5px] text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:bg-white focus:outline-none"
                />
                <input
                  type="date"
                  value={noteDate}
                  onChange={(e) => setNoteDate(e.target.value)}
                  className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-[13px] text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none"
                />
              </div>
              <textarea
                rows={3}
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Write meeting notes, client feedback, or action items..."
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-[13.5px] text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-full bg-zinc-950 px-5 py-2 text-[13px] font-semibold text-white hover:bg-zinc-800"
              >
                <Plus className="h-4 w-4" />
                Save Note
              </button>
            </form>

            <div className="mt-5 space-y-3">
              {col.notes.map((note) => (
                <div
                  key={note.id}
                  className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-[15px] font-semibold text-zinc-950">
                        {note.title}
                      </h3>
                      <div className="mt-0.5 font-mono text-[11.5px] text-zinc-500">
                        {formatShortDate(note.noteDate)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteNote(col.id, note.id)}
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label="Delete note"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {note.content ? (
                    <p className="mt-2.5 whitespace-pre-wrap text-[13.5px] leading-relaxed text-zinc-700">
                      {note.content}
                    </p>
                  ) : null}
                </div>
              ))}
              {col.notes.length === 0 && (
                <p className="py-8 text-center text-[13.5px] text-zinc-500">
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
                  <button
                    type="button"
                    onClick={() => handleDeleteLink(col.id, link.id)}
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="Delete link"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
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
          <VaultSection
            items={col.secrets ?? []}
            fixedCollectionId={col.id}
            fixedCollectionName={col.name}
            onAddSecret={handleAddSecret}
            onDeleteSecret={handleDeleteSecret}
            onShowToast={onShowToast}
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

        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleCols.map((col) => {
            const openTasks = col.tasks.filter((t) => t.status !== "done").length;
            return (
              <Card
                key={col.id}
                hover
                onClick={() => {
                  setSelectedId(col.id);
                  setDetailTab("tasks");
                }}
                className="group relative flex w-full flex-col justify-between overflow-hidden p-5 hover:-translate-y-0.5"
              >
                <div
                  className="absolute inset-x-0 top-0 h-1"
                  style={{ backgroundColor: col.color }}
                />
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: col.color }}
                      />
                      <h2 className="text-[17px] font-bold text-zinc-950">
                        {col.name}
                      </h2>
                    </div>
                    <span className="rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-zinc-600">
                      {KIND_LABELS[col.kind]}
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-[13px] text-zinc-500">
                    {col.description || "Tasks, meeting notes & links"}
                  </p>
                </div>

                <div className="mt-5 grid grid-cols-4 gap-2 border-t border-zinc-100 pt-3.5 text-[11.5px] font-medium text-zinc-600">
                  <div className="flex items-center gap-1">
                    <CheckSquare className="h-3.5 w-3.5 text-zinc-400" />
                    <span>{openTasks}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <NotebookPen className="h-3.5 w-3.5 text-zinc-400" />
                    <span>{col.notes.length}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Link2 className="h-3.5 w-3.5 text-zinc-400" />
                    <span>{col.links.length}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                    <span>{(col.secrets ?? []).length}</span>
                  </div>
                </div>
              </Card>
            );
          })}
        </section>

        {showNewCol && (
          <NewCollectionModal
            onClose={() => setShowNewCol(false)}
            onSubmit={handleCreateCollection}
          />
        )}
      </div>
    );
  }

  // ALL TASKS view (List + Kanban Drag-and-Drop)
  if (activeSection === "tasks") {
    const doneCount = allTasks.filter((t) => t.status === "done").length;
    const visibleTasks = allTasks.filter((t) =>
      taskFilter === "all" ? true : t.status === taskFilter
    );
    const kanbanColumns: { id: TaskStatus; label: string; dot: string }[] = [
      { id: "todo", label: "To Do", dot: "bg-zinc-400" },
      { id: "in_progress", label: "Doing", dot: "bg-blue-500" },
      { id: "done", label: "Done", dot: "bg-emerald-500" },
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

          {taskViewMode === "kanban" ? (
            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
              {kanbanColumns.map((col) => {
                const colTasks = allTasks.filter((t) => t.status === col.id);
                return (
                  <div
                    key={col.id}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (draggingTaskId) {
                        void handleMoveTaskStatus(draggingTaskId, col.id);
                        setDraggingTaskId(null);
                      }
                    }}
                    className="flex min-h-[220px] flex-col rounded-2xl border border-zinc-200/80 bg-zinc-50/70 p-3.5"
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
                            onDragEnd={() => setDraggingTaskId(null)}
                            className={`cursor-grab rounded-xl border bg-white p-3.5 shadow-xs transition-all active:cursor-grabbing ${
                              overdue
                                ? "border-rose-200 ring-1 ring-rose-100"
                                : "border-zinc-200/80 hover:border-zinc-300"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span
                                className={`text-[13.5px] font-semibold ${
                                  task.status === "done"
                                    ? "text-zinc-400 line-through"
                                    : "text-zinc-900"
                                }`}
                              >
                                {task.title}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  handleDeleteTask(task.collectionId, task.id)
                                }
                                className="shrink-0 rounded p-1 text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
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
                        <p className="py-8 text-center text-[12px] text-zinc-400">
                          Drop a task here
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <>
              <div className="mt-4 inline-flex items-center rounded-full border border-zinc-200/80 bg-zinc-100/80 p-1">
                {(
                  [
                    { id: "all", label: `All (${allTasks.length})` },
                    { id: "todo", label: "To Do" },
                    { id: "in_progress", label: "Doing" },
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
                        <div className="min-w-0">
                          <div
                            className={`truncate text-[14px] font-medium ${
                              task.status === "done"
                                ? "text-zinc-400 line-through"
                                : "text-zinc-900"
                            }`}
                          >
                            {task.title}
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
                        </div>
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
                            handleDeleteTask(task.collectionId, task.id)
                          }
                          className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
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
          <form
            onSubmit={(e) => handleAddNote(e, noteTargetCol)}
            className="space-y-3"
          >
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[170px_1fr_150px]">
              <select
                value={noteTargetCol}
                onChange={(e) => setNoteTargetCol(e.target.value)}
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
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                placeholder="Note title..."
                className="min-h-[44px] rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-[13.5px] text-zinc-900"
              />
              <input
                type="date"
                value={noteDate}
                onChange={(e) => setNoteDate(e.target.value)}
                className="min-h-[44px] rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-[13px] text-zinc-900"
              />
            </div>
            <textarea
              rows={2}
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder="Write summary, decisions, or next steps..."
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-[13.5px] text-zinc-900"
            />
            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-zinc-950 px-5 py-2 text-[13px] font-semibold text-white"
            >
              <Plus className="h-4 w-4" />
              Save Note
            </button>
          </form>

          <div className="mt-5 space-y-3">
            {visibleNotes.map((note) => (
              <div
                key={note.id}
                className="rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: note.collectionColor }}
                      />
                      <span className="font-mono text-[11px] font-semibold text-zinc-500">
                        {note.collectionName} · {formatShortDate(note.noteDate)}
                      </span>
                    </div>
                    <h3 className="mt-1 text-[15px] font-semibold text-zinc-950">
                      {note.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteNote(note.collectionId, note.id)}
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                {note.content ? (
                  <p className="mt-2 whitespace-pre-wrap text-[13.5px] text-zinc-700">
                    {note.content}
                  </p>
                ) : null}
              </div>
            ))}
            {allNotes.length === 0 && (
              <p className="py-8 text-center text-[13.5px] text-zinc-500">
                No meeting notes yet.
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

        <VaultSection
          items={allSecrets}
          collections={collections}
          onAddSecret={handleAddSecret}
          onDeleteSecret={handleDeleteSecret}
          onShowToast={onShowToast}
        />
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
                <button
                  type="button"
                  onClick={() => handleDeleteLink(link.collectionId, link.id)}
                  className="rounded-lg p-2 text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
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
