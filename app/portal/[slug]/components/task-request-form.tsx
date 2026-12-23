"use client";

import { useState, type FormEvent } from "react";
import { FILE_ACCEPT, LIMITS, REQUEST_TYPE_IDS, REQUEST_TYPES } from "@/lib/portal";
import { send, uploadFile } from "@/lib/portal-client";
import { INPUT, PRIMARY } from "../../styles";
import { usePortalAction, usePortalBase } from "./portal-provider";
import { ErrorText } from "./section";

export function TaskRequestForm({ uploadsEnabled }: { uploadsEnabled: boolean }) {
  const base = usePortalBase();
  const { busy, error, run } = usePortalAction();
  const [sent, setSent] = useState(false);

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
        description: form.get("description"),
        type: form.get("type"),
        attachment,
      });
    });
    if (ok) {
      element.reset();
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
      <textarea
        name="description"
        rows={3}
        maxLength={LIMITS.description}
        aria-label="Details (optional)"
        placeholder="Details (optional)"
        className={INPUT}
      />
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
      <button type="submit" disabled={busy} className={`${PRIMARY} w-full sm:w-auto`}>
        {busy ? "Sending…" : "Submit Request"}
      </button>
    </form>
  );
}
