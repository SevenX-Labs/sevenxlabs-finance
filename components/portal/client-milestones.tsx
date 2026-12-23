"use client";

import { useState, type FormEvent } from "react";
import { ChevronDown, ChevronUp, GripVertical, Trash2 } from "lucide-react";
import {
  adminUrl,
  field,
  Placeholder,
  primary,
  useAction,
  useLoad,
  type TabProps,
} from "@/components/portal/shared";
import { smallButton } from "@/components/settings/ui";
import { LIMITS, type MilestoneStatus } from "@/lib/portal";
import { send } from "@/lib/portal-client";

interface Milestone {
  id: string;
  title: string;
  status: MilestoneStatus;
  dueDate: string | null;
}

const STATUS_OPTIONS = (
  <>
    <option value="upcoming">Upcoming</option>
    <option value="in_progress">In progress</option>
    <option value="done">Done</option>
  </>
);

export function ClientMilestones({ portal, notify }: TabProps) {
  const url = adminUrl(portal.id, "/milestones");
  const { data, error, reload } = useLoad<Milestone[]>(url);
  const { busy, run } = useAction(notify);
  const [dragging, setDragging] = useState<string | null>(null);

  const change = async (method: "POST" | "PATCH" | "DELETE", body: object) => {
    const ok = await run(() => send(url, method, body), "Saved");
    reload();
    return ok;
  };
  const add = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const element = e.currentTarget;
    if (await change("POST", Object.fromEntries(new FormData(element)))) element.reset();
  };
  const move = (id: string, to: number) => {
    if (!data || to < 0 || to >= data.length) return;
    const order = data.map((m) => m.id).filter((other) => other !== id);
    order.splice(to, 0, id);
    void change("PATCH", { order });
  };

  if (!data) return <Placeholder error={error}>Loading…</Placeholder>;
  return (
    <div className="space-y-4">
      <form
        onSubmit={add}
        className="grid gap-2 rounded-2xl border border-zinc-200 bg-white p-4 sm:grid-cols-[1fr_auto_auto_auto]"
      >
        <input
          name="title"
          required
          maxLength={LIMITS.title}
          aria-label="New milestone"
          placeholder="New milestone"
          className={field}
        />
        <select name="status" aria-label="Status" className={field}>
          {STATUS_OPTIONS}
        </select>
        <input name="dueDate" type="date" aria-label="Due date" className={field} />
        <button type="submit" disabled={busy} className={primary}>
          Add
        </button>
      </form>

      {data.length === 0 ? (
        <Placeholder>No milestones yet.</Placeholder>
      ) : (
        <ul className="space-y-2">
          {data.map((m, i) => (
            <li
              key={m.id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragging && dragging !== m.id) move(dragging, i);
                setDragging(null);
              }}
              className={`grid grid-cols-[auto_1fr_auto] items-center gap-2 rounded-2xl border border-zinc-200 bg-white p-3 sm:grid-cols-[auto_1fr_auto_auto_auto] ${
                dragging === m.id ? "opacity-50" : ""
              }`}
            >
              <span
                draggable
                title="Drag to reorder"
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", m.id);
                  setDragging(m.id);
                }}
                onDragEnd={() => setDragging(null)}
                className="cursor-grab p-1 text-zinc-400"
              >
                <GripVertical className="h-4 w-4" />
              </span>
              <input
                key={m.title}
                defaultValue={m.title}
                maxLength={LIMITS.title}
                aria-label="Title"
                onBlur={(e) => {
                  const title = e.target.value.trim();
                  if (!title) e.target.value = m.title;
                  else if (title !== m.title) void change("PATCH", { milestoneId: m.id, title });
                }}
                className={field}
              />
              {/* Buttons too: dragging does not work on phones or by keyboard */}
              <span className="flex sm:order-last">
                <IconButton label={`Move ${m.title} up`} disabled={busy || i === 0} onClick={() => move(m.id, i - 1)}>
                  <ChevronUp className="h-4 w-4" />
                </IconButton>
                <IconButton
                  label={`Move ${m.title} down`}
                  disabled={busy || i === data.length - 1}
                  onClick={() => move(m.id, i + 1)}
                >
                  <ChevronDown className="h-4 w-4" />
                </IconButton>
                <IconButton
                  label={`Delete ${m.title}`}
                  disabled={busy}
                  onClick={() => void change("DELETE", { milestoneId: m.id })}
                >
                  <Trash2 className="h-4 w-4" />
                </IconButton>
              </span>
              <div className="col-span-3 grid grid-cols-2 gap-2 sm:col-span-2">
                <select
                  value={m.status}
                  aria-label={`Status of ${m.title}`}
                  onChange={(e) =>
                    void change("PATCH", { milestoneId: m.id, status: e.target.value })
                  }
                  className={field}
                >
                  {STATUS_OPTIONS}
                </select>
                <input
                  type="date"
                  key={m.dueDate}
                  defaultValue={m.dueDate?.slice(0, 10)}
                  aria-label={`Due date of ${m.title}`}
                  onBlur={(e) => {
                    if (e.target.value !== (m.dueDate?.slice(0, 10) ?? "")) {
                      void change("PATCH", { milestoneId: m.id, dueDate: e.target.value });
                    }
                  }}
                  className={field}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function IconButton({
  label,
  ...props
}: { label: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      {...props}
      className={`${smallButton} border-transparent bg-transparent px-2`}
    />
  );
}
