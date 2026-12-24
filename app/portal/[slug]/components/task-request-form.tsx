"use client";

import { Plus, X } from "lucide-react";
import { useRef, useState, type ClipboardEvent, type FormEvent } from "react";
import { LIMITS, REQUEST_TYPE_IDS, REQUEST_TYPES } from "@/lib/portal";
import { send } from "@/lib/portal-client";
import { INPUT, PRIMARY } from "../../styles";
import { AttachmentList, useAttachments } from "./attachments";
import { usePortalAction, usePortalBase } from "./portal-provider";
import { ErrorText } from "./section";
import { SpeakButton, SpeechLanguage, useSpeech, VoiceRecorder } from "./voice";

export function TaskRequestForm({ uploadsEnabled }: { uploadsEnabled: boolean }) {
  const base = usePortalBase();
  const { busy, error, run } = usePortalAction();
  const [sent, setSent] = useState(false);
  const [title, setTitle] = useState("");
  const [recording, setRecording] = useState(false);
  const [items, setItems] = useState([{ id: 0, text: "" }]);
  const nextId = useRef(1);
  /** The item just added, until its input is on the page */
  const focusOn = useRef<number | null>(null);
  const files = useAttachments(uploadsEnabled && !busy);
  const hasFiles = files.list.length > 0;
  const setItem = (id: number, text: string) =>
    setItems((all) => all.map((x) => (x.id === id ? { ...x, text } : x)));
  /** Fields are "title" or an item's id */
  const speech = useSpeech((field, text) =>
    field === "title"
      ? setTitle(text.slice(0, LIMITS.title))
      : setItem(Number(field), text.slice(0, LIMITS.item))
  );
  const texts = items.map((i) => i.text.trim()).filter(Boolean);

  const add = () => {
    if (items.length >= LIMITS.items) return;
    const id = nextId.current++;
    focusOn.current = id;
    setItems([...items, { id, text: "" }]);
  };

  /** A pasted list fills one item per line, without its bullets or numbers. */
  const pasteList = (e: ClipboardEvent<HTMLInputElement>, index: number) => {
    const lines = e.clipboardData
      .getData("text/plain")
      .split(/\r?\n/)
      .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").trim().slice(0, LIMITS.item))
      .filter(Boolean);
    if (lines.length < 2) return;
    e.preventDefault();
    const added = lines.map((text) => ({ id: nextId.current++, text }));
    const keep = items[index].text.trim() ? index + 1 : index;
    setItems(
      [...items.slice(0, keep), ...added, ...items.slice(index + 1)].slice(0, LIMITS.items)
    );
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const element = e.currentTarget;
    const form = new FormData(element);
    speech.cancel();
    setSent(false);
    const ok = await run(async () => {
      const uploaded = await files.upload(`${base}/upload`);
      if (!uploaded.ok) return uploaded;
      return send(`${base}/tasks`, "POST", {
        title,
        items: texts,
        type: form.get("type"),
        priority: form.get("priority"),
        attachments: uploaded.data,
      });
    });
    if (ok) {
      element.reset();
      setTitle("");
      setItems([{ id: nextId.current++, text: "" }]);
      files.clear();
      setSent(true);
    }
  };

  return (
    <form onSubmit={submit} {...files.dropTarget} className="space-y-3">
      <fieldset>
        <legend className="sr-only">Type</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {REQUEST_TYPE_IDS.map((id) => (
            <label
              key={id}
              className="flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-gray-100 px-3 font-medium text-[#666666] transition-colors hover:text-[#111111] has-checked:bg-[#2563EB] has-checked:text-white has-focus-visible:ring-2 has-focus-visible:ring-blue-600 has-focus-visible:ring-offset-2"
            >
              <input
                type="radio"
                name="type"
                value={id}
                defaultChecked={id === "other"}
                className="sr-only"
              />
              <span aria-hidden>{REQUEST_TYPES[id].icon}</span> {REQUEST_TYPES[id].label}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="sr-only">Priority</legend>
        <div className="inline-flex gap-1 rounded-full bg-gray-100 p-1">
          {(["normal", "high"] as const).map((id) => (
            <label
              key={id}
              className={`flex min-h-10 cursor-pointer items-center rounded-full px-4 font-medium text-[#666666] transition-colors hover:text-[#111111] has-focus-visible:ring-2 has-focus-visible:ring-blue-600 ${
                id === "high"
                  ? "has-checked:bg-red-600 has-checked:text-white"
                  : "has-checked:bg-white has-checked:text-[#111111] has-checked:shadow-sm"
              }`}
            >
              <input
                type="radio"
                name="priority"
                value={id}
                defaultChecked={id === "normal"}
                className="sr-only"
              />
              {id === "high" ? "🔥 Urgent" : "Normal"}
            </label>
          ))}
        </div>
      </fieldset>
      <SpeechLanguage speech={speech} disabled={busy || recording} />
      <div className="flex items-center gap-1">
        <input
          name="title"
          required={!hasFiles}
          value={title}
          maxLength={LIMITS.title}
          aria-label="Title"
          placeholder={
            hasFiles ? "Title (optional)" : "Title, e.g. Login page not loading on mobile"
          }
          onChange={(e) => {
            speech.cancel(); // typing takes over
            setTitle(e.target.value);
          }}
          className={INPUT}
        />
        <SpeakButton
          speech={speech}
          field="title"
          label="Title"
          value={title}
          disabled={busy || recording}
        />
      </div>
      <fieldset className="space-y-2">
        <legend className="mb-1 font-medium">
          Items{hasFiles && <span className="font-normal text-[#666666]"> (optional)</span>}
        </legend>
        {items.map((item, i) => (
          <div key={item.id} className="flex items-center gap-1">
            <input
              ref={(el) => {
                if (el && item.id === focusOn.current) {
                  focusOn.current = null;
                  el.focus();
                }
              }}
              value={item.text}
              maxLength={LIMITS.item}
              enterKeyHint="next"
              aria-label={`Item ${i + 1}`}
              placeholder={i === 0 ? "e.g. Fix the menu on mobile" : "Another item"}
              onChange={(e) => {
                speech.cancel();
                setItem(item.id, e.target.value);
              }}
              onPaste={(e) => pasteList(e, i)}
              onKeyDown={(e) => {
                // Not while an input method is still composing a word
                if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                e.preventDefault();
                if (i === items.length - 1) add();
                else e.currentTarget.closest("fieldset")?.querySelectorAll("input")[i + 1]?.focus();
              }}
              className={INPUT}
            />
            {items.length > 1 && (
              <button
                type="button"
                aria-label={`Remove item ${i + 1}`}
                onClick={() => setItems(items.filter((x) => x.id !== item.id))}
                className="flex h-11 w-9 shrink-0 items-center justify-center rounded-lg text-[#666666] hover:text-[#111111]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
            <SpeakButton
              speech={speech}
              field={String(item.id)}
              label={`Item ${i + 1}`}
              value={item.text}
              disabled={busy || recording}
            />
          </div>
        ))}
        {items.length < LIMITS.items && (
          <button
            type="button"
            onClick={add}
            className="inline-flex min-h-11 items-center gap-1.5 font-medium text-blue-700 underline-offset-2 hover:underline"
          >
            <Plus aria-hidden className="h-4 w-4" /> Add another item
          </button>
        )}
      </fieldset>
      {uploadsEnabled && (
        <>
          <VoiceRecorder
            disabled={busy || files.list.length >= LIMITS.attachments}
            onRecording={(on) => {
              if (on) speech.cancel();
              setRecording(on);
            }}
            onFile={(file) => files.add([file])}
          />
          <AttachmentList files={files} busy={busy} />
        </>
      )}
      <ErrorText>{error}</ErrorText>
      {sent && (
        <p role="status" className="text-[13px] text-green-700">
          Request sent. We&apos;ll review it soon.
        </p>
      )}
      <button type="submit" disabled={busy || recording || (texts.length === 0 && !hasFiles)} className={`${PRIMARY} w-full sm:w-auto`}>
        {busy ? "Sending…" : "Submit Request"}
      </button>
    </form>
  );
}
