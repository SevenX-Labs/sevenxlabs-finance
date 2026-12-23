"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Calendar,
  CheckSquare,
  ChevronDown,
  Clock,
  DollarSign,
  FolderKanban,
  LayoutGrid,
  Link2,
  NotebookPen,
  Receipt,
  Search,
  Settings,
  ShieldCheck,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import type { Invoice, NavSectionId, PeriodFilter } from "@/types/finance";
import type { AppMode, WorkspaceSectionId } from "@/types/workspace";
import { ProfileMenu } from "@/components/layout/profile-menu";
import { PortalNotificationBadge } from "@/components/portal/portal-notification-badge";
import { fiscalYearLabel } from "@/lib/fiscal-year";
import { formatINR } from "@/lib/format";

interface AvailablePeriods {
  years: number[];
  months: { year: number; month: number; label: string }[];
}

interface TopNavbarProps {
  mode: AppMode;
  onChangeMode: (mode: AppMode) => void;
  activeSection: NavSectionId;
  onSelectSection: (section: NavSectionId) => void;
  workspaceSection: WorkspaceSectionId;
  onSelectWorkspaceSection: (section: WorkspaceSectionId) => void;
  invoices?: Invoice[];
  period?: PeriodFilter;
  onChangePeriod?: (period: PeriodFilter) => void;
  availablePeriods?: AvailablePeriods;
  fyStartMonth: number;
  onOpenSettings: () => void;
}

const FINANCE_NAV_ITEMS: {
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

const WORKSPACE_NAV_ITEMS: {
  id: WorkspaceSectionId;
  label: string;
  description: string;
  icon: typeof FolderKanban;
}[] = [
  {
    id: "collections",
    label: "Collections",
    description: "Client & internal agency collections",
    icon: FolderKanban,
  },
  {
    id: "tasks",
    label: "Tasks",
    description: "All tasks across every collection",
    icon: CheckSquare,
  },
  {
    id: "notes",
    label: "Notes",
    description: "Meeting notes & call decisions",
    icon: NotebookPen,
  },
  {
    id: "links",
    label: "Links",
    description: "Canva, GitHub, panels & key URLs",
    icon: Link2,
  },
  {
    id: "vault",
    label: "Vault",
    description: "Encrypted third-party logins & keys",
    icon: ShieldCheck,
  },
];

export function TopNavbar({
  mode,
  onChangeMode,
  activeSection,
  onSelectSection,
  workspaceSection,
  onSelectWorkspaceSection,
  invoices = [],
  period = { mode: "all" },
  onChangePeriod,
  availablePeriods = { years: [2026], months: [] },
  fyStartMonth,
  onOpenSettings,
}: TopNavbarProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [periodOpen, setPeriodOpen] = useState(false);
  const [query, setQuery] = useState("");
  const periodRef = useRef<HTMLDivElement>(null);

  const periodLabel =
    period.mode === "all"
      ? "All Time"
      : period.mode === "year" && period.year
        ? fiscalYearLabel(period.year, fyStartMonth)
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
        setPeriodOpen(false);
      } else if (e.key === "Escape") {
        setSearchOpen(false);
        setPeriodOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (periodRef.current && !periodRef.current.contains(e.target as Node)) {
        setPeriodOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelectFinance = (id: NavSectionId) => {
    onChangeMode("finance");
    onSelectSection(id);
    setSearchOpen(false);
    setPeriodOpen(false);
    setQuery("");
  };

  const handleSelectWorkspace = (id: WorkspaceSectionId) => {
    onChangeMode("workspace");
    onSelectWorkspaceSection(id);
    setSearchOpen(false);
    setPeriodOpen(false);
    setQuery("");
  };

  const trimmed = query.trim().toLowerCase();
  const matchedNav = FINANCE_NAV_ITEMS.filter(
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
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 w-full border-b border-zinc-200/70 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex h-15 max-w-[1360px] items-center justify-between gap-2 px-3 sm:h-16 sm:gap-3 sm:px-6 lg:px-8">
          {/* Left: Mode Switcher (replaces logo) */}
          <div
            role="tablist"
            aria-label="App mode switcher"
            className="inline-flex shrink-0 items-center rounded-full border border-zinc-200/90 bg-zinc-100/90 p-1 shadow-[inset_0_1px_2px_rgba(0,0,0,0.04)]"
          >
            <button
              type="button"
              role="tab"
              aria-label="Finance"
              aria-selected={mode === "finance"}
              onClick={() => onChangeMode("finance")}
              className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1.5 text-[12.5px] font-semibold transition-all duration-200 sm:px-3.5 sm:text-[13px] ${
                mode === "finance"
                  ? "bg-zinc-950 text-white shadow-sm"
                  : "text-zinc-600 hover:text-zinc-950"
              }`}
            >
              <Wallet className="h-3.5 w-3.5" strokeWidth={2} />
              <span className={mode === "finance" ? "" : "hidden sm:inline"}>
                Finance
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-label="Workspace"
              aria-selected={mode === "workspace"}
              onClick={() => onChangeMode("workspace")}
              className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1.5 text-[12.5px] font-semibold transition-all duration-200 sm:px-3.5 sm:text-[13px] ${
                mode === "workspace"
                  ? "bg-zinc-950 text-white shadow-sm"
                  : "text-zinc-600 hover:text-zinc-950"
              }`}
            >
              <FolderKanban className="h-3.5 w-3.5" strokeWidth={2} />
              <span className={mode === "workspace" ? "" : "hidden sm:inline"}>
                Workspace
              </span>
            </button>
          </div>

          {/* Center Pill Nav — desktop only */}
          {mode === "finance" ? (
            <nav
              aria-label="Finance menu"
              className="hidden items-center gap-1 rounded-full border border-zinc-200/80 bg-zinc-100/80 p-1.5 shadow-[inset_0_1px_2px_rgba(0,0,0,0.03)] lg:flex"
            >
              {FINANCE_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectFinance(item.id)}
                    className={`relative flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-[13.5px] font-medium transition-all duration-200 ${
                      isActive
                        ? "bg-zinc-950 text-white shadow-[0_2px_8px_rgba(9,9,11,0.18)]"
                        : "text-zinc-600 hover:bg-white/80 hover:text-zinc-950"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? "text-accent-400" : "text-zinc-400"
                      }`}
                      strokeWidth={1.85}
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          ) : (
            <nav
              aria-label="Workspace menu"
              className="hidden items-center gap-1 rounded-full border border-zinc-200/80 bg-zinc-100/80 p-1.5 shadow-[inset_0_1px_2px_rgba(0,0,0,0.03)] lg:flex"
            >
              {WORKSPACE_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = workspaceSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectWorkspace(item.id)}
                    className={`relative flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-[13.5px] font-medium transition-all duration-200 ${
                      isActive
                        ? "bg-zinc-950 text-white shadow-[0_2px_8px_rgba(9,9,11,0.18)]"
                        : "text-zinc-600 hover:bg-white/80 hover:text-zinc-950"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? "text-accent-400" : "text-zinc-400"
                      }`}
                      strokeWidth={1.85}
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          )}

          {/* Right Actions */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {mode === "finance" && (
              <div className="relative" ref={periodRef}>
                <button
                  type="button"
                  onClick={() => {
                    setPeriodOpen((prev) => !prev);
                    setSearchOpen(false);
                  }}
                  className="flex items-center gap-1 rounded-full border border-zinc-200/80 bg-white px-2.5 py-1.5 font-mono text-[11.5px] font-semibold tracking-[0.03em] text-zinc-800 shadow-xs transition-colors hover:border-zinc-300 sm:px-3.5 sm:text-[12px]"
                >
                  <span className="hidden h-2 w-2 rounded-full bg-emerald-500 sm:block" />
                  <span className="whitespace-nowrap">{periodLabel}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-zinc-400" />
                </button>

                {periodOpen && onChangePeriod && (
                  <div className="animate-scale-in absolute right-0 mt-2.5 w-58 overflow-hidden rounded-2xl border border-zinc-200 bg-white p-2 shadow-[0_16px_48px_rgba(9,9,11,0.14)] sm:w-60">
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
                              {fiscalYearLabel(year, fyStartMonth)}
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
            )}

            <button
              type="button"
              aria-label="Search (Ctrl+K)"
              onClick={() => {
                setSearchOpen(true);
                setPeriodOpen(false);
              }}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200/80 bg-white text-zinc-500 shadow-xs transition-all hover:border-zinc-300 hover:text-zinc-950"
            >
              <Search className="h-4 w-4" strokeWidth={1.85} />
            </button>

            <PortalNotificationBadge />

            <button
              type="button"
              aria-label="Settings"
              onClick={() => {
                setPeriodOpen(false);
                onOpenSettings();
              }}
              // Where space is tight, the profile menu is the way to Settings
              className="hidden h-9 w-9 min-[1400px]:flex sm:max-lg:flex items-center justify-center rounded-full border border-zinc-200/80 bg-white text-zinc-500 shadow-xs transition-all hover:border-zinc-300 hover:text-zinc-950"
            >
              <Settings className="h-4 w-4" strokeWidth={1.85} />
            </button>

            <ProfileMenu onOpenSettings={onOpenSettings} />
          </div>
        </div>
      </header>

      {/* Mobile & Tablet Floating Icon-Only Bottom Navbar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-40 -translate-x-1/2 lg:hidden"
      >
        <div className="flex items-center gap-1 rounded-full border border-white/10 bg-zinc-950/92 p-1.5 shadow-[0_12px_36px_rgba(9,9,11,0.34)] backdrop-blur-xl">
          {mode === "finance"
            ? FINANCE_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={item.label}
                    title={item.label}
                    onClick={() => handleSelectFinance(item.id)}
                    className={`flex h-11 w-11 items-center justify-center rounded-full transition-all duration-200 active:scale-95 ${
                      isActive
                        ? "bg-white text-zinc-950 shadow-sm"
                        : "text-zinc-400 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <Icon
                      className="h-5 w-5"
                      strokeWidth={isActive ? 2.2 : 1.75}
                    />
                  </button>
                );
              })
            : WORKSPACE_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = workspaceSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={item.label}
                    title={item.label}
                    onClick={() => handleSelectWorkspace(item.id)}
                    className={`flex h-11 w-11 items-center justify-center rounded-full transition-all duration-200 active:scale-95 ${
                      isActive
                        ? "bg-white text-zinc-950 shadow-sm"
                        : "text-zinc-400 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <Icon
                      className="h-5 w-5"
                      strokeWidth={isActive ? 2.2 : 1.75}
                    />
                  </button>
                );
              })}
        </div>
      </nav>

      {/* Search Modal */}
      {searchOpen && (
        <div
          className="animate-overlay-in fixed inset-0 z-50 flex items-start justify-center bg-zinc-950/40 px-4 pt-20 backdrop-blur-xs"
          onClick={() => setSearchOpen(false)}
        >
          <div
            className="animate-scale-in w-full max-w-lg overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-[0_24px_64px_rgba(9,9,11,0.2)]"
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
                Finance
              </div>
              {matchedNav.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectFinance(item.id)}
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

              <div className="mt-2 px-2.5 py-1.5 font-mono text-[11px] font-semibold tracking-[0.06em] text-zinc-400 uppercase">
                Workspace
              </div>
              {WORKSPACE_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectWorkspace(item.id)}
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
                      onClick={() => handleSelectFinance("income")}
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
