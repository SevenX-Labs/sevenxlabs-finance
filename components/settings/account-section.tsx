"use client";

import { useState, type FormEvent } from "react";
import { useSettings } from "@/components/settings/settings-context";
import { Panel, SelectRow, smallButton } from "@/components/settings/ui";
import type { SettingsPatch } from "@/lib/settings";

const CURRENCY_OPTIONS = [
  { value: "INR" as const, label: "₹ INR" },
  { value: "USD" as const, label: "$ USD" },
  { value: "EUR" as const, label: "€ EUR" },
  { value: "GBP" as const, label: "£ GBP" },
];
const FY_OPTIONS = [
  { value: 4 as const, label: "April – March" },
  { value: 1 as const, label: "January – December" },
];

function TextField({
  label,
  initial,
  onSave,
}: {
  label: string;
  initial: string;
  onSave: (value: string) => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <form
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        onSave(value.trim());
      }}
    >
      <label className="block text-[12.5px] font-medium text-zinc-500">
        {label}
        <span className="mt-1.5 flex gap-2">
          <input
            value={value}
            maxLength={120}
            onChange={(e) => setValue(e.target.value)}
            className="min-h-10 min-w-0 flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-[13.5px] text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={value.trim() === initial}
            className={smallButton}
          >
            Save
          </button>
        </span>
      </label>
    </form>
  );
}

export function AccountSection({ save }: { save: (p: SettingsPatch) => void }) {
  const { settings } = useSettings();
  return (
    <>
      <Panel>
        <TextField
          key={`name-${settings.name}`}
          label="Name"
          initial={settings.name}
          onSave={(name) => save({ name })}
        />
        <div>
          <div className="text-[12.5px] font-medium text-zinc-500">Email</div>
          <div className="mt-1 text-[13.5px] break-all text-zinc-900">
            {settings.email}
          </div>
        </div>
        <TextField
          key={`agency-${settings.agencyName}`}
          label="Agency"
          initial={settings.agencyName}
          onSave={(agencyName) => save({ agencyName })}
        />
      </Panel>
      <Panel>
        <SelectRow
          label="Currency"
          value={settings.currency}
          options={CURRENCY_OPTIONS}
          onChange={(currency) => save({ currency })}
        />
        <p className="text-[12px] text-zinc-500">
          Changes the symbol only. Amounts are not converted.
        </p>
        <SelectRow
          label="Financial year"
          value={settings.fyStartMonth}
          options={FY_OPTIONS}
          onChange={(fyStartMonth) => save({ fyStartMonth })}
        />
      </Panel>
    </>
  );
}
