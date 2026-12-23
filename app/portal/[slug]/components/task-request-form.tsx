"use client";

import { useState, type FormEvent } from "react";
import { FILE_ACCEPT, LIMITS } from "@/lib/portal";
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
        priority: form.get("priority"),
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
      <input
        name="title"
        required
        maxLength={LIMITS.title}
        aria-label="What do you need?"
        placeholder="What do you need?"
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
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-[12px] text-[#666666]">Priority</span>
          <select name="priority" defaultValue="normal" className={INPUT}>
            <option value="low">Low</option>
            <option value="normal">Normal</option>
            <option value="high">High</option>
          </select>
        </label>
        {uploadsEnabled && (
          <label className="block">
            <span className="mb-1 block text-[12px] text-[#666666]">
              Attachment (optional, up to 10 MB)
            </span>
            <input name="file" type="file" accept={FILE_ACCEPT} className={INPUT} />
          </label>
        )}
      </div>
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
