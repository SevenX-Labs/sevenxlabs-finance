"use client";

import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useSettings } from "@/components/settings/settings-context";
import { SessionLock } from "@/components/auth/session-lock";
import { useSessionLock } from "@/hooks/use-session-lock";
import type { PasskeyResult } from "@/lib/auth/passkey";

interface SessionContextValue {
  locked: boolean;
  lock: () => Promise<void>;
  /** Ask for the passkey again before a sensitive action. */
  verify: (options?: { remember?: boolean }) => Promise<PasskeyResult>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function useSession(): SessionContextValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used in SessionGate");
  return value;
}

export function SessionGate({ children }: { children: ReactNode }) {
  const { settings, loaded } = useSettings();
  const { session, locked, lock, verify } = useSessionLock(
    loaded ? settings.autoLockMinutes : null
  );
  // Don't mount (and fetch) the dashboard behind a lock that was already on.
  // Once shown, it stays mounted so unlocking needs no reload.
  const [opened, setOpened] = useState(false);
  const ready = Boolean(session) && loaded;
  if (ready && !locked && !opened) setOpened(true);

  const value = useMemo(() => ({ locked, lock, verify }), [locked, lock, verify]);

  return (
    <SessionContext value={value}>
      <div inert={locked}>{opened ? children : <GateSkeleton />}</div>
      {locked && (
        <SessionLock
          name={settings.name}
          email={session?.email ?? settings.email}
          onUnlock={(remember) => verify({ remember })}
        />
      )}
    </SessionContext>
  );
}

function GateSkeleton() {
  return (
    <div className="mx-auto max-w-[1360px] space-y-5 px-4 pt-24 sm:px-6 lg:px-8">
      <div className="h-14 w-64 animate-pulse rounded-2xl bg-zinc-200/70" />
      <div className="h-80 animate-pulse rounded-2xl border border-zinc-200/60 bg-white" />
    </div>
  );
}
