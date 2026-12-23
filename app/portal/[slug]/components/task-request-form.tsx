"use client";

import { Plus, X } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { FILE_ACCEPT, LIMITS, REQUEST_TYPE_IDS, REQUEST_TYPES } from "@/lib/portal";
import { send, uploadFile } from "@/lib/portal-client";
import { INPUT, PRIMARY } from "../../styles";
import { usePortalAction, usePortalBase } from "./portal-provider";
import { ErrorText } from "./section";

export function TaskRequestForm({ uploadsEnabled }: { uploadsEnabled: boolean }) {
  const base = usePortalBase();
  const { busy, error, run } = usePortalAction();
  const [sent, setSent] = useState(false);
  const [items, setItems] = useState([{ id: 0, text: "" }]);
  const nextId = useRef(1);
  /** The item just added, until its input is on the page */
  const focusOn = useRef<number | null>(null);
  const texts = items.map((i) => i.text.trim()).filter(Boolean);

  const add = () => {
    if (items.length >= LIMITS.items) return;
    const id = nextId.current++;
    focusOn.current = id;
    setItems([...items, { id, text: "" }]);
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const element = e.currentTarget;
    const form = new FormData(element);
    const file = form.get("file");
    setSent(false);
    const ok = await run(async () => {
      let attachment;
      if (file instanceof File && file.size > 0) {
        const uploaded = await uploadFile(`${base}/upload`, file, "tasks");
        if (!uploaded.ok) return uploaded;
        attachment = uploaded.data;
      }
      return send(`${base}/tasks`, "POST", {
        title: form.get("title"),
        items: texts,
        type: form.get("type"),
        attachment,
      });
    });
    if (ok) {
      element.reset();
      setItems([{ id: nextId.current++, text: "" }]);
      setSent(true);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3">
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
      <input
        name="title"
        required
        maxLength={LIMITS.title}
        aria-label="Title"
        placeholder="Title, e.g. Login page not loading on mobile"
        className={INPUT}
      />
      <fieldset className="space-y-2">
        <legend className="mb-1 font-medium">Items</legend>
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
              onChange={(e) =>
                setItems(items.map((x) => (x.id === item.id ? { ...x, text: e.target.value } : x)))
              }
              onKeyDown={(e) => {
                // Not while an input method is still composing a word
                if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
                e.preventDefault();
                if (i === items.length - 1) add();
                else e.currentTarget.closest("fieldset")?.querySelectorAll("input")[i + 1]?.focus();
              }}
              className={INPUT}
            />
            <button
              type="button"
              aria-label={`Remove item ${i + 1}`}
              disabled={items.length === 1}
              onClick={() => setItems(items.filter((x) => x.id !== item.id))}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[#666666] hover:text-[#111111] disabled:invisible"
            >
              <X className="h-4 w-4" />
            </button>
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
        <label className="block">
          <span className="mb-1 block text-[12px] text-[#666666]">
            Attach a file (optional, up to 10 MB)
          </span>
          <input name="file" type="file" accept={FILE_ACCEPT} className={INPUT} />
        </label>
      )}
      <ErrorText>{error}</ErrorText>
      {sent && (
        <p role="status" className="text-[13px] text-green-700">
          Request sent. We&apos;ll review it soon.
        </p>
      )}
      <button type="submit" disabled={busy || texts.length === 0} className={`${PRIMARY} w-full sm:w-auto`}>
        {busy ? "Sending…" : "Submit Request"}
      </button>
    </form>
  );
}
