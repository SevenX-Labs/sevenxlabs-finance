"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { setDisplayCurrency } from "@/lib/format";
import {
  DEFAULT_SETTINGS,
  type SettingsPatch,
  type UserSettings,
} from "@/lib/settings";

interface SettingsContextValue {
  settings: UserSettings;
  loaded: boolean;
  /** Applies immediately, then saves. Rolls back and returns false on failure. */
  update: (patch: SettingsPatch) => Promise<boolean>;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

export function useSettings(): SettingsContextValue {
  const value = useContext(SettingsContext);
  if (!value) throw new Error("useSettings must be used in SettingsProvider");
  return value;
}

/** Keep in step with APPEARANCE_SCRIPT in app/layout.tsx. */
function applyAppearance(s: UserSettings) {
  const root = document.documentElement;
  const dark =
    s.theme === "dark" ||
    (s.theme === "system" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);
  root.classList.toggle("dark", dark);
  root.dataset.accent = s.accentColor;
  root.toggleAttribute("data-compact", s.compactMode);
  try {
    localStorage.setItem(
      "sx-appearance",
      JSON.stringify([s.theme, s.accentColor, s.compactMode])
    );
  } catch {}
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);

  const apply = useCallback((next: UserSettings) => {
    setDisplayCurrency(next.currency);
    applyAppearance(next);
    setSettings(next);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/settings", { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<UserSettings>) : null))
      .then((data) => {
        if (active && data) apply(data);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [apply]);

  useEffect(() => {
    if (!loaded || settings.theme !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => applyAppearance(settings);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, [loaded, settings]);

  const update = useCallback(
    async (patch: SettingsPatch) => {
      const previous = settings;
      apply({ ...previous, ...patch });
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      }).catch(() => null);
      if (!res?.ok) apply(previous);
      return Boolean(res?.ok);
    },
    [settings, apply]
  );

  const value = useMemo(
    () => ({ settings, loaded, update }),
    [settings, loaded, update]
  );
  return <SettingsContext value={value}>{children}</SettingsContext>;
}
