"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  adminUrl,
  field,
  Placeholder,
  primary,
  useAction,
  useLoad,
  type TabProps,
} from "@/components/portal/shared";
import { formatMoment, LIMITS } from "@/lib/portal";
import { send } from "@/lib/portal-client";

interface Message {
  id: string;
  sender: string;
  message: string;
  createdAt: string;
}

export function ClientMessages({ portal, onChanged, notify }: TabProps) {
  const url = adminUrl(portal.id, "/messages");
  const { data, error, reload } = useLoad<Message[]>(url);
  const { busy, run } = useAction(notify);
  const [text, setText] = useState("");
  const list = useRef<HTMLUListElement>(null);

  // Loading the thread marked it as read, so the counts changed too
  useEffect(() => {
    if (!data) return;
    onChanged();
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [data, onChanged]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (await run(() => send(url, "POST", { message: text }))) {
      setText("");
      reload();
    }
  };

  if (!data) return <Placeholder error={error}>Loading…</Placeholder>;
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-4">
      {data.length === 0 ? (
        <p className="py-6 text-center text-[13.5px] text-zinc-500">No messages yet.</p>
      ) : (
        <ul ref={list} className="max-h-[50vh] space-y-3 overflow-y-auto">
          {data.map((m) => {
            const mine = m.sender === "admin";
            return (
              <li key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
                <p
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-[13.5px] break-words whitespace-pre-wrap ${
                    mine
                      ? "rounded-br-sm bg-accent-600 text-accent-contrast"
                      : "rounded-bl-sm bg-zinc-100 text-zinc-900"
                  }`}
                >
                  {m.message}
                </p>
                <span className="mt-1 text-[11.5px] text-zinc-500">
                  {mine ? "You" : portal.name} · {formatMoment(m.createdAt)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <form onSubmit={submit} className="mt-4 flex items-end gap-2">
        <textarea
          rows={2}
          value={text}
          maxLength={LIMITS.message}
          onChange={(e) => setText(e.target.value)}
          aria-label="Reply"
          placeholder={`Reply to ${portal.name}…`}
          className={field}
        />
        <button type="submit" disabled={busy || !text.trim()} className={primary}>
          Send
        </button>
      </form>
      {!portal.allowMessages && (
        <p className="mt-2 text-[12.5px] text-amber-700">
          Messages are turned off for this portal, so the client cannot see this thread.
        </p>
      )}
    </div>
  );
}
