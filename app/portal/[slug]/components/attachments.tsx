"use client";

import { FileText, Mic, UploadCloud, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import {
  FILE_ACCEPT,
  formatBytes,
  isVoice,
  LIMITS,
  MAX_FILE_BYTES,
  VOICE_ACCEPT,
} from "@/lib/portal";
import { uploadFile, type SendResult } from "@/lib/portal-client";
import { ErrorText } from "./section";

type Uploaded = { path: string; name: string };
interface Attachment {
  id: number;
  file: File;
  /** An object URL, for images and voice notes */
  preview: string | null;
}

const EXTENSIONS = `${FILE_ACCEPT},${VOICE_ACCEPT}`.split(",");
const hasFiles = (e: DragEvent) => e.dataTransfer.types.includes("Files");

/** Browsers call every pasted screenshot image.png, so number them. */
const nameScreenshot = (file: File, n: number) =>
  file.name === "image.png"
    ? new File([file], `pasted-image-${n}.png`, { type: file.type })
    : file;

/** Files chosen, dropped anywhere on the form, or pasted anywhere on the page. */
export function useAttachments(enabled: boolean) {
  const [list, setList] = useState<Attachment[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const nextId = useRef(1);
  /** Already in storage, so trying again after an error does not resend them */
  const uploaded = useRef(new Map<number, Uploaded>());

  const add = useCallback(
    (files: File[]) => {
      const problems: string[] = [];
      const good = files.filter((file) => {
        const extension = `.${file.name.split(".").pop()?.toLowerCase()}`;
        const problem = !EXTENSIONS.includes(extension)
          ? "is not an image, PDF or Office document"
          : file.size === 0
            ? "is empty"
            : file.size > MAX_FILE_BYTES
              ? "is over 10 MB"
              : null;
        if (problem) problems.push(`“${file.name}” ${problem}.`);
        return !problem;
      });
      const room = LIMITS.attachments - list.length;
      if (good.length > room) problems.push(`You can attach up to ${LIMITS.attachments} files.`);
      const added = good.slice(0, room).map((file) => {
        const preview = /^(image|audio)\//.test(file.type) ? URL.createObjectURL(file) : null;
        return { id: nextId.current++, file, preview };
      });
      setList([...list, ...added]);
      setError(problems.join(" ") || null);
    },
    [list]
  );

  useEffect(() => {
    if (!enabled) return;
    const paste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files ?? [])];
      // Copying from Word or Excel brings a picture of the text along
      if (files.length === 0 || e.clipboardData?.getData("text/plain")) return;
      e.preventDefault();
      add(files.map((file, i) => nameScreenshot(file, nextId.current + i)));
    };
    document.addEventListener("paste", paste);
    return () => document.removeEventListener("paste", paste);
  }, [enabled, add]);

  const forget = ({ id, preview }: Attachment) => {
    uploaded.current.delete(id);
    // Not on unmount: this page is also "unmounted" while another tab is open
    if (preview) URL.revokeObjectURL(preview);
  };

  return {
    list,
    error,
    over,
    add,
    remove: (item: Attachment) => {
      forget(item);
      setList(list.filter((x) => x.id !== item.id));
      setError(null);
    },
    clear: () => {
      list.forEach(forget);
      setList([]);
      setError(null);
    },
    upload: async (endpoint: string): Promise<SendResult<Uploaded[]>> => {
      const results = await Promise.all(
        list.map(async ({ id, file }): Promise<SendResult<Uploaded>> => {
          const done = uploaded.current.get(id);
          if (done) return { ok: true, data: done };
          const result = await uploadFile(endpoint, file, "tasks");
          if (result.ok) uploaded.current.set(id, result.data);
          return result;
        })
      );
      const data: Uploaded[] = [];
      for (const result of results) {
        if (!result.ok) return result;
        data.push(result.data);
      }
      return { ok: true, data };
    },
    /** For the form. A file dropped beside the box would otherwise replace the page. */
    dropTarget: {
      onDragOver: (e: DragEvent) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        setOver(enabled);
      },
      onDragLeave: (e: DragEvent) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
      },
      onDrop: (e: DragEvent) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        setOver(false);
        if (enabled) add([...e.dataTransfer.files]);
      },
    },
  };
}

export function AttachmentList({
  files,
  busy,
}: {
  files: ReturnType<typeof useAttachments>;
  busy: boolean;
}) {
  return (
    <div className="space-y-2">
      <label
        className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-dashed p-5 text-center transition-colors has-focus-visible:ring-2 has-focus-visible:ring-blue-600 ${
          files.over ? "border-blue-600 bg-blue-50" : "border-gray-200 bg-gray-50 hover:bg-gray-100"
        }`}
      >
        <UploadCloud aria-hidden className="h-6 w-6 text-[#2563EB]" />
        <span className="font-medium">Drop files here, paste an image, or tap to choose</span>
        <span className="text-[12px] text-[#666666]">
          Optional. Up to {LIMITS.attachments} images, PDFs or Office documents, 10 MB each
        </span>
        <input
          type="file"
          multiple
          disabled={busy}
          accept={FILE_ACCEPT}
          onChange={(e) => {
            files.add([...(e.target.files ?? [])]);
            e.target.value = ""; // so the same file can be chosen again
          }}
          className="sr-only"
        />
      </label>
      {files.list.length > 0 && (
        <ul aria-label="Attached files" className="grid gap-2 sm:grid-cols-2">
          {files.list.map((item) => (
            <li
              key={item.id}
              className={`flex items-center gap-3 rounded-lg bg-gray-50 p-2 ${
                isVoice(item.file.name) ? "sm:col-span-2" : ""
              }`}
            >
              {isVoice(item.file.name) ? (
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-white">
                  <Mic aria-hidden className="h-5 w-5 text-[#2563EB]" />
                </span>
              ) : item.preview ? (
                // eslint-disable-next-line @next/next/no-img-element -- a local object URL
                <img src={item.preview} alt="" className="h-11 w-11 shrink-0 rounded-md object-cover" />
              ) : (
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-white">
                  <FileText aria-hidden className="h-5 w-5 text-[#666666]" />
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{item.file.name}</span>
                <span className="text-[12px] text-[#666666]">{formatBytes(item.file.size)}</span>
                {isVoice(item.file.name) && item.preview && (
                  <audio
                    controls
                    src={item.preview}
                    aria-label={`Play ${item.file.name}`}
                    className="mt-1 h-10 w-full"
                  />
                )}
              </span>
              <button
                type="button"
                disabled={busy}
                aria-label={`Remove ${item.file.name}`}
                onClick={() => files.remove(item)}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[#666666] hover:text-[#111111]"
              >
                <X className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <ErrorText>{files.error}</ErrorText>
    </div>
  );
}
