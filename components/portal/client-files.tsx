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
import {
  FILE_PURPOSE_IDS,
  FILE_PURPOSES,
  formatBytes,
  formatMoment,
  LIMITS,
  SHARED_FILE_ACCEPT,
  type FilePurpose,
  type SharedFile,
} from "@/lib/portal";
import { send, uploadFile } from "@/lib/portal-client";

export function ClientFiles({ portal, notify }: TabProps) {
  const url = adminUrl(portal.id, "/files");
  const { data, error, reload } = useLoad<SharedFile[]>(url);
  const { busy, run } = useAction(notify);
  const [removing, setRemoving] = useState<string | null>(null);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const element = e.currentTarget;
    const form = new FormData(element);
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) return;
    const ok = await run(async () => {
      const uploaded = await uploadFile(adminUrl(portal.id, "/upload"), file, "files");
      if (!uploaded.ok) return uploaded;
      return send(url, "POST", {
        attachment: uploaded.data,
        title: form.get("title"),
        purpose: form.get("purpose"),
        note: form.get("note"),
      });
    }, "Shared with the client");
    if (ok) {
      element.reset();
      reload();
    }
  };
  const remove = async (fileId: string) => {
    if (await run(() => send(url, "DELETE", { fileId }), "File deleted")) {
      setRemoving(null);
      reload();
    }
  };

  if (!data) return <Placeholder error={error}>Loading…</Placeholder>;
  return (
    <div className="space-y-4">
      {!portal.showFiles && (
        <p className="text-[13px] text-amber-700">
          Files are hidden on this portal. Turn on “Show files and downloads” in Settings.
        </p>
      )}
      {portal.uploadsEnabled ? (
        <form
          onSubmit={submit}
          className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4"
        >
          <h3 className="text-[14px] font-semibold text-zinc-950">Share a file</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <Labelled label="File (up to 10 MB)">
              <input name="file" type="file" required accept={SHARED_FILE_ACCEPT} className={field} />
            </Labelled>
            <Labelled label="Name (blank uses the file's)">
              <input name="title" maxLength={150} className={field} />
            </Labelled>
            <Labelled label="Purpose">
              <select name="purpose" defaultValue="other" className={field}>
                {FILE_PURPOSE_IDS.map((id) => (
                  <option key={id} value={id}>
                    {FILE_PURPOSES[id]}
                  </option>
                ))}
              </select>
            </Labelled>
            <Labelled label="Note (optional)">
              <input name="note" maxLength={LIMITS.note} className={field} />
            </Labelled>
          </div>
          <button type="submit" disabled={busy} className={primary}>
            {busy ? "Working…" : "Share file"}
          </button>
        </form>
      ) : (
        <p className="text-[12.5px] text-amber-700">
          To share files, set SUPABASE_SERVICE_ROLE_KEY on the server.
        </p>
      )}
      {data.length === 0 ? (
        <Placeholder>No files yet.</Placeholder>
      ) : (
        <ul className="space-y-3">
          {data.map((f) => (
            <Item key={f.id}>
              <div className="flex items-start justify-between gap-3">
                <a
                  href={adminUrl(portal.id, `/file?shared=${f.id}`)}
                  className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-zinc-950 underline-offset-2 hover:underline"
                >
                  <Paperclip className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{f.fileName}</span>
                </a>
                <Tag tone={f.uploadedBy === "client" ? "blue" : "gray"}>
                  {f.uploadedBy === "client" ? "From client" : "Shared by you"}
                </Tag>
              </div>
              {f.note && <p className="break-words">{f.note}</p>}
              <p className="text-[12.5px] text-zinc-500">
                {FILE_PURPOSES[f.purpose as FilePurpose]} · {formatBytes(f.fileSize)} · {formatMoment(f.createdAt)}
              </p>
              {removing === f.id ? (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => remove(f.id)}
                    className={dangerButton}
                  >
                    Delete for both of you
                  </button>
                  <button type="button" onClick={() => setRemoving(null)} className={smallButton}>
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  aria-label={`Delete ${f.fileName}`}
                  onClick={() => setRemoving(f.id)}
                  className={smallButton}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </Item>
          ))}
        </ul>
      )}
    </div>
  );
}
