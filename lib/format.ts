import type { UserSettings } from "@/lib/settings";

type Currency = UserSettings["currency"];

const LOCALES: Record<Currency, string> = {
  INR: "en-IN",
  USD: "en-US",
  EUR: "en-IE",
  GBP: "en-GB",
};

function createFormatter(currency: Currency) {
  return new Intl.NumberFormat(LOCALES[currency], {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  });
}

let formatter = createFormatter("INR");
let symbol = "₹";

/** Display symbol only; stored amounts are never converted. */
export function setDisplayCurrency(currency: Currency): void {
  formatter = createFormatter(currency);
  symbol =
    formatter.formatToParts(0).find((p) => p.type === "currency")?.value ?? "";
}

export function currencySymbol(): string {
  return symbol;
}

/** Formats in the currency chosen in Settings (INR by default). */
export function formatINR(amount: number): string {
  return formatter.format(Math.round(amount));
}

export function formatPercent(value: number, decimals = 1): string {
  return `${value.toFixed(decimals)}%`;
}

export function formatShortINR(amount: number): string {
  if (amount >= 1000) {
    const k = amount / 1000;
    return `${symbol}${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return `${symbol}${amount}`;
}
