"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Calendar,
  ChevronDown,
  Clock,
  DollarSign,
  LayoutGrid,
  Receipt,
  Search,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import type { Invoice, NavSectionId, PeriodFilter } from "@/types/finance";
import { formatINR } from "@/lib/format";

interface AvailablePeriods {
  years: number[];
  months: { year: number; month: number; label: string }[];
}

interface TopNavbarProps {
  activeSection: NavSectionId;
  onSelectSection: (section: NavSectionId) => void;
  invoices?: Invoice[];
  period?: PeriodFilter;
  onChangePeriod?: (period: PeriodFilter) => void;
  availablePeriods?: AvailablePeriods;
}

const NAV_ITEMS: {
  id: NavSectionId;
  label: string;
  description: string;
  icon: typeof LayoutGrid;
}[] = [
  {
    id: "overview",
    label: "Overview",
    description: "Income, expenses, profit & cash flow",
    icon: LayoutGrid,
  },
  {
    id: "income",
    label: "Income",
    description: "Invoices & payments from clients",
    icon: DollarSign,
  },
  {
    id: "expenses",
    label: "Expenses",
    description: "Business & personal spending",
    icon: Receipt,
  },
  {
    id: "receivables",
    label: "Receivables",
    description: "Money clients still owe you",
    icon: Clock,
  },
  {
    id: "clients",
    label: "Clients",
    description: "Client revenue, share & status",
    icon: Users,
  },
  {
    id: "reports",
    label: "Reports",
    description: "Profit, loss & margin summary",
    icon: TrendingUp,
  },
];

export function TopNavbar({
  activeSection,
  onSelectSection,
  invoices = [],
  period = { mode: "all" },
  onChangePeriod,
  availablePeriods = { years: [2026], months: [] },
}: TopNavbarProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [periodOpen, setPeriodOpen] = useState(false);
  const [query, setQuery] = useState("");
  const periodRef = useRef<HTMLDivElement>(null);

  const periodLabel =
    period.mode === "all"
      ? "All Time"
      : period.mode === "year" && period.year
        ? String(period.year)
        : period.mode === "month" &&
            period.year !== undefined &&
            period.month !== undefined
          ? new Date(Date.UTC(period.year, period.month, 1)).toLocaleDateString(
              "en-US",
              { month: "short", year: "numeric", timeZone: "UTC" }
            )
          : "All Time";

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
        setNotifOpen(false);
      } else if (e.key === "Escape") {
        setSearchOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (periodRef.current && !periodRef.current.contains(e.target as Node)) {
        setPeriodOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelect = (id: NavSectionId) => {
    onSelectSection(id);
    setMobileOpen(false);
    setSearchOpen(false);
    setNotifOpen(false);
    setQuery("");
  };

  const trimmed = query.trim().toLowerCase();
  const matchedNav = NAV_ITEMS.filter(
    (item) =>
      !trimmed ||
      item.label.toLowerCase().includes(trimmed) ||
      item.description.toLowerCase().includes(trimmed)
  );
  const matchedInvoices = trimmed
    ? invoices
        .filter(
          (inv) =>
            inv.invoiceNumber.toLowerCase().includes(trimmed) ||
            inv.client.toLowerCase().includes(trimmed) ||
            inv.description.toLowerCase().includes(trimmed)
        )
        .slice(0, 4)
    : [];

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-zinc-200/70 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Brand */}
          <button
            type="button"
            onClick={() => handleSelect("overview")}
            className="group flex shrink-0 items-center gap-3 text-left"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-zinc-950 font-mono text-[12px] font-bold text-white shadow-sm transition-transform duration-200 group-hover:scale-105">
              7X
            </div>
            <div className="leading-none">
              <div className="font-mono text-[14.5px] font-bold tracking-[0.12em] text-zinc-950">
                SEVENX
              </div>
              <div className="mt-1 font-mono text-[9.5px] font-semibold tracking-[0.22em] text-zinc-500">
                FINANCE
              </div>
            </div>
          </button>

          {/* Center Pill Nav — desktop */}
          <nav
            aria-label="Main menu"
            className="hidden items-center gap-1 rounded-full border border-zinc-200/80 bg-zinc-100/80 p-1.5 shadow-[inset_0_1px_2px_rgba(0,0,0,0.03)] lg:flex"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`relative flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-[13.5px] font-medium transition-all duration-200 ${
                    isActive
                      ? "bg-zinc-950 text-white shadow-[0_2px_8px_rgba(9,9,11,0.18)]"
                      : "text-zinc-600 hover:bg-white/80 hover:text-zinc-950"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? "text-emerald-400" : "text-zinc-400"
                    }`}
                    strokeWidth={1.85}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Actions */}
          <div className="flex shrink-0 items-center gap-2.5">
            {/* Interactive Period Filter Dropdown */}
            <div className="relative hidden sm:block" ref={periodRef}>
              <button
                type="button"
                onClick={() => {
                  setPeriodOpen((prev) => !prev);
                  setNotifOpen(false);
                  setSearchOpen(false);
                }}
                className="flex items-center gap-1.5 rounded-full border border-zinc-200/80 bg-white px-3.5 py-1.5 font-mono text-[12px] font-semibold tracking-[0.03em] text-zinc-800 shadow-xs transition-colors hover:border-zinc-300"
              >
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                <span>{periodLabel}</span>
                <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
              </button>

              {periodOpen && onChangePeriod && (
                <div className="animate-scale-in absolute right-0 mt-2.5 w-60 overflow-hidden rounded-2xl border border-zinc-200 bg-white p-2 shadow-[0_16px_48px_rgba(9,9,11,0.14)]">
                  <button
                    type="button"
                    onClick={() => {
                      onChangePeriod({ mode: "all" });
                      setPeriodOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-[13px] font-medium transition-colors ${
                      period.mode === "all"
                        ? "bg-zinc-950 text-white"
                        : "text-zinc-700 hover:bg-zinc-100"
                    }`}
                  >
                    <span>All Time</span>
                    <Calendar className="h-3.5 w-3.5 opacity-70" />
                  </button>

                  {availablePeriods.years.length > 0 && (
                    <div className="mt-2 border-t border-zinc-100 pt-2">
                      <div className="px-2.5 pb-1 font-mono text-[10px] font-semibold tracking-[0.08em] text-zinc-400 uppercase">
                        By Year
                      </div>
                      <div className="flex flex-wrap gap-1 px-1">
                        {availablePeriods.years.map((year) => (
                          <button
                            key={year}
                            type="button"
                            onClick={() => {
                              onChangePeriod({ mode: "year", year });
                              setPeriodOpen(false);
                            }}
                            className={`rounded-lg px-3 py-1.5 font-mono text-[12px] font-semibold transition-colors ${
                              period.mode === "year" && period.year === year
                                ? "bg-zinc-950 text-white"
                                : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"
                            }`}
                          >
                            {year}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {availablePeriods.months.length > 0 && (
                    <div className="mt-2 border-t border-zinc-100 pt-2">
                      <div className="px-2.5 pb-1 font-mono text-[10px] font-semibold tracking-[0.08em] text-zinc-400 uppercase">
                        By Month
                      </div>
                      <div className="max-h-48 space-y-0.5 overflow-y-auto px-1">
                        {availablePeriods.months.map((m) => {
                          const active =
                            period.mode === "month" &&
                            period.year === m.year &&
                            period.month === m.month;
                          return (
                            <button
                              key={`${m.year}-${m.month}`}
                              type="button"
                              onClick={() => {
                                onChangePeriod({
                                  mode: "month",
                                  year: m.year,
                                  month: m.month,
                                });
                                setPeriodOpen(false);
                              }}
                              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 font-mono text-[12px] font-medium transition-colors ${
                                active
                                  ? "bg-zinc-950 text-white"
                                  : "text-zinc-700 hover:bg-zinc-100"
                              }`}
                            >
                              <span>{m.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              aria-label="Search (Ctrl+K)"
              onClick={() => {
                setSearchOpen(true);
                setNotifOpen(false);
              }}
              className="hidden h-9 w-9 items-center justify-center rounded-full border border-zinc-200/80 bg-white text-zinc-500 shadow-xs transition-all hover:border-zinc-300 hover:text-zinc-950 sm:flex"
            >
              <Search className="h-4 w-4" strokeWidth={1.85} />
            </button>

            <div className="relative" ref={notifRef}>
              <button
                type="button"
                aria-label="Reminders"
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setSearchOpen(false);
                }}
                className="relative flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200/80 bg-white text-zinc-500 shadow-xs transition-all hover:border-zinc-300 hover:text-zinc-950"
              >
                <Bell className="h-4 w-4" strokeWidth={1.85} />
                {overdueInvoices.length > 0 ? (
                  <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />
                ) : null}
              </button>

              {notifOpen && (
                <div className="animate-scale-in absolute right-0 mt-2.5 w-80 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_16px_48px_rgba(9,9,11,0.12)] sm:w-96">
                  <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3">
                    <div>
                      <div className="text-[14px] font-semibold text-zinc-900">
                        Overdue Receivables
                      </div>
                      <div className="text-[12px] text-zinc-500">
                        {overdueInvoices.length} overdue ·{" "}
                        {unpaidInvoices.length} pending payment
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelect("receivables")}
                      className="text-[12px] font-semibold text-zinc-900 hover:underline"
                    >
                      View All
                    </button>
                  </div>
                  <div className="max-h-72 divide-y divide-zinc-100 overflow-y-auto">
                    {overdueInvoices.length > 0 ? (
                      overdueInvoices.map((inv) => (
                        <button
                          key={inv.id}
                          type="button"
                          onClick={() => handleSelect("receivables")}
                          className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-zinc-50"
                        >
                          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                            <AlertTriangle className="h-4 w-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-[13px] font-semibold text-zinc-900">
                                {inv.client}
                              </span>
                              <span className="font-mono text-[13px] font-semibold text-rose-600 tabular-nums">
                                {formatINR(inv.amount)}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[12px] text-zinc-500">
                              {inv.invoiceNumber} · {inv.daysOutstanding} days
                              overdue
                            </div>
                          </div>
                        </button>
                      ))
                    ) : (
                      <div className="px-4 py-6 text-center text-[13px] text-zinc-500">
                        Everyone has paid on time!
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Mobile menu toggle */}
            <button
              type="button"
              aria-label="Menu"
              onClick={() => setMobileOpen(!mobileOpen)}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200/80 bg-white text-zinc-700 lg:hidden"
            >
              {mobileOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet nav dropdown */}
        {mobileOpen && (
          <div className="animate-fade-in border-t border-zinc-200/70 bg-white px-4 py-4 lg:hidden">
            <nav className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={`flex items-center gap-2.5 rounded-xl px-3.5 py-3 text-[13px] font-medium transition-colors ${
                      isActive
                        ? "bg-zinc-950 text-white"
                        : "bg-zinc-100/80 text-zinc-700 hover:bg-zinc-200/70"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? "text-emerald-400" : "text-zinc-500"
                      }`}
                      strokeWidth={1.85}
                    />
                    {item.label}
                  </button>
                );
              })}
            </nav>
            <div className="mt-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  setSearchOpen(true);
                }}
                className="flex flex-1 items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-[13px] text-zinc-500"
              >
                <Search className="h-4 w-4" />
                Find an invoice or page...
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  setPeriodOpen(true);
                }}
                className="flex items-center gap-1.5 rounded-xl bg-zinc-100 px-3.5 py-2.5 font-mono text-[12px] font-semibold text-zinc-700 active:bg-zinc-200"
              >
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                {periodLabel}
                <ChevronDown className="h-3 w-3 text-zinc-400" />
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Mobile Period Filter Modal */}
      {periodOpen && onChangePeriod && (
        <div
          className="animate-overlay-in fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/40 backdrop-blur-xs sm:hidden"
          onClick={() => setPeriodOpen(false)}
        >
          <div
            className="animate-scale-in w-full rounded-t-3xl border border-zinc-200 bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3">
              <h3 className="text-[16px] font-bold text-zinc-950">Filter Period</h3>
              <button
                type="button"
                onClick={() => setPeriodOpen(false)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                onChangePeriod({ mode: "all" });
                setPeriodOpen(false);
              }}
              className={`flex w-full items-center justify-between rounded-xl px-3.5 py-3 text-[14px] font-medium transition-colors ${
                period.mode === "all"
                  ? "bg-zinc-950 text-white"
                  : "text-zinc-700 active:bg-zinc-100"
              }`}
            >
              <span>All Time</span>
              <Calendar className="h-4 w-4 opacity-70" />
            </button>

            {availablePeriods.years.length > 0 && (
              <div className="mt-3 border-t border-zinc-100 pt-3">
                <div className="px-1 pb-2 font-mono text-[10px] font-semibold tracking-[0.08em] text-zinc-400 uppercase">
                  By Year
                </div>
                <div className="flex flex-wrap gap-2">
                  {availablePeriods.years.map((year) => (
                    <button
                      key={year}
                      type="button"
                      onClick={() => {
                        onChangePeriod({ mode: "year", year });
                        setPeriodOpen(false);
                      }}
                      className={`rounded-xl px-4 py-2.5 font-mono text-[13px] font-semibold transition-colors ${
                        period.mode === "year" && period.year === year
                          ? "bg-zinc-950 text-white"
                          : "bg-zinc-100 text-zinc-700 active:bg-zinc-200"
                      }`}
                    >
                      {year}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {availablePeriods.months.length > 0 && (
              <div className="mt-3 border-t border-zinc-100 pt-3">
                <div className="px-1 pb-2 font-mono text-[10px] font-semibold tracking-[0.08em] text-zinc-400 uppercase">
                  By Month
                </div>
                <div className="max-h-48 space-y-1 overflow-y-auto">
                  {availablePeriods.months.map((m) => {
                    const active =
                      period.mode === "month" &&
                      period.year === m.year &&
                      period.month === m.month;
                    return (
                      <button
                        key={`${m.year}-${m.month}`}
                        type="button"
                        onClick={() => {
                          onChangePeriod({
                            mode: "month",
                            year: m.year,
                            month: m.month,
                          });
                          setPeriodOpen(false);
                        }}
                        className={`flex w-full items-center rounded-xl px-3.5 py-2.5 font-mono text-[13px] font-medium transition-colors ${
                          active
                            ? "bg-zinc-950 text-white"
                            : "text-zinc-700 active:bg-zinc-100"
                        }`}
                      >
                        {m.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Search Modal */}
      {searchOpen && (
        <div
          className="animate-overlay-in fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/40 px-0 backdrop-blur-xs sm:items-start sm:px-4 sm:pt-20"
          onClick={() => setSearchOpen(false)}
        >
          <div
            className="animate-scale-in w-full max-w-lg overflow-hidden rounded-t-3xl border border-zinc-200 bg-white shadow-[0_24px_64px_rgba(9,9,11,0.2)] sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 border-b border-zinc-100 px-4 py-3.5">
              <Search className="h-4 w-4 shrink-0 text-zinc-400" />
              <input
                autoFocus
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search pages or clients (e.g. PuretyFarm)..."
                className="flex-1 bg-transparent text-[14px] text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="rounded-md bg-zinc-100 px-2 py-0.5 font-mono text-[11px] font-medium text-zinc-500 hover:bg-zinc-200"
              >
                ESC
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto p-2">
              <div className="px-2.5 py-1.5 font-mono text-[11px] font-semibold tracking-[0.06em] text-zinc-400 uppercase">
                Pages
              </div>
              {matchedNav.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-zinc-100"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-100 text-zinc-700">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="text-[13.5px] font-semibold text-zinc-900">
                          {item.label}
                        </div>
                        <div className="text-[12px] text-zinc-500">
                          {item.description}
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-zinc-400" />
                  </button>
                );
              })}

              {matchedInvoices.length > 0 && (
                <>
                  <div className="mt-2 px-2.5 py-1.5 font-mono text-[11px] font-semibold tracking-[0.06em] text-zinc-400 uppercase">
                    Invoices
                  </div>
                  {matchedInvoices.map((inv) => (
                    <button
                      key={inv.id}
                      type="button"
                      onClick={() => handleSelect("income")}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-zinc-100"
                    >
                      <div>
                        <div className="text-[13.5px] font-semibold text-zinc-900">
                          {inv.client}{" "}
                          <span className="font-mono text-[12px] font-normal text-zinc-500">
                            · {inv.invoiceNumber}
                          </span>
                        </div>
                        <div className="text-[12px] text-zinc-500">
                          {inv.description} · {inv.date}
                        </div>
                      </div>
                      <span className="font-mono text-[13.5px] font-semibold text-zinc-900 tabular-nums">
                        {formatINR(inv.amount)}
                      </span>
                    </button>
                  ))}
                </>
              )}

              {matchedNav.length === 0 && matchedInvoices.length === 0 && (
                <div className="py-8 text-center text-[13px] text-zinc-500">
                  Nothing found for &ldquo;{query}&rdquo;
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
