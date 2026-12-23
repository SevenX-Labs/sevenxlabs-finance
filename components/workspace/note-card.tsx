"use client";

import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import {
  Bold,
  Check,
  CheckSquare,
  Edit3,
  Heading2,
  List,
  ListOrdered,
  Plus,
  Square,
  Trash2,
  X,
} from "lucide-react";
import type { WorkspaceCollection, WorkspaceNote } from "@/types/workspace";

interface NoteWithMeta extends WorkspaceNote {
  collectionName?: string;
  collectionColor?: string;
}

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

function renderInlineBold(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={i} className="font-semibold text-zinc-950">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

/** Inserts formatting prefix/wrap into a textarea */
function applyToolbarFormat(
  el: HTMLTextAreaElement | null,
  value: string,
  setValue: (v: string) => void,
  kind: "bullet" | "checkbox" | "number" | "heading" | "bold"
) {
  if (!el) return;
  const start = el.selectionStart ?? value.length;
  const end = el.selectionEnd ?? value.length;

  if (kind === "bold") {
    const selected = value.slice(start, end) || "bold text";
    const next = `${value.slice(0, start)}**${selected}**${value.slice(end)}`;
    setValue(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + 2, start + 2 + selected.length);
    });
    return;
  }

  const prefix =
    kind === "bullet"
      ? "- "
      : kind === "checkbox"
        ? "- [ ] "
        : kind === "number"
          ? "1. "
          : "## ";

  const lineStart = value.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
  const before = value.slice(0, lineStart);
  const after = value.slice(lineStart);
  const next = `${before}${prefix}${after}`;
  setValue(next);
  requestAnimationFrame(() => {
    el.focus();
    const pos = start + prefix.length;
    el.setSelectionRange(pos, pos);
  });
}

/** Auto-continue bullets, checklists, or numbered lists on Enter */
function handleSmartEnter(
  e: KeyboardEvent<HTMLTextAreaElement>,
  value: string,
  setValue: (v: string) => void
) {
  if (e.key !== "Enter") return;
  const el = e.currentTarget;
  const start = el.selectionStart;
  const lineStart = value.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
  const currentLine = value.slice(lineStart, start);

  let continuation: string | null = null;
  if (/^- \[[ xX]\] /.test(currentLine)) {
    if (currentLine.replace(/^- \[[ xX]\] /, "").trim() === "") {
      // Exit list on empty item
      e.preventDefault();
      const next = `${value.slice(0, lineStart)}${value.slice(start)}`;
      setValue(next);
      return;
    }
    continuation = "\n- [ ] ";
  } else if (/^[-*] /.test(currentLine)) {
    if (currentLine.replace(/^[-*] /, "").trim() === "") {
      e.preventDefault();
      const next = `${value.slice(0, lineStart)}${value.slice(start)}`;
      setValue(next);
      return;
    }
    continuation = "\n- ";
  } else {
    const numMatch = currentLine.match(/^(\d+)\. (.*)$/);
    if (numMatch) {
      if (numMatch[2].trim() === "") {
        e.preventDefault();
        const next = `${value.slice(0, lineStart)}${value.slice(start)}`;
        setValue(next);
        return;
      }
      continuation = `\n${parseInt(numMatch[1], 10) + 1}. `;
    }
  }

  if (continuation) {
    e.preventDefault();
    const next = `${value.slice(0, start)}${continuation}${value.slice(el.selectionEnd)}`;
    setValue(next);
    requestAnimationFrame(() => {
      const pos = start + continuation!.length;
      el.setSelectionRange(pos, pos);
    });
  }
}

export function FormatToolbar({
  textareaRef,
  value,
  onChange,
}: {
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  value: string;
  onChange: (v: string) => void;
}) {
  const buttons: {
    id: "bullet" | "checkbox" | "number" | "heading" | "bold";
    label: string;
    icon: typeof List;
  }[] = [
    { id: "bullet", label: "Bullet", icon: List },
    { id: "checkbox", label: "Checklist", icon: CheckSquare },
    { id: "number", label: "Numbered", icon: ListOrdered },
    { id: "heading", label: "Heading", icon: Heading2 },
    { id: "bold", label: "Bold", icon: Bold },
  ];

  return (
    <div className="flex flex-wrap items-center gap-1 rounded-t-xl border border-b-0 border-zinc-200 bg-zinc-100/80 px-2 py-1.5">
      {buttons.map((btn) => {
        const Icon = btn.icon;
        return (
          <button
            key={btn.id}
            type="button"
            title={btn.label}
            onClick={() =>
              applyToolbarFormat(textareaRef.current, value, onChange, btn.id)
            }
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[12px] font-medium text-zinc-700 transition-colors hover:bg-white hover:text-zinc-950"
          >
            <Icon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{btn.label}</span>
          </button>
        );
      })}
      <span className="ml-auto hidden pr-1 text-[11px] text-zinc-400 md:inline">
        Enter continues list
      </span>
    </div>
  );
}

export function NoteContentRenderer({
  content,
  onToggleLine,
}: {
  content: string;
  onToggleLine?: (lineIndex: number) => void;
}) {
  const lines = content.split("\n");

  return (
    <div className="space-y-1.5 text-[13.5px] leading-relaxed text-zinc-700">
      {lines.map((rawLine, idx) => {
        const checkboxMatch = rawLine.match(/^- \[([ xX])\] (.*)$/);
        if (checkboxMatch) {
          const checked = checkboxMatch[1].toLowerCase() === "x";
          const label = checkboxMatch[2];
          return (
            <button
              key={idx}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleLine?.(idx);
              }}
              className="flex w-full items-start gap-2.5 rounded-lg px-1.5 py-1 text-left transition-colors hover:bg-zinc-100/80"
            >
              {checked ? (
                <CheckSquare className="mt-0.5 h-4.5 w-4.5 shrink-0 text-emerald-600" />
              ) : (
                <Square className="mt-0.5 h-4.5 w-4.5 shrink-0 text-zinc-400" />
              )}
              <span
                className={
                  checked ? "text-zinc-400 line-through" : "text-zinc-800"
                }
              >
                {renderInlineBold(label)}
              </span>
            </button>
          );
        }

        const bulletMatch = rawLine.match(/^[-*] (.*)$/);
        if (bulletMatch) {
          return (
            <div key={idx} className="flex items-start gap-2.5 pl-1">
              <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-zinc-700" />
              <span>{renderInlineBold(bulletMatch[1])}</span>
            </div>
          );
        }

        const numberMatch = rawLine.match(/^(\d+)\. (.*)$/);
        if (numberMatch) {
          return (
            <div key={idx} className="flex items-start gap-2 pl-1">
              <span className="min-w-[18px] font-mono text-[12.5px] font-semibold text-zinc-500">
                {numberMatch[1]}.
              </span>
              <span>{renderInlineBold(numberMatch[2])}</span>
            </div>
          );
        }

        if (rawLine.startsWith("## ")) {
          return (
            <h4
              key={idx}
              className="pt-1 text-[14.5px] font-bold text-zinc-950"
            >
              {rawLine.slice(3)}
            </h4>
          );
        }

        if (rawLine.trim() === "") {
          return <div key={idx} className="h-1.5" />;
        }

        return <p key={idx}>{renderInlineBold(rawLine)}</p>;
      })}
    </div>
  );
}

export function NoteEditorForm({
  collections,
  fixedCollectionId,
  onSave,
}: {
  collections?: WorkspaceCollection[];
  fixedCollectionId?: string;
  onSave: (payload: {
    collectionId: string;
    title: string;
    content: string;
    noteDate: string;
  }) => Promise<boolean>;
}) {
  const [targetCol, setTargetCol] = useState(
    fixedCollectionId ?? collections?.[0]?.id ?? ""
  );
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [noteDate, setNoteDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [saving, setSaving] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const activeColId =
    fixedCollectionId ?? (targetCol || collections?.[0]?.id || "");

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeColId || !title.trim()) return;
    setSaving(true);
    try {
      const ok = await onSave({
        collectionId: activeColId,
        title: title.trim(),
        content,
        noteDate,
      });
      if (ok) {
        setTitle("");
        setContent("");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div
        className={`grid grid-cols-1 gap-2.5 ${
          fixedCollectionId
            ? "sm:grid-cols-[1fr_160px]"
            : "sm:grid-cols-[170px_1fr_150px]"
        }`}
      >
        {!fixedCollectionId && collections && (
          <select
            value={activeColId}
            onChange={(e) => setTargetCol(e.target.value)}
            className="min-h-[44px] rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-[13px] font-medium text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none"
          >
            {collections.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Note / meeting title..."
          className="min-h-[44px] rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-[13.5px] text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:bg-white focus:outline-none"
        />
        <input
          type="date"
          value={noteDate}
          onChange={(e) => setNoteDate(e.target.value)}
          className="min-h-[44px] rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-[13px] text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none"
        />
      </div>

      <div>
        <FormatToolbar
          textareaRef={textareaRef}
          value={content}
          onChange={setContent}
        />
        <textarea
          ref={textareaRef}
          rows={4}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          onKeyDown={(e) => handleSmartEnter(e, content, setContent)}
          placeholder={"Use Bullet or Checklist buttons above, or type:\n- Bullet point\n- [ ] Todo item"}
          className="w-full rounded-b-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-[13.5px] leading-relaxed text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:bg-white focus:outline-none"
        />
      </div>

      <button
        type="submit"
        disabled={saving}
        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-zinc-950 px-5 py-2 text-[13px] font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
      >
        <Plus className="h-4 w-4" />
        {saving ? "Saving..." : "Save Note"}
      </button>
    </form>
  );
}

export function NoteCard({
  note,
  showCollectionBadge,
  onUpdate,
  onDelete,
}: {
  note: NoteWithMeta;
  showCollectionBadge?: boolean;
  onUpdate: (
    noteId: string,
    collectionId: string,
    patch: { title: string; content: string; noteDate: string }
  ) => Promise<boolean>;
  onDelete: (collectionId: string, noteId: string) => Promise<void>;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(note.title);
  const [editContent, setEditContent] = useState(note.content);
  const [editDate, setEditDate] = useState(note.noteDate.slice(0, 10));
  const [saving, setSaving] = useState(false);
  const editTextareaRef = useRef<HTMLTextAreaElement>(null);

  const toggleChecklistLine = async (lineIndex: number) => {
    const lines = note.content.split("\n");
    const line = lines[lineIndex];
    if (!line) return;
    if (/^- \[ \] /.test(line)) {
      lines[lineIndex] = line.replace(/^- \[ \] /, "- [x] ");
    } else if (/^- \[[xX]\] /.test(line)) {
      lines[lineIndex] = line.replace(/^- \[[xX]\] /, "- [ ] ");
    } else {
      return;
    }
    const nextContent = lines.join("\n");
    await onUpdate(note.id, note.collectionId, {
      title: note.title,
      content: nextContent,
      noteDate: note.noteDate.slice(0, 10),
    });
  };

  const handleOpenEdit = () => {
    setEditTitle(note.title);
    setEditContent(note.content);
    setEditDate(note.noteDate.slice(0, 10));
    setEditing(true);
    setModalOpen(true);
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editTitle.trim()) return;
    setSaving(true);
    try {
      const ok = await onUpdate(note.id, note.collectionId, {
        title: editTitle.trim(),
        content: editContent,
        noteDate: editDate,
      });
      if (ok) setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const checkboxMatches = note.content.match(/^- \[[ xX]\] /gm) ?? [];
  const checkedMatches = note.content.match(/^- \[[xX]\] /gm) ?? [];

  return (
    <>
      <div
        onClick={() => {
          setEditing(false);
          setModalOpen(true);
        }}
        className="group cursor-pointer rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4 transition-all hover:border-zinc-300 hover:bg-white hover:shadow-xs"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              {showCollectionBadge && note.collectionName && (
                <span className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-2 py-0.5 font-mono text-[10.5px] font-semibold text-zinc-600">
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: note.collectionColor ?? "#09090B" }}
                  />
                  {note.collectionName}
                </span>
              )}
              <span className="font-mono text-[11.5px] text-zinc-500">
                {formatShortDate(note.noteDate)}
              </span>
              {checkboxMatches.length > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-emerald-700">
                  <CheckSquare className="h-3 w-3" />
                  {checkedMatches.length}/{checkboxMatches.length}
                </span>
              )}
            </div>
            <h3 className="mt-1 text-[15px] font-semibold text-zinc-950">
              {note.title}
            </h3>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleOpenEdit();
              }}
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
              aria-label="Edit note"
            >
              <Edit3 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void onDelete(note.collectionId, note.id);
              }}
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
              aria-label="Delete note"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {note.content ? (
          <div className="mt-2.5 max-h-40 overflow-hidden">
            <NoteContentRenderer
              content={note.content}
              onToggleLine={toggleChecklistLine}
            />
          </div>
        ) : null}

        <div className="mt-2.5 text-[11.5px] font-medium text-zinc-400 group-hover:text-zinc-600">
          Click to view or edit full note
        </div>
      </div>

      {/* View / Edit Modal */}
      {modalOpen && (
        <div
          className="animate-overlay-in fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/45 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => {
            setModalOpen(false);
            setEditing(false);
          }}
        >
          <div
            className="animate-scale-in max-h-[90vh] w-full overflow-y-auto rounded-t-3xl border border-zinc-200 bg-white p-5 shadow-2xl sm:max-w-2xl sm:rounded-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            {editing ? (
              <form onSubmit={handleSaveEdit} className="space-y-4">
                <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
                  <h2 className="text-[17px] font-bold text-zinc-950">
                    Edit Note
                  </h2>
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_160px]">
                  <input
                    type="text"
                    required
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="min-h-[44px] rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-[14px] font-semibold text-zinc-950 focus:border-zinc-500 focus:bg-white focus:outline-none"
                  />
                  <input
                    type="date"
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="min-h-[44px] rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-[13px] text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <FormatToolbar
                    textareaRef={editTextareaRef}
                    value={editContent}
                    onChange={setEditContent}
                  />
                  <textarea
                    ref={editTextareaRef}
                    rows={10}
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                    onKeyDown={(e) =>
                      handleSmartEnter(e, editContent, setEditContent)
                    }
                    className="w-full rounded-b-xl border border-zinc-200 bg-zinc-50 px-3.5 py-3 text-[14px] leading-relaxed text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="rounded-full border border-zinc-200 px-4 py-2 text-[13px] font-medium text-zinc-600 hover:bg-zinc-100"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-full bg-zinc-950 px-5 py-2 text-[13px] font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                  >
                    <Check className="h-4 w-4" />
                    {saving ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </form>
            ) : (
              <div>
                <div className="flex items-start justify-between gap-3 border-b border-zinc-100 pb-3.5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      {showCollectionBadge && note.collectionName && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-zinc-600">
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{
                              backgroundColor:
                                note.collectionColor ?? "#09090B",
                            }}
                          />
                          {note.collectionName}
                        </span>
                      )}
                      <span className="font-mono text-[12px] text-zinc-500">
                        {formatShortDate(note.noteDate)}
                      </span>
                    </div>
                    <h2 className="mt-1.5 text-[20px] font-bold text-zinc-950">
                      {note.title}
                    </h2>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleOpenEdit}
                      className="inline-flex items-center gap-1.5 rounded-full bg-zinc-950 px-4 py-1.5 text-[12.5px] font-semibold text-white hover:bg-zinc-800"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setModalOpen(false)}
                      className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4">
                  {note.content ? (
                    <NoteContentRenderer
                      content={note.content}
                      onToggleLine={toggleChecklistLine}
                    />
                  ) : (
                    <p className="text-[13.5px] text-zinc-400">
                      No content yet. Click Edit to add bullets or checklists.
                    </p>
                  )}
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-zinc-100 pt-3.5">
                  <button
                    type="button"
                    onClick={() => {
                      void onDelete(note.collectionId, note.id);
                      setModalOpen(false);
                    }}
                    className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-rose-600 hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Note
                  </button>
                  <button
                    type="button"
                    onClick={handleOpenEdit}
                    className="text-[12.5px] font-semibold text-zinc-700 hover:text-zinc-950"
                  >
                    Switch to Edit Mode
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
