"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { formatMoment, LIMITS, type PortalData } from "@/lib/portal";
import { send } from "@/lib/portal-client";
import { INPUT, PRIMARY } from "../../styles";
import { usePortalAction, usePortalBase } from "./portal-provider";
import { Empty, ErrorText, Section } from "./section";

export function MessagesSection({
  items,
}: {
  items: NonNullable<PortalData["messages"]>;
}) {
  const base = usePortalBase();
  const { busy, error, run } = usePortalAction();
  const [text, setText] = useState("");
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [items.length]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (await run(() => send(`${base}/messages`, "POST", { message: text }))) setText("");
  };

  return (
    <Section>
      {items.length === 0 ? (
        <Empty>Have a question? Send us a message.</Empty>
      ) : (
        <ul ref={list} className="max-h-[42dvh] md:max-h-[55dvh] space-y-3 overflow-y-auto">
          {items.map((m) => {
            const mine = m.sender === "client";
            return (
              <li key={m.id} className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
                <p
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2 break-words whitespace-pre-wrap ${
                    mine
                      ? "rounded-br-sm bg-[#2563EB] text-white"
                      : "rounded-bl-sm bg-gray-100 text-[#111111]"
                  }`}
                >
                  {m.message}
                </p>
                <span className="mt-1 text-[12px] text-[#666666]">
                  {mine ? "You" : "SevenX Labs"} · {formatMoment(m.createdAt)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <form onSubmit={submit} className="mt-4 space-y-2">
        <textarea
          rows={2}
          required
          value={text}
          maxLength={LIMITS.message}
          onChange={(e) => setText(e.target.value)}
          aria-label="Your message"
          placeholder="Write a message…"
          className={INPUT}
        />
        <ErrorText>{error}</ErrorText>
        <button
          type="submit"
          disabled={busy || !text.trim()}
          className={`${PRIMARY} w-full sm:w-auto`}
        >
          {busy ? "Sending…" : "Send"}
        </button>
      </form>
    </Section>
  );
}
