"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";
import { smallButton } from "@/components/settings/ui";
import { portalPath, type PortalPermission, type ProjectStatus } from "@/lib/portal";
import { send } from "@/lib/portal-client";

export interface PortalSummary extends Record<PortalPermission, boolean> {
  id: string;
  name: string;
  slug: string;
  token: string;
  isActive: boolean;
  expiresAt: string | null;
  welcomeMessage: string;
  projectStatus: ProjectStatus;
  pendingRequests: number;
  unreadMessages: number;
  pendingPayments: number;
  lastVisitAt: string | null;
  uploadsEnabled?: boolean;
}

export interface TabProps {
  portal: PortalSummary;
  /** Reloads the portal and its counts. */
  onChanged: () => void;
  notify: (message: string) => void;
}

export const adminUrl = (portalId: string, path = "") =>
  `/api/portal/admin/${portalId}${path}`;

/** Loads JSON and keeps the last good answer while reloading. */
export function useLoad<T>(url: string) {
  const [state, setState] = useState<{ data: T | null; error: string | null }>({
    data: null,
    error: null,
  });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    void send<T>(url, "GET").then((res) => {
      if (!active) return;
      setState((prev) =>
        res.ok ? { data: res.data, error: null } : { data: prev.data, error: res.error }
      );
    });
    return () => {
      active = false;
    };
  }, [url, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { ...state, reload };
}

/** Sends a change, reports the outcome, and says whether it worked. */
export function useAction(notify: (message: string) => void) {
  const [busy, setBusy] = useState(false);
  const run = useCallback(
    async (
      action: () => Promise<{ ok: true } | { ok: false; error: string }>,
      success?: string
    ) => {
      setBusy(true);
      const res = await action();
      setBusy(false);
      if (!res.ok) notify(res.error);
      else if (success) notify(success);
      return res.ok;
    },
    [notify]
  );
  return { busy, run };
}

export const portalLink = (p: { slug: string; token: string }) =>
  `${window.location.origin}${portalPath(p.slug, p.token)}`;

export function CopyLinkButton({ portal }: { portal: { slug: string; token: string } }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={smallButton}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(portalLink(portal));
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          window.prompt("Copy this link:", portalLink(portal));
        }
      }}
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      <span aria-live="polite">{copied ? "Copied" : "Copy link"}</span>
    </button>
  );
}

export function WhatsAppButton({ portal }: { portal: PortalSummary }) {
  return (
    <button
      type="button"
      className={smallButton}
      onClick={() => {
        const text = `Here is your ${portal.name} project portal: ${portalLink(portal)}`;
        window.open(
          `https://wa.me/?text=${encodeURIComponent(text)}`,
          "_blank",
          "noopener,noreferrer"
        );
      }}
    >
      Share on WhatsApp
    </button>
  );
}

export const field =
  "min-h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-[16px] text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:bg-white focus:outline-none sm:text-[13.5px]";
export const primary =
  "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl bg-accent-600 px-4 text-[13px] font-semibold text-accent-contrast hover:bg-accent-700 disabled:opacity-50";

export function Labelled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-[12.5px] font-medium text-zinc-600">
      <span className="mb-1.5 block">{label}</span>
      {children}
    </label>
  );
}

export function Item({ children }: { children: ReactNode }) {
  return (
    <li className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-4 text-[13.5px] text-zinc-700">
      {children}
    </li>
  );
}

export function Placeholder({ error, children }: { error?: string | null; children: ReactNode }) {
  return (
    <p
      role={error ? "alert" : undefined}
      className="rounded-2xl border border-dashed border-zinc-200 p-8 text-center text-[13.5px] text-zinc-500"
    >
      {error ?? children}
    </p>
  );
}

const TONES = {
  green: "border-emerald-200 bg-emerald-50 text-emerald-700",
  amber: "border-amber-200 bg-amber-50 text-amber-700",
  red: "border-rose-200 bg-rose-50 text-rose-700",
  blue: "border-blue-200 bg-blue-50 text-blue-700",
  gray: "border-zinc-200 bg-zinc-50 text-zinc-600",
};

export function Tag({
  tone = "gray",
  children,
}: {
  tone?: keyof typeof TONES;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold whitespace-nowrap ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}

export function isExpired(portal: PortalSummary) {
  return portal.expiresAt !== null && new Date(portal.expiresAt) < new Date();
}

export function PortalStateTag({ portal }: { portal: PortalSummary }) {
  if (!portal.isActive) return <Tag>Inactive</Tag>;
  if (isExpired(portal)) return <Tag tone="red">Expired</Tag>;
  return <Tag tone="green">Active</Tag>;
}

/** Asks for a reason before declining or rejecting. */
export function ReasonForm({
  label,
  action,
  busy,
  required,
  onSubmit,
  onCancel,
}: {
  label: string;
  action: string;
  busy: boolean;
  required?: boolean;
  onSubmit: (reason: string) => void;
  onCancel: () => void;
}) {
  const [reason, setReason] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit(reason);
      }}
      className="space-y-2"
    >
      <Labelled label={label}>
        <textarea
          autoFocus
          rows={2}
          maxLength={1000}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className={field}
        />
      </Labelled>
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={busy || (required && !reason.trim())}
          className="min-h-10 rounded-xl bg-rose-600 px-4 text-[13px] font-semibold text-[#fff] hover:opacity-90 disabled:opacity-50"
        >
          {action}
        </button>
        <button type="button" onClick={onCancel} className={smallButton}>
          Cancel
        </button>
      </div>
    </form>
  );
}
