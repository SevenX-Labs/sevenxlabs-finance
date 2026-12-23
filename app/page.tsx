import { SessionGate } from "@/components/auth/session-gate";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { SettingsProvider } from "@/components/settings/settings-context";

export default function HomePage() {
  return (
    <SettingsProvider>
      <SessionGate>
        <DashboardShell />
      </SessionGate>
    </SettingsProvider>
  );
}
