"use client";

import { useEffect, useRef, useState } from "react";
import { LogOut, Settings } from "lucide-react";
import { useSettings } from "@/components/settings/settings-context";
import { Avatar } from "@/components/ui/avatar";
import { signOut } from "@/lib/auth/passkey";

export function ProfileMenu({ onOpenSettings }: { onOpenSettings: () => void }) {
  const { settings } = useSettings();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const item =
    "flex min-h-10 w-full items-center gap-2.5 rounded-xl px-3 text-[13px] font-medium";
  return (
    // On phones the settings drawer covers this: account details and sign out
    <div className="relative hidden sm:block" ref={ref}>
      <button
        type="button"
        aria-label="Profile menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="block rounded-full"
      >
        <Avatar name={settings.name} email={settings.email} />
      </button>
      {open && (
        <div className="animate-scale-in absolute right-0 mt-2.5 w-60 rounded-2xl border border-zinc-200 bg-white p-2 shadow-[0_16px_48px_rgba(9,9,11,0.14)]">
          <div className="border-b border-zinc-100 px-3 pt-1.5 pb-3">
            <div className="truncate text-[13.5px] font-semibold text-zinc-950">
              {settings.name || "Your account"}
            </div>
            <div className="truncate text-[12px] text-zinc-500">{settings.email}</div>
          </div>
          <div className="pt-1.5">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenSettings();
              }}
              className={`${item} text-zinc-700 hover:bg-zinc-100`}
            >
              <Settings className="h-4 w-4" /> Settings
            </button>
            <button
              type="button"
              onClick={() => signOut()}
              className={`${item} text-rose-600 hover:bg-rose-50`}
            >
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
