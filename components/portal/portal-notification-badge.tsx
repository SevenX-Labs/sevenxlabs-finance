"use client";

import { useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { useSession } from "@/components/auth/session-gate";
import type { PortalPlace } from "@/components/portal/workspace-portals";
import { describeActivity, NOTIFY_ACTIONS, type PortalAction } from "@/lib/portal";
import { send } from "@/lib/portal-client";
import { getRelativeTime } from "@/lib/workspace-helpers";

interface Notifications {
  /** Requests, messages and payments still waiting for the admin */
  count: number;
  items: {
    id: string;
    portalId: string;
    name: string;
    action: string;
    details: unknown;
    createdAt: string;
  }[];
}

const POLL_MS = 120_000;

export function PortalNotificationBadge({
  onOpenPortals,
}: {
  onOpenPortals: (place: PortalPlace) => void;
}) {
  const { locked } = useSession();
  const [data, setData] = useState<Notifications | null>(null);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (locked) return;
    let active = true;
    const load = async () => {
      if (document.visibilityState !== "visible") return;
      const res = await send<Notifications>("/api/portal/admin/notifications", "GET");
      if (active && res.ok) setData(res.data);
    };
    void load();
    const interval = setInterval(load, POLL_MS);
    document.addEventListener("visibilitychange", load);
    return () => {
      active = false;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", load);
    };
  }, [locked]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const go = (place: PortalPlace) => {
    setOpen(false);
    onOpenPortals(place);
  };
  const count = data?.count ?? 0;
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-label={`Portal notifications${count ? ` (${count} waiting)` : ""}`}
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="relative flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200/80 bg-white text-zinc-500 shadow-xs transition-all hover:border-zinc-300 hover:text-zinc-950"
      >
        <Bell className="h-4 w-4" strokeWidth={1.85} />
        {count > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-[#fff]">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </button>
      {open && (
        <div className="animate-scale-in fixed inset-x-4 top-16 z-50 rounded-2xl border border-zinc-200 bg-white p-2 shadow-[0_16px_48px_rgba(9,9,11,0.14)] sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2.5 sm:w-80">
          <p className="px-3 py-2 text-[12.5px] font-semibold text-zinc-500">
            Portal notifications
          </p>
          {data?.items.length ? (
            <ul className="max-h-80 overflow-y-auto">
              {data.items.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() =>
                      go({
                        tab: "portals",
                        portalId: n.portalId,
                        view: NOTIFY_ACTIONS[n.action as PortalAction],
                      })
                    }
                    className="block w-full rounded-xl px-3 py-2.5 text-[13px] text-left hover:bg-zinc-100"
                  >
                    <span className="block font-semibold text-zinc-900">{n.name}</span>
                    <span className="line-clamp-2 break-words text-zinc-600">
                      {describeActivity(n.action, n.details)}
                    </span>
                    <span className="text-[11.5px] text-zinc-400">
                      {getRelativeTime(n.createdAt)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-3 py-4 text-[13px] text-zinc-500">Nothing from clients yet.</p>
          )}
          <button
            type="button"
            onClick={() => go({ tab: "portals" })}
            className="mt-1 block w-full text-left rounded-xl px-3 py-2.5 text-[13px] font-semibold text-zinc-900 hover:bg-zinc-100"
          >
            Manage client portals
          </button>
        </div>
      )}
    </div>
  );
}
