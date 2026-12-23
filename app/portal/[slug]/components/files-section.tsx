"use client";

import { Download, FileText, Trash2, UploadCloud, X } from "lucide-react";
import { useState, type DragEvent, type FormEvent } from "react";
import {
  formatBytes,
  formatDay,
  LIMITS,
  SHARED_FILE_ACCEPT,
  type SharedFile,
} from "@/lib/portal";
import { send, uploadFile } from "@/lib/portal-client";
import { INPUT, PRIMARY, SECONDARY } from "../../styles";
import { usePortalAction, usePortalBase } from "./portal-provider";
import { Empty, ErrorText, Section } from "./section";

export function FilesSection({
  items,
  uploadsEnabled,
}: {
  items: SharedFile[];
  uploadsEnabled: boolean;
}) {
  const received = items.filter((f) => f.uploadedBy === "admin");
  const sent = items.filter((f) => f.uploadedBy === "client");
  return (
    <>
      <Section title="From SevenX Labs">
        <FileList items={received} empty="Files we share with you will appear here." />
      </Section>
      {(uploadsEnabled || sent.length > 0) && (
        <Section title="Your uploads">
          {uploadsEnabled && <Uploader />}
          <FileList items={sent} own />
        </Section>
      )}
    </>
  );
}

function Uploader() {
  const base = usePortalBase();
  const { busy, error, run } = usePortalAction();
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const [over, setOver] = useState(false);

  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    const dropped = e.dataTransfer.files[0];
    if (dropped) setFile(dropped);
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) return;
    const ok = await run(async () => {
      const uploaded = await uploadFile(`${base}/upload`, file, "files");
      if (!uploaded.ok) return uploaded;
      return send(`${base}/files`, "POST", { attachment: uploaded.data, note });
    });
    if (ok) {
      setFile(null);
      setNote("");
    }
  };

  return (
    <form onSubmit={submit} className="mb-4 space-y-3">
      {file ? (
        <>
          <div className="flex items-center gap-3 rounded-lg bg-gray-50 py-1 pr-1 pl-3">
            <FileText aria-hidden className="h-5 w-5 shrink-0 text-[#666666]" />
            <p className="min-w-0 flex-1 truncate font-medium">{file.name}</p>
            <span className="shrink-0 text-[12px] text-[#666666]">{formatBytes(file.size)}</span>
            <button
              type="button"
              aria-label="Choose a different file"
              disabled={busy}
              onClick={() => setFile(null)}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[#666666] hover:text-[#111111]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <input
            value={note}
            maxLength={LIMITS.note}
            onChange={(e) => setNote(e.target.value)}
            aria-label="Note (optional)"
            placeholder="Add a note (optional)"
            className={INPUT}
          />
          <button type="submit" disabled={busy} className={`${PRIMARY} w-full sm:w-auto`}>
            {busy ? "Uploading…" : "Upload file"}
          </button>
        </>
      ) : (
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={drop}
          className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-dashed p-6 text-center transition-colors has-focus-visible:ring-2 has-focus-visible:ring-blue-600 ${
            over ? "bg-blue-50" : "bg-gray-50 hover:bg-gray-100"
          }`}
        >
          <UploadCloud aria-hidden className="h-6 w-6 text-[#2563EB]" />
          <span className="font-medium">Drop a file here or tap to choose</span>
          <span className="text-[12px] text-[#666666]">
            Images, PDF, Office documents or zip, up to 10 MB
          </span>
          <input
            type="file"
            name="sharedFile"
            accept={SHARED_FILE_ACCEPT}
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="sr-only"
          />
        </label>
      )}
      <ErrorText>{error}</ErrorText>
    </form>
  );
}

function FileList({ items, own, empty }: { items: SharedFile[]; own?: boolean; empty?: string }) {
  if (items.length === 0) return empty ? <Empty>{empty}</Empty> : null;
  return (
    <ul className="divide-y divide-gray-200">
      {items.map((f) => (
        <FileRow key={f.id} file={f} own={own} />
      ))}
    </ul>
  );
}

function FileRow({ file, own }: { file: SharedFile; own?: boolean }) {
  const base = usePortalBase();
  const { busy, error, run } = usePortalAction();
  const [confirming, setConfirming] = useState(false);
  const icon =
    "flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[#666666] hover:bg-gray-50 hover:text-[#111111]";
  return (
    <li className="py-3 first:pt-0 last:pb-0">
      <div className="flex items-center gap-1">
        <div className="mr-2 min-w-0 flex-1">
          <p className="truncate font-medium">{file.fileName}</p>
          {file.note && <p className="break-words text-[#666666]">{file.note}</p>}
          <p className="text-[12px] text-[#666666]">
            {formatBytes(file.fileSize)} · {formatDay(file.createdAt)}
          </p>
        </div>
        <a
          href={`${base}/file?shared=${file.id}`}
          aria-label={`Download ${file.fileName}`}
          className={icon}
        >
          <Download className="h-4 w-4" />
        </a>
        {own && (
          <button
            type="button"
            aria-label={`Delete ${file.fileName}`}
            onClick={() => setConfirming(true)}
            className={icon}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>
      {confirming && (
        <div className="mt-2 flex gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              run(() => send(`${base}/files`, "DELETE", { fileId: file.id }))
            }
            className={`${SECONDARY} text-red-700`}
          >
            Delete file
          </button>
          <button type="button" onClick={() => setConfirming(false)} className={SECONDARY}>
            Cancel
          </button>
        </div>
      )}
      <ErrorText>{error}</ErrorText>
    </li>
  );
}
