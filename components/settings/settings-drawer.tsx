"use client";

import { useState } from "react";
import {
  ArrowLeft,
  Bell,
  ChevronRight,
  CreditCard,
  Database,
  Info,
  KeyRound,
  LogOut,
  Palette,
  ShieldCheck,
  Smartphone,
  User,
  Users,
  X,
} from "lucide-react";
import { AboutSection } from "@/components/settings/about-section";
import { AccountSection } from "@/components/settings/account-section";
import { AdminSection } from "@/components/settings/admin-section";
import { DataSection } from "@/components/settings/data-section";
import { DevicesSection } from "@/components/settings/devices-section";
import {
  AppearanceSection,
  NotificationsSection,
} from "@/components/settings/preference-sections";
import { SecuritySection } from "@/components/settings/security-section";
import { useSettings } from "@/components/settings/settings-context";
import { Drawer } from "@/components/ui/drawer";
import { signOut } from "@/lib/auth/passkey";
import type { SettingsPatch } from "@/lib/settings";

const SECTIONS = [
  { id: "account", label: "Account", icon: User },
  { id: "security", label: "Security & login", icon: ShieldCheck },
  { id: "devices", label: "Devices", icon: Smartphone },
  { id: "appearance", label: "Appearance", icon: Palette },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "data", label: "Data & export", icon: Database },
  { id: "admin", label: "Admin", icon: KeyRound },
  { id: "about", label: "About", icon: Info },
] as const;
/** These live in Workspace → Portals, which has more room. */
const PORTAL_TABS = [
  { tab: "portals", label: "Client portals", icon: Users },
  { tab: "payment", label: "Payment details", icon: CreditCard },
] as const;
type SectionId = (typeof SECTIONS)[number]["id"];

const iconButton =
  "flex h-10 w-10 items-center justify-center rounded-full text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950";

export function SettingsDrawer({
  onClose,
  onOpenPortals,
}: {
  onClose: () => void;
  onOpenPortals: (tab: "portals" | "payment") => void;
}) {
  const { update } = useSettings();
  const [section, setSection] = useState<SectionId | null>(null);
  // The drawer sits in the browser's top layer, above the page's own toast
  const [notice, setNotice] = useState<string | null>(null);

  const save = async (patch: SettingsPatch) => {
    setNotice((await update(patch)) ? "Saved" : "Could not save. Please try again.");
  };
  const open = (id: SectionId | null) => {
    setSection(id);
    setNotice(null);
  };
  const current = SECTIONS.find((s) => s.id === section);

  return (
    <Drawer label="Settings" onClose={onClose}>
      <header className="flex h-16 shrink-0 items-center gap-2 border-b border-zinc-200 px-3">
        {current && (
          <button type="button" aria-label="Back to settings" onClick={() => open(null)} className={iconButton}>
            <ArrowLeft className="h-5 w-5" />
          </button>
        )}
        <h2 className={`flex-1 text-[16px] font-bold text-zinc-950 ${current ? "" : "pl-2"}`}>
          {current?.label ?? "Settings"}
        </h2>
        <button type="button" aria-label="Close settings" onClick={onClose} className={iconButton}>
          <X className="h-5 w-5" />
        </button>
      </header>

      <div className="flex-1 space-y-5 overflow-y-auto p-4">
        {!current && (
          <nav aria-label="Settings sections" className="space-y-1">
            {SECTIONS.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => open(id)}
                className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-[14px] font-medium text-zinc-800 hover:bg-zinc-100"
              >
                <Icon className="h-4.5 w-4.5 text-zinc-500" strokeWidth={1.85} />
                <span className="flex-1">{label}</span>
                <ChevronRight className="h-4 w-4 text-zinc-400" />
              </button>
            ))}
            {PORTAL_TABS.map(({ tab, label, icon: Icon }) => (
              <button
                key={tab}
                type="button"
                onClick={() => onOpenPortals(tab)}
                className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left text-[14px] font-medium text-zinc-800 hover:bg-zinc-100"
              >
                <Icon className="h-4.5 w-4.5 text-zinc-500" strokeWidth={1.85} />
                <span className="flex-1">{label}</span>
                <ChevronRight className="h-4 w-4 text-zinc-400" />
              </button>
            ))}
          </nav>
        )}
        {section === "account" && <AccountSection save={save} />}
        {section === "security" && (
          <SecuritySection
            save={save}
            onManageDevices={() => open("devices")}
            onShowToast={setNotice}
          />
        )}
        {section === "devices" && <DevicesSection onShowToast={setNotice} />}
        {section === "appearance" && <AppearanceSection save={save} />}
        {section === "notifications" && <NotificationsSection save={save} />}
        {section === "data" && <DataSection onShowToast={setNotice} />}
        {section === "admin" && <AdminSection onShowToast={setNotice} />}
        {section === "about" && <AboutSection />}
      </div>

      <footer className="shrink-0 border-t border-zinc-200 p-3">
        <p role="status" className={notice ? "px-3 pb-2 text-[12.5px] text-zinc-600" : "sr-only"}>
          {notice}
        </p>
        <button
          type="button"
          onClick={() => signOut()}
          className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-[14px] font-medium text-rose-600 hover:bg-rose-50"
        >
          <LogOut className="h-4.5 w-4.5" /> Sign out
        </button>
      </footer>
    </Drawer>
  );
}
