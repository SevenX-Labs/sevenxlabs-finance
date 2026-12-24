"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import {
  computeAgingBuckets,
  computeMonthlyBurnRate,
} from "@/lib/calculations";
import type {
  ClientShare,
  ExpenseCategory,
  ExpenseEntry,
  Invoice,
  KpiMetrics,
  MonthlyCashFlow,
  NavSectionId,
  OutflowSummary,
  PeriodFilter,
} from "@/types/finance";
import type { PortalPlace } from "@/components/portal/workspace-portals";
import type { AppMode, WorkspaceSectionId } from "@/types/workspace";
import { TopNavbar } from "@/components/layout/top-navbar";
import { Header } from "@/components/layout/header";
import { useSession } from "@/components/auth/session-gate";
import { useSettings } from "@/components/settings/settings-context";
import { AlertsBar } from "@/components/dashboard/alerts-bar";
import { fiscalYearOf } from "@/lib/fiscal-year";
import { KpiGrid } from "@/components/dashboard/kpi-grid";
import { OutflowsBreakdown } from "@/components/dashboard/outflows-breakdown";
import { CashRunwayGauge } from "@/components/dashboard/cash-runway-gauge";
import { ClientConcentration } from "@/components/dashboard/client-concentration";
import { ArAgingBuckets } from "@/components/dashboard/ar-aging-buckets";
import { FinancialInsights } from "@/components/dashboard/financial-insights";
import { InvoicesTable } from "@/components/dashboard/invoices-table";

const TabSkeleton = () => (
  <div className="space-y-4">
    <div className="h-12 w-56 animate-pulse rounded-2xl bg-zinc-200/70" />
    <div className="h-72 animate-pulse rounded-2xl border border-zinc-200/60 bg-white" />
  </div>
);

const CashFlowChart = dynamic(
  () =>
    import("@/components/dashboard/cash-flow-chart").then(
      (m) => m.CashFlowChart
    ),
  { loading: () => <div className="h-80 animate-pulse rounded-2xl bg-white" /> }
);
const IncomeInvoices = dynamic(
  () =>
    import("@/components/pages/income-invoices").then((m) => m.IncomeInvoices),
  { loading: TabSkeleton }
);
const ExpensesDrawings = dynamic(
  () =>
    import("@/components/pages/expenses-drawings").then(
      (m) => m.ExpensesDrawings
    ),
  { loading: TabSkeleton }
);
const ReceivablesAging = dynamic(
  () =>
    import("@/components/pages/receivables-aging").then(
      (m) => m.ReceivablesAging
    ),
  { loading: TabSkeleton }
);
const ClientsPage = dynamic(
  () => import("@/components/pages/clients-page").then((m) => m.ClientsPage),
  { loading: TabSkeleton }
);
const PLReports = dynamic(
  () => import("@/components/pages/pl-reports").then((m) => m.PLReports),
  { loading: TabSkeleton }
);
const WorkspacePortals = dynamic(
  () =>
    import("@/components/portal/workspace-portals").then((m) => m.WorkspacePortals),
  { loading: () => <div className="h-72 animate-pulse rounded-2xl bg-zinc-200/60" /> }
);
const WorkspaceHub = dynamic(
  () =>
    import("@/components/workspace/workspace-hub").then((m) => m.WorkspaceHub),
  { loading: TabSkeleton }
);

const SettingsDrawer = dynamic(() =>
  import("@/components/settings/settings-drawer").then((m) => m.SettingsDrawer)
);

const CLIENT_SHADES = ["#09090B", "#3B82F6", "#8B5CF6", "#10B981", "#F59E0B"];
const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function matchesPeriod(
  isoDate: string | undefined,
  period: PeriodFilter,
  fyStartMonth: number
): boolean {
  if (period.mode === "all") return true;
  if (!isoDate) return true;
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return true;
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth();
  if (period.mode === "year") return fiscalYearOf(y, m, fyStartMonth) === period.year;
  return y === period.year && m === period.month;
}

export function DashboardShell() {
  const [mode, setMode] = useState<AppMode>("finance");
  const [activeSection, setActiveSection] = useState<NavSectionId>("overview");
  const [workspaceSection, setWorkspaceSection] =
    useState<WorkspaceSectionId>("collections");
  const [portalPlace, setPortalPlace] = useState<PortalPlace>({ tab: "portals" });
  const [period, setPeriod] = useState<PeriodFilter>({ mode: "all" });
  const [allInvoices, setAllInvoices] = useState<Invoice[]>([]);
  const [allExpenseEntries, setAllExpenseEntries] = useState<ExpenseEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { settings } = useSettings();
  const { locked } = useSession();
  const { fyStartMonth } = settings;

  // Global keyboard shortcuts (Ctrl/Cmd+1-6 Finance, Ctrl/Cmd+Shift+1-6 Workspace, ? Help)
  useEffect(() => {
    const financeTabs: NavSectionId[] = [
      "overview",
      "income",
      "expenses",
      "receivables",
      "clients",
      "reports",
    ];
    const workspaceTabs: WorkspaceSectionId[] = [
      "collections",
      "tasks",
      "notes",
      "links",
      "vault",
      "portals",
    ];
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (e.key === "?" && !isInput) {
        e.preventDefault();
        setShowShortcuts((prev) => !prev);
        return;
      }
      if (e.key === "Escape") {
        setShowShortcuts(false);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.shiftKey) {
        const idx = parseInt(e.key, 10) - 1;
        if (idx >= 0 && idx < workspaceTabs.length) {
          e.preventDefault();
          setMode("workspace");
          setWorkspaceSection(workspaceTabs[idx]);
        }
        return;
      }
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey) {
        const idx = parseInt(e.key, 10) - 1;
        if (idx >= 0 && idx < financeTabs.length) {
          e.preventDefault();
          setMode("finance");
          setActiveSection(financeTabs[idx]);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const openPortals = (place: PortalPlace) => {
    setMode("workspace");
    setWorkspaceSection("portals");
    setPortalPlace(place);
    window.scrollTo(0, 0);
  };

  const showToast = useCallback((message: string) => {
    setToast(message);
    setTimeout(() => setToast(null), 2400);
  }, []);

  const loadData = useCallback(async () => {
    try {
      setError(null);
      const [invRes, expRes] = await Promise.all([
        fetch("/api/invoices", { cache: "no-store" }),
        fetch("/api/expenses", { cache: "no-store" }),
      ]);
      if (!invRes.ok || !expRes.ok) {
        throw new Error("Could not load data from Supabase.");
      }
      const [invData, expData] = await Promise.all([
        invRes.json() as Promise<Invoice[]>,
        expRes.json() as Promise<ExpenseEntry[]>,
      ]);
      setAllInvoices(invData);
      setAllExpenseEntries(expData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Database load error.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/invoices", { cache: "no-store" }),
      fetch("/api/expenses", { cache: "no-store" }),
    ])
      .then(async ([invRes, expRes]) => {
        if (!invRes.ok || !expRes.ok) {
          throw new Error("Could not load data from Supabase.");
        }
        const [invData, expData] = await Promise.all([
          invRes.json() as Promise<Invoice[]>,
          expRes.json() as Promise<ExpenseEntry[]>,
        ]);
        if (active) {
          setAllInvoices(invData);
          setAllExpenseEntries(expData);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Database load error.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Build available years & months dynamically from live DB records
  const availablePeriods = useMemo(() => {
    const yearSet = new Set<number>();
    const monthMap = new Map<string, { year: number; month: number; label: string }>();

    const track = (iso: string | undefined | null) => {
      if (!iso) return;
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return;
      const year = d.getUTCFullYear();
      const month = d.getUTCMonth();
      yearSet.add(fiscalYearOf(year, month, fyStartMonth));
      const key = `${year}-${String(month).padStart(2, "0")}`;
      if (!monthMap.has(key)) {
        monthMap.set(key, {
          year,
          month,
          label: `${MONTH_SHORT[month]} ${year}`,
        });
      }
    };

    for (const inv of allInvoices) {
      track(inv.issuedAt);
      track(inv.paidAt);
    }
    for (const exp of allExpenseEntries) {
      track(exp.spentAt);
    }

    const years = Array.from(yearSet).sort((a, b) => b - a);
    const months = Array.from(monthMap.entries())
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([, val]) => val);

    return { years, months };
  }, [allInvoices, allExpenseEntries, fyStartMonth]);

  // Period-filtered invoices (by issuedAt) & expenses (by spentAt)
  const invoices = useMemo(
    () => allInvoices.filter((inv) => matchesPeriod(inv.issuedAt, period, fyStartMonth)),
    [allInvoices, period, fyStartMonth]
  );

  const expenseEntries = useMemo(
    () => allExpenseEntries.filter((exp) => matchesPeriod(exp.spentAt, period, fyStartMonth)),
    [allExpenseEntries, period, fyStartMonth]
  );

  // Cash received counted strictly by paidAt (solves Dec 2026 billed -> Jan 2027 paid!)
  const cashReceivedInPeriod = useMemo(() => {
    return allInvoices
      .filter(
        (inv) =>
          inv.status === "Paid" &&
          matchesPeriod(inv.paidAt ?? inv.issuedAt, period, fyStartMonth)
      )
      .reduce((sum, inv) => sum + inv.amount, 0);
  }, [allInvoices, period, fyStartMonth]);

  // Live Expense Categories for Outflows Breakdown & P&L Report
  const expenseCategories = useMemo<ExpenseCategory[]>(() => {
    const map = new Map<
      string,
      { label: string; amount: number; type: "business" | "personal"; isCapex: boolean }
    >();

    for (const exp of expenseEntries) {
      const mappedType: "business" | "personal" =
        exp.type === "personal" ? "personal" : "business";
      const key = `${mappedType}:${exp.category}`;
      const existing = map.get(key);
      if (existing) {
        existing.amount += exp.amount;
        if (exp.type === "assets") existing.isCapex = true;
      } else {
        map.set(key, {
          label: exp.category,
          amount: exp.amount,
          type: mappedType,
          isCapex: exp.type === "assets",
        });
      }
    }

    return Array.from(map.entries())
      .map(([id, val]) => ({
        id,
        label: val.label,
        amount: val.amount,
        type: val.type,
        isCapex: val.isCapex,
        color: val.type === "personal" ? "#E11D48" : "#09090B",
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [expenseEntries]);

  const outflowSummary = useMemo<OutflowSummary>(() => {
    const businessOps = expenseEntries
      .filter((e) => e.type === "business" || e.type === "assets")
      .reduce((sum, e) => sum + e.amount, 0);
    const personalDraws = expenseEntries
      .filter((e) => e.type === "personal")
      .reduce((sum, e) => sum + e.amount, 0);
    const totalOutflows = businessOps + personalDraws;
    const businessSharePct =
      totalOutflows > 0 ? (businessOps / totalOutflows) * 100 : 0;

    return {
      totalOutflows,
      businessOps,
      personalDraws,
      businessSharePct,
      categories: expenseCategories.slice(0, 6),
    };
  }, [expenseEntries, expenseCategories]);

  // Active months count for averages & burn rate
  const activeMonthCount = useMemo(() => {
    if (period.mode === "month") return 1;
    const set = new Set<string>();
    for (const inv of invoices) {
      if (inv.issuedAt) set.add(inv.issuedAt.slice(0, 7));
    }
    for (const exp of expenseEntries) {
      if (exp.spentAt) set.add(exp.spentAt.slice(0, 7));
    }
    return Math.max(set.size, 1);
  }, [invoices, expenseEntries, period.mode]);

  const kpis = useMemo<KpiMetrics>(() => {
    const totalInvoiced = invoices.reduce((sum, i) => sum + i.amount, 0);
    const unpaidInvoices = invoices.filter((i) => i.status === "Unpaid");
    const outstanding = unpaidInvoices.reduce((sum, i) => sum + i.amount, 0);
    const overdueAmount = unpaidInvoices
      .filter((i) => i.daysOutstanding >= 30)
      .reduce((sum, i) => sum + i.amount, 0);

    const operatingProfit = totalInvoiced - outflowSummary.businessOps;
    const operatingMargin =
      totalInvoiced > 0 ? (operatingProfit / totalInvoiced) * 100 : 0;
    const collectionRate =
      totalInvoiced > 0 ? (cashReceivedInPeriod / totalInvoiced) * 100 : 0;
    const availableCash = cashReceivedInPeriod - outflowSummary.totalOutflows;

    return {
      totalInvoiced,
      invoiceCount: invoices.length,
      monthlyAverage: totalInvoiced / activeMonthCount,
      cashReceived: cashReceivedInPeriod,
      collectionRate,
      operatingProfit,
      operatingMargin,
      outstanding,
      unpaidCount: unpaidInvoices.length,
      overdueAmount,
      availableCash,
    };
  }, [invoices, outflowSummary, cashReceivedInPeriod, activeMonthCount]);

  // Live Monthly Cash Flow & Performance chart series derived from DB records
  const monthlyCashFlow = useMemo<MonthlyCashFlow[]>(() => {
    const map = new Map<
      string,
      {
        label: string;
        received: number;
        billedRevenue: number;
        receivable: number;
        bizExpense: number;
        ownerDraw: number;
      }
    >();

    const ensure = (iso: string | undefined | null) => {
      if (!iso) return null;
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) return null;
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth()).padStart(2, "0")}`;
      if (!map.has(key)) {
        map.set(key, {
          label: MONTH_SHORT[d.getUTCMonth()],
          received: 0,
          billedRevenue: 0,
          receivable: 0,
          bizExpense: 0,
          ownerDraw: 0,
        });
      }
      return map.get(key)!;
    };

    // Billed Revenue & Receivables grouped by issuedAt
    for (const inv of invoices) {
      const bucket = ensure(inv.issuedAt);
      if (!bucket) continue;
      bucket.billedRevenue += inv.amount;
      if (inv.status === "Unpaid") {
        bucket.receivable += inv.amount;
      }
    }

    // Actual Cash Received grouped by paidAt
    for (const inv of allInvoices) {
      if (inv.status === "Paid") {
        const paidIso = inv.paidAt ?? inv.issuedAt;
        if (matchesPeriod(paidIso, period, fyStartMonth)) {
          const bucket = ensure(paidIso);
          if (bucket) bucket.received += inv.amount;
        }
      }
    }

    for (const exp of expenseEntries) {
      const bucket = ensure(exp.spentAt);
      if (!bucket) continue;
      if (exp.type === "personal") {
        bucket.ownerDraw += exp.amount;
      } else {
        bucket.bizExpense += exp.amount;
      }
    }

    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, val]) => ({
        month: val.label,
        received: val.received,
        billedRevenue: val.billedRevenue,
        receivable: val.receivable,
        bizExpense: val.bizExpense,
        ownerDraw: val.ownerDraw,
        netProfit: val.billedRevenue - (val.bizExpense + val.ownerDraw),
      }));
  }, [allInvoices, invoices, expenseEntries, period, fyStartMonth]);

  // Live Client Concentration derived from DB records
  const clientConcentration = useMemo<ClientShare[]>(() => {
    const totals = new Map<string, number>();
    let grandTotal = 0;
    for (const inv of invoices) {
      totals.set(inv.client, (totals.get(inv.client) ?? 0) + inv.amount);
      grandTotal += inv.amount;
    }

    return Array.from(totals.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name, revenue], i) => ({
        id: name.toLowerCase().replace(/\s+/g, "-"),
        name: name.replace(/\s+Enterprises$/i, ""),
        percentage: grandTotal > 0 ? (revenue / grandTotal) * 100 : 0,
        revenue,
        color: CLIENT_SHADES[i % CLIENT_SHADES.length],
      }));
  }, [invoices]);

  const agingBuckets = useMemo(() => computeAgingBuckets(invoices), [invoices]);

  const burnMetrics = useMemo(
    () => computeMonthlyBurnRate(expenseEntries, activeMonthCount),
    [expenseEntries, activeMonthCount]
  );

  // Runway for the alert ignores the period filter: it is about today
  const runwayDays = useMemo(() => {
    // Months with any activity, as in activeMonthCount, so both figures agree
    const months = new Set(
      [
        ...allInvoices.map((i) => i.issuedAt),
        ...allExpenseEntries.map((e) => e.spentAt),
      ]
        .filter(Boolean)
        .map((iso) => iso!.slice(0, 7))
    );
    const { dailyBurnRate } = computeMonthlyBurnRate(
      allExpenseEntries,
      months.size
    );
    if (dailyBurnRate <= 0) return null;
    const cash =
      allInvoices
        .filter((i) => i.status === "Paid")
        .reduce((sum, i) => sum + i.amount, 0) -
      allExpenseEntries.reduce((sum, e) => sum + e.amount, 0);
    return Math.max(0, Math.floor(cash / dailyBurnRate));
  }, [allInvoices, allExpenseEntries]);

  const clientStats = useMemo(() => {
    const top = clientConcentration[0];
    return {
      count: clientConcentration.length,
      topName: top ? top.name : "",
      topSharePct: top ? top.percentage : 0,
    };
  }, [clientConcentration]);

  // Live Mutations (Persisted to Supabase Postgres)
  const handleMarkPaid = async (invoiceId: string) => {
    try {
      const todayIso = new Date().toISOString().slice(0, 10);
      const res = await fetch(`/api/invoices/${invoiceId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "Paid", paidAt: todayIso }),
      });
      if (!res.ok) throw new Error("Failed to mark invoice paid.");
      const updated = (await res.json()) as Invoice;
      setAllInvoices((prev) =>
        prev.map((inv) => (inv.id === updated.id ? updated : inv))
      );
      showToast(`Marked ${updated.invoiceNumber} as Paid`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Update failed");
    }
  };

  const handleAddInvoice = async (inv: Omit<Invoice, "id">) => {
    try {
      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceNumber: inv.invoiceNumber,
          client: inv.client,
          description: inv.description,
          amount: inv.amount,
          status: inv.status,
          issuedAt: inv.issuedAt ?? new Date().toISOString().slice(0, 10),
          dueAt: inv.dueAt ?? inv.issuedAt ?? new Date().toISOString().slice(0, 10),
          paidAt: inv.paidAt ?? undefined,
        }),
      });
      if (!res.ok) throw new Error("Failed to save invoice.");
      const created = (await res.json()) as Invoice;
      setAllInvoices((prev) => [created, ...prev]);
      showToast(`Saved ${created.invoiceNumber} to database`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Save failed");
    }
  };

  const handleAddExpenseEntry = async (entry: Omit<ExpenseEntry, "id">) => {
    try {
      const res = await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          item: entry.item,
          category: entry.category,
          type: entry.type,
          amount: entry.amount,
          notes: entry.notes,
          spentAt: entry.spentAt ?? new Date().toISOString().slice(0, 10),
        }),
      });
      if (!res.ok) throw new Error("Failed to save expense.");
      const created = (await res.json()) as ExpenseEntry;
      setAllExpenseEntries((prev) => [created, ...prev]);
      showToast(`Saved "${created.item}" to database`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Save failed");
    }
  };

  const renderContent = () => {
    if (mode === "workspace" && workspaceSection === "portals") {
      return (
        <WorkspacePortals
          place={portalPlace}
          onGo={setPortalPlace}
          notify={showToast}
        />
      );
    }
    if (mode === "workspace") {
      return (
        <WorkspaceHub
          activeSection={workspaceSection}
          onSelectSection={setWorkspaceSection}
          onShowToast={showToast}
          onBillTask={(client, description) => {
            setMode("finance");
            setActiveSection("income");
            showToast(`Ready to bill ${client}: "${description}"`);
          }}
        />
      );
    }

    if (loading) {
      return (
        <div className="space-y-5">
          <div className="h-14 w-64 animate-pulse rounded-2xl bg-zinc-200/70" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[1, 2, 3, 4, 5].map((n) => (
              <div
                key={n}
                className="h-28 animate-pulse rounded-2xl border border-zinc-200/60 bg-white"
              />
            ))}
          </div>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.58fr_1fr]">
            <div className="h-80 animate-pulse rounded-2xl border border-zinc-200/60 bg-white" />
            <div className="h-80 animate-pulse rounded-2xl border border-zinc-200/60 bg-white" />
          </div>
        </div>
      );
    }

    if (error) {
      return (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center">
          <p className="text-[15px] font-semibold text-rose-800">{error}</p>
          <button
            type="button"
            onClick={loadData}
            className="mt-3 rounded-full bg-zinc-950 px-5 py-2 text-[13px] font-semibold text-white"
          >
            Retry
          </button>
        </div>
      );
    }

    switch (activeSection) {
      case "income":
        return (
          <IncomeInvoices
            invoices={invoices}
            onMarkPaid={handleMarkPaid}
            onAddInvoice={handleAddInvoice}
          />
        );
      case "expenses":
        return (
          <ExpensesDrawings
            entries={expenseEntries}
            onAddExpense={handleAddExpenseEntry}
          />
        );
      case "receivables":
        return (
          <ReceivablesAging
            invoices={invoices}
            onMarkPaid={handleMarkPaid}
            onShowToast={showToast}
          />
        );
      case "clients":
        return (
          <ClientsPage invoices={invoices} onMarkPaid={handleMarkPaid} />
        );
      case "reports":
        return (
          <PLReports
            invoices={invoices}
            expenseCategories={expenseCategories}
          />
        );
      default:
        return (
          <>
            <Header agencyName={settings.agencyName} />

            <AlertsBar
              runwayDays={runwayDays}
              onOpenReceivables={() => setActiveSection("receivables")}
              onOpenTasks={() => {
                setMode("workspace");
                setWorkspaceSection("tasks");
              }}
            />

            <KpiGrid metrics={kpis} onNavigate={setActiveSection} />

            <FinancialInsights
              metrics={kpis}
              monthlyBurnRate={burnMetrics.monthlyBurnRate}
              dailyBurnRate={burnMetrics.dailyBurnRate}
              clientCount={clientStats.count}
              topClientName={clientStats.topName}
              topClientSharePct={clientStats.topSharePct}
              onNavigate={setActiveSection}
            />

            <section className="grid grid-cols-1 gap-5 lg:grid-cols-[1.58fr_1fr]">
              <CashFlowChart data={monthlyCashFlow} />
              <OutflowsBreakdown summary={outflowSummary} />
            </section>

            <section className="grid grid-cols-1 gap-5 md:grid-cols-3">
              <CashRunwayGauge
                availableCash={kpis.availableCash}
                monthlyBurnRate={burnMetrics.monthlyBurnRate}
                outstandingReceivables={kpis.outstanding}
              />
              <ClientConcentration clients={clientConcentration} />
              <ArAgingBuckets
                buckets={agingBuckets}
                onNavigate={setActiveSection}
              />
            </section>

            <InvoicesTable invoices={invoices} onMarkPaid={handleMarkPaid} />
          </>
        );
    }
  };

  return (
    <div className="flex min-h-screen flex-col text-[#09090B]">
      <TopNavbar
        mode={mode}
        onChangeMode={setMode}
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        workspaceSection={workspaceSection}
        onSelectWorkspaceSection={(section) =>
          // The nav always leads to the list, also from inside a portal
          section === "portals" ? openPortals({ tab: "portals" }) : setWorkspaceSection(section)
        }
        onOpenPortals={openPortals}
        invoices={allInvoices}
        period={period}
        onChangePeriod={setPeriod}
        availablePeriods={availablePeriods}
        fyStartMonth={fyStartMonth}
        onOpenSettings={() => setSettingsOpen(true)}
      />

      <main className="flex-1 overflow-x-hidden px-4 pt-5 pb-24 sm:px-6 sm:pt-7 lg:px-8 xl:pb-8">
        {/* Remount on currency change so memoised amounts are reformatted */}
        <div key={settings.currency} className="mx-auto max-w-[1360px] space-y-5">
          {renderContent()}
        </div>
      </main>

      {toast && (
        <div className="animate-fade-in fixed right-4 bottom-20 z-50 rounded-full bg-zinc-950 px-4 py-2.5 text-[13px] font-medium text-white shadow-xl xl:right-5 xl:bottom-5">
          {toast}
        </div>
      )}

      {/* A modal dialog would sit above the lock screen, so drop it on lock */}
      {settingsOpen && !locked && (
        <SettingsDrawer
          onClose={() => setSettingsOpen(false)}
          onOpenPortals={(tab) => {
            setSettingsOpen(false);
            openPortals({ tab });
          }}
        />
      )}

      {showShortcuts && (
        <div
          className="animate-overlay-in fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-xs"
          onClick={() => setShowShortcuts(false)}
        >
          <div
            className="animate-scale-in w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <h2 className="text-[16px] font-bold text-zinc-950">
                Keyboard Shortcuts
              </h2>
              <button
                type="button"
                onClick={() => setShowShortcuts(false)}
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-2.5 text-[13px]">
              {[
                { key: "Ctrl / ⌘ + K", desc: "Global search & quick jump" },
                { key: "Ctrl / ⌘ + 1–6", desc: "Switch Finance tabs" },
                { key: "Ctrl / ⌘ + Shift + 1–6", desc: "Switch Workspace tabs" },
                { key: "?", desc: "Toggle this shortcuts guide" },
                { key: "Esc", desc: "Close open dialogs" },
              ].map((row) => (
                <div
                  key={row.key}
                  className="flex items-center justify-between rounded-lg bg-zinc-50 px-3 py-2"
                >
                  <span className="text-zinc-600">{row.desc}</span>
                  <kbd className="rounded-md border border-zinc-200 bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-zinc-800">
                    {row.key}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
