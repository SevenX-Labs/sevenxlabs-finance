"use client";

import { useState, type FormEvent } from "react";
import { Paperclip, Trash2 } from "lucide-react";
import {
  adminUrl,
  field,
  Item,
  Labelled,
  Placeholder,
  primary,
  Tag,
  useAction,
  useLoad,
  type TabProps,
} from "@/components/portal/shared";
import { dangerButton, smallButton } from "@/components/settings/ui";
import { FILE_ACCEPT, formatMoment, LIMITS } from "@/lib/portal";
import { send, uploadFile } from "@/lib/portal-client";

interface Deliverable {
  id: string;
  title: string;
  status: string;
  clientStatus: string;
  fileName: string | null;
  linkUrl: string;
  note: string;
  createdAt: string;
  feedback: { comment: string; feedbackType: string }[];
}

export function ClientDeliverables({ portal, notify }: TabProps) {
  const url = adminUrl(portal.id, "/deliverables");
  const { data, error, reload } = useLoad<{
    items: Deliverable[];
    doneTasks: { id: string; title: string }[];
  }>(url);
  const { busy, run } = useAction(notify);
  const [taskId, setTaskId] = useState("");
  const [removing, setRemoving] = useState<string | null>(null);

  /** Uploads the form's file, if there is one, then sends the rest. */
  const submit = async (
    e: FormEvent<HTMLFormElement>,
    method: "POST" | "PATCH",
    body: object,
    message: string
  ) => {
    e.preventDefault();
    const element = e.currentTarget;
    const form = new FormData(element);
    const file = form.get("file");
    const ok = await run(async () => {
      let attachment;
      if (file instanceof File && file.size > 0) {
        const uploaded = await uploadFile(adminUrl(portal.id, "/upload"), file);
        if (!uploaded.ok) return uploaded;
        attachment = uploaded.data;
      }
      return send(url, method, {
        title: form.get("title"),
        note: form.get("note"),
        linkUrl: form.get("linkUrl"),
        status: form.get("status") ?? "completed",
        ...body,
        attachment,
      });
    }, message);
    if (ok) {
      element.reset();
      setTaskId("");
      reload();
    }
  };
  const change = async (method: "PATCH" | "DELETE", body: object, message: string) => {
    if (await run(() => send(url, method, body), message)) {
      setRemoving(null);
      reload();
    }
  };

  if (!data) return <Placeholder error={error}>Loading…</Placeholder>;
  const fileInput = portal.uploadsEnabled && (
    <Labelled label="File (optional, up to 10 MB)">
      <input name="file" type="file" accept={FILE_ACCEPT} className={field} />
    </Labelled>
  );

  return (
    <div className="space-y-4">
      <form
        onSubmit={(e) => submit(e, "POST", { taskId }, "Shared with the client")}
        className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4"
      >
        <h3 className="text-[14px] font-semibold text-zinc-950">Share a deliverable</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <Labelled label="From a finished task">
            <select value={taskId} onChange={(e) => setTaskId(e.target.value)} className={field}>
              <option value="">None (type a title)</option>
              {data.doneTasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </Labelled>
          <Labelled label={taskId ? "Title (blank uses the task's)" : "Title"}>
            <input name="title" required={!taskId} maxLength={LIMITS.title} className={field} />
          </Labelled>
          <Labelled label="Status">
            <select name="status" defaultValue="completed" className={field}>
              <option value="completed">Completed</option>
              <option value="in_progress">In progress</option>
            </select>
          </Labelled>
          {fileInput}
          <Labelled label="Link (optional)">
            <input
              name="linkUrl"
              type="url"
              maxLength={500}
              placeholder="https://…"
              className={field}
            />
          </Labelled>
        </div>
        <Labelled label="Description (optional)">
          <textarea name="note" rows={2} maxLength={LIMITS.note} className={field} />
        </Labelled>
        {!portal.uploadsEnabled && (
          <p className="text-[12.5px] text-amber-700">
            To share files, set SUPABASE_SERVICE_ROLE_KEY on the server.
          </p>
        )}
        <button type="submit" disabled={busy} className={primary}>
          {busy ? "Working…" : "Share to portal"}
        </button>
      </form>

      {data.items.length === 0 ? (
        <Placeholder>Nothing shared yet.</Placeholder>
      ) : (
        <ul className="space-y-3">
          {data.items.map((d) => {
            const changes = d.clientStatus === "changes_requested";
            return (
              <Item key={d.id}>
                <div className="flex items-start justify-between gap-3">
                  <h3 className="min-w-0 font-semibold break-words text-zinc-950">{d.title}</h3>
                  {d.status === "in_progress" ? (
                    <Tag tone="blue">In progress</Tag>
                  ) : changes ? (
                    <Tag tone="red">Needs changes</Tag>
                  ) : d.clientStatus === "approved" ? (
                    <Tag tone="green">Approved</Tag>
                  ) : (
                    <Tag tone="amber">Pending review</Tag>
                  )}
                </div>
                <p className="text-[12.5px] text-zinc-500">Shared {formatMoment(d.createdAt)}</p>
                {d.fileName && (
                  <a
                    href={adminUrl(portal.id, `/file?deliverable=${d.id}`)}
                    className="inline-flex max-w-full items-center gap-1.5 font-medium text-zinc-900 underline-offset-2 hover:underline"
                  >
                    <Paperclip className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{d.fileName}</span>
                  </a>
                )}
                {d.linkUrl && (
                  <a
                    href={d.linkUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block truncate font-medium text-zinc-900 underline underline-offset-2"
                  >
                    {d.linkUrl}
                  </a>
                )}
                {d.note && <p className="break-words whitespace-pre-wrap">{d.note}</p>}
                {d.feedback[0]?.comment && (
                  <p className="rounded-xl bg-zinc-50 p-3 break-words whitespace-pre-wrap">
                    Client: “{d.feedback[0].comment}”
                  </p>
                )}
                {d.status === "in_progress" && (
                  <form
                    onSubmit={(e) =>
                      submit(e, "PATCH", { deliverableId: d.id }, "Shared as completed")
                    }
                    className="space-y-3"
                  >
                    {fileInput}
                    <button type="submit" disabled={busy} className={primary}>
                      Mark completed
                    </button>
                  </form>
                )}
                <div className="flex flex-wrap gap-2">
                  {changes && d.status === "completed" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        change("PATCH", { deliverableId: d.id, reopen: true }, "Reopened")
                      }
                      className={primary}
                    >
                      Reopen task
                    </button>
                  )}
                  {removing === d.id ? (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => change("DELETE", { deliverableId: d.id }, "Removed")}
                        className={dangerButton}
                      >
                        Remove from portal
                      </button>
                      <button
                        type="button"
                        onClick={() => setRemoving(null)}
                        className={smallButton}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Remove ${d.title}`}
                      onClick={() => setRemoving(d.id)}
                      className={smallButton}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </Item>
            );
          })}
        </ul>
      )}
    </div>
  );
}
