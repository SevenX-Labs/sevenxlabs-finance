export const CURRENCIES = ["INR", "USD", "EUR", "GBP"] as const;
export const THEMES = ["system", "light", "dark"] as const;
export const ACCENTS = ["emerald", "blue", "purple", "amber"] as const;
export const AUTO_LOCK_OPTIONS = [5, 10, 15, 30, 60] as const;
export const FY_START_OPTIONS = [4, 1] as const;

export interface UserSettings {
  email: string;
  name: string;
  agencyName: string;
  currency: (typeof CURRENCIES)[number];
  fyStartMonth: (typeof FY_START_OPTIONS)[number];
  theme: (typeof THEMES)[number];
  accentColor: (typeof ACCENTS)[number];
  compactMode: boolean;
  autoLockMinutes: (typeof AUTO_LOCK_OPTIONS)[number];
  overdueInvoices: boolean;
  tasksPastDue: boolean;
  lowCashRunway: boolean;
}

export type SettingsPatch = Partial<Omit<UserSettings, "email">>;

export const DEFAULT_SETTINGS: UserSettings = {
  email: "",
  name: "",
  agencyName: "SevenX Labs",
  currency: "INR",
  fyStartMonth: 4,
  theme: "system",
  accentColor: "emerald",
  compactMode: false,
  autoLockMinutes: 15,
  overdueInvoices: true,
  tasksPastDue: true,
  lowCashRunway: true,
};
