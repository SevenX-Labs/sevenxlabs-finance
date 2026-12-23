"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { send } from "@/lib/portal-client";

/** This client's API address and page address. Both include their token. */
const PortalContext = createContext({ base: "", home: "" });
export const usePortalBase = () => useContext(PortalContext).base;
export const usePortalHome = () => useContext(PortalContext).home;

export function PortalProvider({
  base,
  home,
  children,
}: {
  base: string;
  home: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const value = useMemo(() => ({ base, home }), [base, home]);

  // Logged from the browser: link previews and prefetches are not visits
  useEffect(() => {
    void send(`${base}/activity`, "POST", { action: "viewed_portal" });
  }, [base]);

  // Coming back from a UPI app or another tab: show what changed meanwhile
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [router]);

  return <PortalContext value={value}>{children}</PortalContext>;
}

/** Runs one action at a time, then reloads the page's data. */
export function usePortalAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(
    async (action: () => Promise<{ ok: boolean; error?: string }>) => {
      setBusy(true);
      setError(null);
      const res = await action();
      setBusy(false);
      if (res.ok) router.refresh();
      else setError(res.error ?? null);
      return res.ok;
    },
    [router]
  );
  return { busy, error, run };
}
