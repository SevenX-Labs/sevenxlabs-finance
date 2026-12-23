"use client";

import { useSettings } from "@/components/settings/settings-context";
import { Panel, SelectRow } from "@/components/settings/ui";
import { Toggle } from "@/components/ui/toggle";
import type { SettingsPatch } from "@/lib/settings";

type Props = { save: (p: SettingsPatch) => void };

export function AppearanceSection({ save }: Props) {
  const { settings } = useSettings();
  return (
    <Panel>
      <SelectRow
        label="Theme"
        value={settings.theme}
        options={[
          { value: "system", label: "System" },
          { value: "light", label: "Light" },
          { value: "dark", label: "Dark" },
        ]}
        onChange={(theme) => save({ theme })}
      />
      <SelectRow
        label="Accent colour"
        value={settings.accentColor}
        options={[
          { value: "emerald", label: "Emerald" },
          { value: "blue", label: "Blue" },
          { value: "purple", label: "Purple" },
          { value: "amber", label: "Amber" },
        ]}
        onChange={(accentColor) => save({ accentColor })}
      />
      <Toggle
        label="Compact mode"
        description="Tighter spacing"
        checked={settings.compactMode}
        onChange={(compactMode) => save({ compactMode })}
      />
    </Panel>
  );
}

export function NotificationsSection({ save }: Props) {
  const { settings } = useSettings();
  return (
    <>
      <Panel title="Alerts on the overview">
        <Toggle
          label="Overdue invoices"
          description="Unpaid for more than 60 days"
          checked={settings.overdueInvoices}
          onChange={(overdueInvoices) => save({ overdueInvoices })}
        />
        <Toggle
          label="Tasks past due date"
          checked={settings.tasksPastDue}
          onChange={(tasksPastDue) => save({ tasksPastDue })}
        />
        <Toggle
          label="Low cash runway"
          description="Under 30 days"
          checked={settings.lowCashRunway}
          onChange={(lowCashRunway) => save({ lowCashRunway })}
        />
      </Panel>
      <Panel title="Not available yet">
        <Toggle
          disabled
          checked={false}
          label="API key expiring soon"
          description="Vault entries have no expiry date yet"
        />
        <Toggle
          disabled
          checked={false}
          label="Email notifications"
          description="Weekly summary, payments and reminders need an email provider"
        />
      </Panel>
    </>
  );
}
