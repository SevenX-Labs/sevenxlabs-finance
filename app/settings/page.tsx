import type { Metadata } from "next";
import { Suspense } from "react";
import { SessionGate } from "@/components/auth/session-gate";
import { PortalSettingsPage } from "@/components/portal/portal-settings-page";
import { SettingsProvider } from "@/components/settings/settings-context";

export const metadata: Metadata = { title: "Client Portals · SevenX Finance" };

export default function SettingsPage() {
  return (
    <SettingsProvider>
      <SessionGate>
        <Suspense>
          <PortalSettingsPage />
        </Suspense>
      </SessionGate>
    </SettingsProvider>
  );
}
