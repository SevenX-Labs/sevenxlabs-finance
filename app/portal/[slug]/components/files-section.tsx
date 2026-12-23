"use client";

import { Download, Eye, FileText, Trash2, UploadCloud } from "lucide-react";
import { useState, type DragEvent, type FormEvent } from "react";
import {
  FILE_PURPOSE_IDS,
  FILE_PURPOSES,
  formatBytes,
  formatDay,
  LIMITS,
  SHARED_FILE_ACCEPT,
  type FilePurpose,
  type PortalData,
  type SharedFile,
} from "@/lib/portal";
import { send, uploadFile } from "@/lib/portal-client";
import { INPUT, PRIMARY, SECONDARY } from "../../styles";
import { DeliverablesSection } from "./deliverables-section";
import { usePortalAction, usePortalBase } from "./portal-provider";
import { Empty, ErrorText, Section } from "./section";

const OPENS_IN_BROWSER = /\.(png|jpe?g|webp|pdf)$/i;
type FilesTab = "deliverables" | "received" | "sent";

export function FilesSection({ data }: { data: PortalData }) {
  const { deliverables, files, uploadsEnabled } = data;
  const received = files?.filter((f) => f.uploadedBy === "admin");
  const sent = files?.filter((f) => f.uploadedBy === "client");
  const pending = deliverables?.filter(
    (d) => d.status === "completed" && d.clientStatus === "pending"
  ).length;
  const tabs: { id: FilesTab; label: string; count: number }[] = [
    ...(deliverables
      ? [{ id: "deliverables" as const, label: "Deliverables", count: pending ?? 0 }]
      : []),
    ...(received && sent
      ? [
          { id: "received" as const, label: "From SevenX Labs", count: 0 },
          { id: "sent" as const, label: "Your Uploads", count: sent.length },
        ]
      : []),
  ];
  const [chosen, setChosen] = useState<FilesTab>("deliverables");
  // The admin can hide a tab while it is open
  const tab = tabs.find((t) => t.id === chosen)?.id ?? tabs[0].id;

  return (
    <div className="space-y-4">
      <div
        role="group"
        aria-label="Which files"
        className="flex gap-1 rounded-xl bg-gray-100 p-1"
      >
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={tab === t.id}
            onClick={() => setChosen(t.id)}
            className={`min-h-11 min-w-0 flex-1 rounded-lg px-1.5 text-[13px] leading-tight font-medium sm:text-[14px] ${
              tab === t.id ? "bg-white shadow-sm" : "text-[#666666] hover:text-[#111111]"
            }`}
          >
            {t.label}
            {t.count > 0 && ` (${t.count})`}
            {t.id === "deliverables" && t.count > 0 && (
              <span className="sr-only"> pending review</span>
            )}
          </button>
        ))}
      </div>
      {tab === "deliverables" && deliverables && (
        <DeliverablesSection
          items={deliverables}
          allowFeedback={data.permissions.allowFeedback}
        />
      )}
      {tab === "received" && received && (
        <Section>
          <FileList items={received} empty="Files we share with you will appear here." />
        </Section>
      )}
      {tab === "sent" && sent && (
        <Section>
          <FileList items={sent} own empty="Your uploaded files will appear here." />
          {uploadsEnabled && <Uploader />}
        </Section>
      )}
    </div>
  );
}

function Uploader() {
  const base = usePortalBase();
  const { busy, error, run } = usePortalAction();
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [purpose, setPurpose] = useState<FilePurpose>("other");
  const [note, setNote] = useState("");
  const [over, setOver] = useState(false);

  const choose = (next: File | null | undefined) => {
    if (!next) return;
    setFile(next);
    setTitle(next.name.replace(/\.[^.]+$/, "").slice(0, 150));
  };
  const clear = () => {
    setFile(null);
    setTitle("");
    setPurpose("other");
    setNote("");
  };

  const drop = (e: DragEvent) => {
    e.preventDefault();
    setOver(false);
    choose(e.dataTransfer.files[0]);
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) return;
    const ok = await run(async () => {
      const uploaded = await uploadFile(`${base}/upload`, file, "files");
      if (!uploaded.ok) return uploaded;
      return send(`${base}/files`, "POST", {
        attachment: uploaded.data,
        title,
        purpose,
        note,
      });
    });
    if (ok) clear();
  };

  return (
    <form onSubmit={submit} className="mt-4 space-y-3">
      {file ? (
        <>
          <div className="flex items-center gap-3 rounded-lg bg-gray-50 px-3 py-2.5">
            <FileText aria-hidden className="h-5 w-5 shrink-0 text-[#666666]" />
            <p className="min-w-0 flex-1 truncate font-medium">{file.name}</p>
            <span className="shrink-0 text-[12px] text-[#666666]">{formatBytes(file.size)}</span>
          </div>
          <label className="block">
            <span className="mb-1 block text-[12px] text-[#666666]">Document Name</span>
            <input
              required
              value={title}
              maxLength={150}
              onChange={(e) => setTitle(e.target.value)}
              className={INPUT}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-[12px] text-[#666666]">Purpose</span>
            <select
              value={purpose}
              onChange={(e) => setPurpose(e.target.value as FilePurpose)}
              className={INPUT}
            >
              {FILE_PURPOSE_IDS.map((id) => (
                <option key={id} value={id}>
                  {FILE_PURPOSES[id]}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1 block text-[12px] text-[#666666]">Description (optional)</span>
            <textarea
              rows={2}
              value={note}
              maxLength={LIMITS.note}
              onChange={(e) => setNote(e.target.value)}
              className={INPUT}
            />
          </label>
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className={PRIMARY}>
              {busy ? "Uploading…" : "Upload"}
            </button>
            <button type="button" disabled={busy} onClick={clear} className={SECONDARY}>
              Cancel
            </button>
          </div>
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
            onChange={(e) => choose(e.target.files?.[0])}
            className="sr-only"
          />
        </label>
      )}
      <ErrorText>{error}</ErrorText>
    </form>
  );
}

function FileList({ items, own, empty }: { items: SharedFile[]; own?: boolean; empty: string }) {
  if (items.length === 0) return <Empty>{empty}</Empty>;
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
          <p className="text-[12px] text-[#666666]">
            {formatDay(file.createdAt)} · {formatBytes(file.fileSize)} ·{" "}
            {FILE_PURPOSES[file.purpose as FilePurpose]}
          </p>
          {file.note && (
            <p className="mt-0.5 break-words whitespace-pre-wrap text-[#666666]">{file.note}</p>
          )}
        </div>
        {!own && OPENS_IN_BROWSER.test(file.fileName) && (
          <a
            href={`${base}/file?shared=${file.id}&view=1`}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`View ${file.fileName}`}
            className={icon}
          >
            <Eye className="h-4 w-4" />
          </a>
        )}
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
