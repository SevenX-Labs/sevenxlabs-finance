"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  Calendar,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type { ExpenseEntry, ExpenseTabId } from "@/types/finance";
import { formatINR } from "@/lib/format";
import { Card } from "@/components/ui/card";

type ExpenseFilterType = "all" | ExpenseTabId;
type DatePreset = "all" | "this_month" | "last_30" | "last_90" | "custom";
type SortOption = "date_desc" | "date_asc" | "amount_desc" | "amount_asc";

interface ExpensesDrawingsProps {
  entries: ExpenseEntry[];
  onAddExpense: (entry: Omit<ExpenseEntry, "id">) => void;
}

const REFERENCE_DATE = new Date("2026-12-21T23:59:59");

const MONTHS: Record<string, number> = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

function parseExpenseDate(dateStr: string): Date {
  // Support ISO "YYYY-MM-DD"
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return new Date(`${dateStr}T12:00:00`);
  }
  // Support short display like "Dec 10"
  const parts = dateStr.trim().split(/\s+/);
  if (parts.length >= 2) {
    const month = MONTHS[parts[0].slice(0, 3).toLowerCase()];
    const day = parseInt(parts[1], 10);
    if (month !== undefined && !Number.isNaN(day)) {
      return new Date(2026, month, day, 12, 0, 0);
    }
  }
  const fallback = new Date(dateStr);
  return Number.isNaN(fallback.getTime()) ? new Date(2026, 0, 1) : fallback;
}

function formatShortDisplayDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
  });
}

const TABS: { id: ExpenseFilterType; label: string }[] = [
  { id: "all", label: "All Expenses" },
  { id: "business", label: "Business" },
  { id: "assets", label: "Assets" },
  { id: "personal", label: "Personal" },
];

const TYPE_BADGE: Record<ExpenseTabId, { text: string; classes: string }> = {
  business: {
    text: "Business",
    classes: "border-zinc-200 bg-zinc-100 text-zinc-900",
  },
  assets: {
    text: "Asset",
    classes: "border-blue-200/80 bg-blue-50 text-blue-700",
  },
  personal: {
    text: "Personal",
    classes: "border-rose-200/80 bg-rose-50 text-rose-700",
  },
};

const DATE_PRESETS: { id: DatePreset; label: string }[] = [
  { id: "all", label: "All Dates" },
  { id: "this_month", label: "This Month" },
  { id: "last_30", label: "Last 30 Days" },
  { id: "last_90", label: "Last 3 Months" },
  { id: "custom", label: "Custom Range" },
];

export function ExpensesDrawings({
  entries,
  onAddExpense,
}: ExpensesDrawingsProps) {
  const [typeFilter, setTypeFilter] = useState<ExpenseFilterType>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [datePreset, setDatePreset] = useState<DatePreset>("all");
  const [customFrom, setCustomFrom] = useState<string>("");
  const [customTo, setCustomTo] = useState<string>("");
  const [sortBy, setSortBy] = useState<SortOption>("date_desc");
  const [search, setSearch] = useState<string>("");
  const [filterOpen, setFilterOpen] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);

  const filterRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (filterRef.current && !filterRef.current.contains(e.target as Node)) {
        setFilterOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const e of entries) {
      set.add(e.category);
    }
    return Array.from(set).sort();
  }, [entries]);

  const bizTotal = useMemo(
    () =>
      entries
        .filter((e) => e.type === "business")
        .reduce((s, e) => s + e.amount, 0),
    [entries]
  );
  const assetTotal = useMemo(
    () =>
      entries
        .filter((e) => e.type === "assets")
        .reduce((s, e) => s + e.amount, 0),
    [entries]
  );
  const personalTotal = useMemo(
    () =>
      entries
        .filter((e) => e.type === "personal")
        .reduce((s, e) => s + e.amount, 0),
    [entries]
  );
  const allTotal = bizTotal + assetTotal + personalTotal;

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return entries
      .filter((e) => {
        if (typeFilter !== "all" && e.type !== typeFilter) return false;
        if (categoryFilter !== "all" && e.category !== categoryFilter) {
          return false;
        }
        if (query) {
          const hit =
            e.item.toLowerCase().includes(query) ||
            e.category.toLowerCase().includes(query) ||
            e.notes.toLowerCase().includes(query) ||
            e.date.toLowerCase().includes(query);
          if (!hit) return false;
        }

        const entryDate = parseExpenseDate(e.date);
        if (datePreset === "this_month") {
          return (
            entryDate.getMonth() === REFERENCE_DATE.getMonth() &&
            entryDate.getFullYear() === REFERENCE_DATE.getFullYear()
          );
        }
        if (datePreset === "last_30") {
          const cutoff = new Date(REFERENCE_DATE);
          cutoff.setDate(cutoff.getDate() - 30);
          return entryDate >= cutoff && entryDate <= REFERENCE_DATE;
        }
        if (datePreset === "last_90") {
          const cutoff = new Date(REFERENCE_DATE);
          cutoff.setDate(cutoff.getDate() - 90);
          return entryDate >= cutoff && entryDate <= REFERENCE_DATE;
        }
        if (datePreset === "custom") {
          if (customFrom) {
            const fromDate = new Date(`${customFrom}T00:00:00`);
            if (entryDate < fromDate) return false;
          }
          if (customTo) {
            const toDate = new Date(`${customTo}T23:59:59`);
            if (entryDate > toDate) return false;
          }
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "amount_desc") return b.amount - a.amount;
        if (sortBy === "amount_asc") return a.amount - b.amount;
        const da = parseExpenseDate(a.date).getTime();
        const db = parseExpenseDate(b.date).getTime();
        return sortBy === "date_asc" ? da - db : db - da;
      });
  }, [
    entries,
    typeFilter,
    categoryFilter,
    search,
    datePreset,
    customFrom,
    customTo,
    sortBy,
  ]);

  const filteredTotal = useMemo(
    () => filtered.reduce((s, e) => s + e.amount, 0),
    [filtered]
  );

  const activeFilterCount =
    (typeFilter !== "all" ? 1 : 0) +
    (categoryFilter !== "all" ? 1 : 0) +
    (datePreset !== "all" ? 1 : 0) +
    (sortBy !== "date_desc" ? 1 : 0);

  const resetFilters = () => {
    setTypeFilter("all");
    setCategoryFilter("all");
    setDatePreset("all");
    setCustomFrom("");
    setCustomTo("");
    setSortBy("date_desc");
    setSearch("");
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <header className="flex flex-col justify-between gap-4 pb-1 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-[28px] font-bold tracking-[-0.03em] text-zinc-950">
            Expenses
          </h1>
          <p className="mt-1 text-[14px] text-zinc-500">
            All business costs, one-time asset purchases, and personal expenses
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-2.5 text-[13.5px] font-semibold text-white shadow-[0_4px_14px_rgba(9,9,11,0.18)] transition-all hover:-translate-y-0.5 hover:bg-zinc-800 active:translate-y-0 sm:w-fit"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          <span>Add Expense</span>
        </button>
      </header>

      {/* Summary Strip */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            id: "all" as const,
            label: "ALL EXPENSES",
            value: formatINR(allTotal),
            count: `${entries.length} entries`,
            dot: "bg-zinc-950",
          },
          {
            id: "business" as const,
            label: "BUSINESS EXPENSES",
            value: formatINR(bizTotal),
            count: `${entries.filter((e) => e.type === "business").length} entries`,
            dot: "bg-zinc-600",
          },
          {
            id: "assets" as const,
            label: "ASSET PURCHASES",
            value: formatINR(assetTotal),
            count: `${entries.filter((e) => e.type === "assets").length} entries`,
            dot: "bg-blue-500",
          },
          {
            id: "personal" as const,
            label: "PERSONAL EXPENSES",
            value: formatINR(personalTotal),
            count: `${entries.filter((e) => e.type === "personal").length} entries`,
            dot: "bg-rose-500",
          },
        ].map((kpi) => {
          const isSelected = typeFilter === kpi.id;
          return (
            <Card
              key={kpi.label}
              hover
              onClick={() => setTypeFilter(kpi.id)}
              className={`w-full px-5 py-4 ${
                isSelected ? "border-zinc-900 ring-1 ring-zinc-900/10" : ""
              }`}
            >
              <div className="flex items-center gap-2">
                <span className={`h-2 w-2 rounded-full ${kpi.dot}`} />
                <span className="font-mono text-[11px] font-semibold tracking-[0.06em] text-zinc-500">
                  {kpi.label}
                </span>
              </div>
              <div className="mt-2.5 font-mono text-[26px] font-bold leading-none tracking-[-0.02em] tabular-nums text-zinc-950">
                {kpi.value}
              </div>
              <div className="mt-1.5 text-[12.5px] text-zinc-500">
                {kpi.count}
              </div>
            </Card>
          );
        })}
      </section>

      {/* Main Card */}
      <Card className="p-5 sm:p-6">
        {/* Toolbar */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Type Tabs (All Expenses default) */}
          <div className="flex items-center gap-1 overflow-x-auto rounded-full border border-zinc-200/80 bg-zinc-100/80 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTypeFilter(tab.id)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-all ${
                  typeFilter === tab.id
                    ? "bg-zinc-950 text-white shadow-sm"
                    : "text-zinc-600 hover:text-zinc-950"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search + Filter Popover Button */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search expense, note..."
                className="w-full rounded-full border border-zinc-200 bg-zinc-50 py-2 pr-3.5 pl-9 text-[13px] text-zinc-900 placeholder:text-zinc-400 transition-colors focus:border-zinc-400 focus:bg-white focus:outline-none sm:w-52"
              />
            </div>

            {/* Filter Box Trigger */}
            <div className="relative" ref={filterRef}>
              <button
                type="button"
                onClick={() => setFilterOpen((prev) => !prev)}
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-[13px] font-medium transition-all ${
                  filterOpen || activeFilterCount > 0
                    ? "border-zinc-950 bg-zinc-950 text-white"
                    : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300 hover:text-zinc-950"
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Filter</span>
                {activeFilterCount > 0 ? (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1 font-mono text-[11px] font-bold text-zinc-950">
                    {activeFilterCount}
                  </span>
                ) : null}
              </button>

              {/* Filter Popover Box */}
              {filterOpen && (
                <div className="animate-scale-in fixed inset-x-4 top-20 z-50 rounded-2xl border border-zinc-200 bg-white p-5 shadow-[0_20px_56px_rgba(9,9,11,0.16)] sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2.5 sm:w-[360px]">
                  <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
                    <div>
                      <div className="text-[14.5px] font-semibold text-zinc-950">
                        Filter Expenses
                      </div>
                      <div className="text-[12px] text-zinc-500">
                        Filter by type, category, date range, or sort order
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFilterOpen(false)}
                      className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
                      aria-label="Close filters"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-4 space-y-4">
                    {/* Type */}
                    <div>
                      <label className="mb-1.5 block text-[12px] font-semibold text-zinc-700">
                        Expense Type
                      </label>
                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                        {TABS.map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setTypeFilter(tab.id)}
                            className={`rounded-lg border px-2.5 py-1.5 text-[12px] font-medium transition-colors ${
                              typeFilter === tab.id
                                ? "border-zinc-950 bg-zinc-950 text-white"
                                : "border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100"
                            }`}
                          >
                            {tab.id === "all" ? "All" : tab.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Category */}
                    <div>
                      <label className="mb-1.5 block text-[12px] font-semibold text-zinc-700">
                        Category
                      </label>
                      <select
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                        className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-[13px] text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none"
                      >
                        <option value="all">All Categories</option>
                        {categories.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Date Range */}
                    <div>
                      <label className="mb-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-zinc-700">
                        <Calendar className="h-3.5 w-3.5 text-zinc-500" />
                        Date Range
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {DATE_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => setDatePreset(preset.id)}
                            className={`rounded-full border px-3 py-1 text-[12px] font-medium transition-colors ${
                              datePreset === preset.id
                                ? "border-zinc-950 bg-zinc-950 text-white"
                                : "border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100"
                            }`}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>

                      {datePreset === "custom" && (
                        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-[11px] font-medium text-zinc-500">
                              From Date
                            </label>
                            <input
                              type="date"
                              value={customFrom}
                              onChange={(e) => setCustomFrom(e.target.value)}
                              className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-2 text-[12.5px] text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-medium text-zinc-500">
                              To Date
                            </label>
                            <input
                              type="date"
                              value={customTo}
                              onChange={(e) => setCustomTo(e.target.value)}
                              className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-2 text-[12.5px] text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Sort */}
                    <div>
                      <label className="mb-1.5 block text-[12px] font-semibold text-zinc-700">
                        Sort By
                      </label>
                      <select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value as SortOption)}
                        className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-[13px] text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none"
                      >
                        <option value="date_desc">Newest First</option>
                        <option value="date_asc">Oldest First</option>
                        <option value="amount_desc">Highest Amount</option>
                        <option value="amount_asc">Lowest Amount</option>
                      </select>
                    </div>
                  </div>

                  {/* Popover Actions */}
                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-zinc-100 pt-3.5">
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-zinc-600 hover:text-zinc-950"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Reset All
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilterOpen(false)}
                      className="rounded-full bg-zinc-950 px-4 py-1.5 text-[12.5px] font-semibold text-white hover:bg-zinc-800"
                    >
                      Done
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Summary Line & Active Filter Chips */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[12.5px] font-medium text-zinc-500">
              Showing{" "}
              <span className="font-semibold text-zinc-900">
                {filtered.length}
              </span>{" "}
              of {entries.length} expenses
            </span>

            {categoryFilter !== "all" && (
              <button
                type="button"
                onClick={() => setCategoryFilter("all")}
                className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11.5px] font-medium text-zinc-700 hover:bg-zinc-200"
              >
                {categoryFilter}
                <X className="h-3 w-3" />
              </button>
            )}

            {datePreset !== "all" && (
              <button
                type="button"
                onClick={() => {
                  setDatePreset("all");
                  setCustomFrom("");
                  setCustomTo("");
                }}
                className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11.5px] font-medium text-zinc-700 hover:bg-zinc-200"
              >
                {datePreset === "custom"
                  ? `${customFrom || "Start"} → ${customTo || "End"}`
                  : DATE_PRESETS.find((d) => d.id === datePreset)?.label}
                <X className="h-3 w-3" />
              </button>
            )}

            {activeFilterCount > 0 || search ? (
              <button
                type="button"
                onClick={resetFilters}
                className="text-[12px] font-semibold text-rose-600 hover:underline"
              >
                Clear
              </button>
            ) : null}
          </div>

          <span className="font-mono text-[13.5px] text-zinc-500">
            Total:{" "}
            <span className="font-bold text-zinc-950 tabular-nums">
              {formatINR(filteredTotal)}
            </span>
          </span>
        </div>

        {/* Desktop Table */}
        <div className="mt-4 hidden overflow-x-auto md:block">
          <table className="w-full min-w-[660px] border-collapse text-left">
            <thead>
              <tr className="border-b border-zinc-200/80 font-mono text-[11px] font-semibold tracking-[0.06em] text-zinc-500">
                <th className="py-3 pr-4">DATE</th>
                <th className="py-3 pr-4">EXPENSE</th>
                <th className="py-3 pr-4">CATEGORY</th>
                <th className="py-3 pr-4">TYPE</th>
                <th className="py-3 pr-4 text-right">AMOUNT (₹)</th>
                <th className="py-3">NOTE</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-[13.5px]">
              {filtered.map((entry) => {
                const badge = TYPE_BADGE[entry.type];
                return (
                  <tr
                    key={entry.id}
                    className="transition-colors hover:bg-zinc-50/90"
                  >
                    <td className="py-4 pr-4 font-mono text-[12.5px] text-zinc-500">
                      {entry.date}
                    </td>
                    <td className="py-4 pr-4 font-semibold text-zinc-900">
                      {entry.item}
                    </td>
                    <td className="py-4 pr-4 text-zinc-600">
                      {entry.category}
                    </td>
                    <td className="py-4 pr-4">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold ${badge.classes}`}
                      >
                        {badge.text}
                      </span>
                    </td>
                    <td className="py-4 pr-4 text-right font-mono text-[14px] font-bold text-zinc-950 tabular-nums">
                      {formatINR(entry.amount)}
                    </td>
                    <td className="py-4 text-zinc-500">
                      {entry.notes || "—"}
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="py-10 text-center text-[14px] text-zinc-500"
                  >
                    No expenses match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Card View */}
        <div className="mt-4 space-y-3 md:hidden">
          {filtered.map((entry) => {
            const badge = TYPE_BADGE[entry.type];
            return (
              <div
                key={entry.id}
                className="rounded-xl border border-zinc-200/80 bg-zinc-50/60 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="truncate text-[14px] font-semibold text-zinc-900">
                      {entry.item}
                    </div>
                    <div className="mt-0.5 font-mono text-[11.5px] text-zinc-500">
                      {entry.date} · {entry.category}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-mono text-[15px] font-bold text-zinc-950 tabular-nums">
                      {formatINR(entry.amount)}
                    </div>
                    <span
                      className={`mt-1 inline-flex items-center rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${badge.classes}`}
                    >
                      {badge.text}
                    </span>
                  </div>
                </div>
                {entry.notes ? (
                  <p className="mt-2.5 border-t border-zinc-200/70 pt-2.5 text-[12.5px] text-zinc-600">
                    {entry.notes}
                  </p>
                ) : null}
              </div>
            );
          })}
          {filtered.length === 0 && (
            <div className="py-8 text-center text-[13.5px] text-zinc-500">
              No expenses match your filters.
            </div>
          )}
        </div>
      </Card>

      {/* Responsive Add Expense Modal */}
      {showAddModal && (
        <AddExpenseModal
          existingCategories={categories}
          onClose={() => setShowAddModal(false)}
          onSubmit={(entry) => {
            onAddExpense(entry);
            setShowAddModal(false);
          }}
        />
      )}
    </div>
  );
}

function AddExpenseModal({
  existingCategories,
  onClose,
  onSubmit,
}: {
  existingCategories: string[];
  onClose: () => void;
  onSubmit: (entry: Omit<ExpenseEntry, "id">) => void;
}) {
  const [type, setType] = useState<ExpenseTabId>("business");
  const [item, setItem] = useState("");
  const [category, setCategory] = useState("AI Tools");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("2026-12-21");
  const [notes, setNotes] = useState("");

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!numericAmount || numericAmount <= 0 || !item.trim()) return;

    onSubmit({
      date: formatShortDisplayDate(date),
      item: item.trim(),
      category: category.trim() || "General",
      type,
      amount: numericAmount,
      notes: notes.trim(),
    });
  };

  return (
    <div
      className="animate-overlay-in fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/45 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-scale-in max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-zinc-200 bg-white p-5 shadow-2xl sm:max-w-lg sm:rounded-2xl sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-[18px] font-bold text-zinc-950">
              Add Expense
            </h2>
            <p className="mt-0.5 text-[13px] text-zinc-500">
              Record a business cost, asset purchase, or personal expense.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Type Switch */}
          <div>
            <label className="mb-1.5 block text-[12.5px] font-semibold text-zinc-700">
              Expense Type
            </label>
            <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-zinc-200/80 bg-zinc-100/80 p-1">
              {(
                [
                  { id: "business", label: "Business" },
                  { id: "assets", label: "Asset" },
                  { id: "personal", label: "Personal" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setType(t.id)}
                  className={`rounded-lg py-2 text-[13px] font-medium transition-all ${
                    type === t.id
                      ? "bg-zinc-950 text-white shadow-sm"
                      : "text-zinc-600 hover:text-zinc-950"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Item */}
          <div>
            <label className="mb-1.5 block text-[12.5px] font-semibold text-zinc-700">
              Expense Name
            </label>
            <input
              type="text"
              required
              value={item}
              onChange={(e) => setItem(e.target.value)}
              placeholder="e.g. Vercel Hosting, Office Internet"
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-[14px] text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:bg-white focus:outline-none"
            />
          </div>

          {/* Amount + Date (Responsive 2-col) */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[12.5px] font-semibold text-zinc-700">
                Amount (₹)
              </label>
              <input
                type="number"
                min="1"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="1500"
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 font-mono text-[14px] text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[12.5px] font-semibold text-zinc-700">
                Date
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-[14px] text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Category (with suggestions) */}
          <div>
            <label className="mb-1.5 block text-[12.5px] font-semibold text-zinc-700">
              Category
            </label>
            <input
              type="text"
              list="expense-category-suggestions"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="e.g. AI Tools, Services, Equipment"
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-[14px] text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:bg-white focus:outline-none"
            />
            <datalist id="expense-category-suggestions">
              {existingCategories.map((cat) => (
                <option key={cat} value={cat} />
              ))}
            </datalist>
          </div>

          {/* Notes */}
          <div>
            <label className="mb-1.5 block text-[12.5px] font-semibold text-zinc-700">
              Note <span className="font-normal text-zinc-400">(optional)</span>
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add any extra details..."
              className="w-full resize-none rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-[14px] text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:bg-white focus:outline-none"
            />
          </div>

          {/* Buttons */}
          <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-full border border-zinc-200 px-5 py-2.5 text-[13.5px] font-medium text-zinc-600 hover:bg-zinc-100 sm:w-auto"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="w-full rounded-full bg-zinc-950 px-6 py-2.5 text-[13.5px] font-semibold text-white hover:bg-zinc-800 sm:w-auto"
            >
              Save Expense
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
