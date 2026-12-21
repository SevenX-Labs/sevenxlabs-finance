"use client";

import { useMemo, useState } from "react";
import {
  CLIENT_CONCENTRATION,
  EXPENSE_ENTRIES,
  INITIAL_EXPENSE_CATEGORIES,
  INITIAL_INVOICES,
  MONTHLY_CASH_FLOW,
} from "@/data/mock-finance";
import {
  computeAgingBuckets,
  computeKpis,
  computeMonthlyBurnRate,
  computeOutflowSummary,
} from "@/lib/calculations";
import type {
  CapexMode,
  ExpenseCategory,
  ExpenseEntry,
  Invoice,
  NavSectionId,
  NewEntryPayload,
} from "@/types/finance";
import { TopNavbar } from "@/components/layout/top-navbar";
import { Header } from "@/components/layout/header";
import { KpiGrid } from "@/components/dashboard/kpi-grid";
import { CashFlowChart } from "@/components/dashboard/cash-flow-chart";
import { OutflowsBreakdown } from "@/components/dashboard/outflows-breakdown";
import { CashRunwayGauge } from "@/components/dashboard/cash-runway-gauge";
import { ClientConcentration } from "@/components/dashboard/client-concentration";
import { ArAgingBuckets } from "@/components/dashboard/ar-aging-buckets";
import { FinancialInsights } from "@/components/dashboard/financial-insights";
import { InvoicesTable } from "@/components/dashboard/invoices-table";
import { NewEntryModal } from "@/components/dashboard/new-entry-modal";
import { IncomeInvoices } from "@/components/pages/income-invoices";
import { ExpensesDrawings } from "@/components/pages/expenses-drawings";
import { ReceivablesAging } from "@/components/pages/receivables-aging";
import { ClientsPage } from "@/components/pages/clients-page";
import { PLReports } from "@/components/pages/pl-reports";

export function DashboardShell() {
  const [activeSection, setActiveSection] = useState<NavSectionId>("overview");
  const capexMode: CapexMode = "include";
  const [invoices, setInvoices] = useState<Invoice[]>(INITIAL_INVOICES);
  const [expenses, setExpenses] = useState<ExpenseCategory[]>(
    INITIAL_EXPENSE_CATEGORIES
  );
  const [expenseEntries, setExpenseEntries] =
    useState<ExpenseEntry[]>(EXPENSE_ENTRIES);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const outflowSummary = useMemo(
    () => computeOutflowSummary(expenses, capexMode),
    [expenses, capexMode]
  );

  const kpis = useMemo(
    () => computeKpis(invoices, outflowSummary, capexMode),
    [invoices, outflowSummary, capexMode]
  );

  const agingBuckets = useMemo(() => computeAgingBuckets(invoices), [invoices]);

  const burnMetrics = useMemo(
    () => computeMonthlyBurnRate(expenseEntries, 6),
    [expenseEntries]
  );

  const clientStats = useMemo(() => {
    const totals = new Map<string, number>();
    let grandTotal = 0;
    for (const inv of invoices) {
      totals.set(inv.client, (totals.get(inv.client) ?? 0) + inv.amount);
      grandTotal += inv.amount;
    }
    let topName = "";
    let topAmount = 0;
    for (const [name, amt] of totals.entries()) {
      if (amt > topAmount) {
        topName = name;
        topAmount = amt;
      }
    }
    return {
      count: totals.size,
      topName: topName.split(" ")[0] ?? "",
      topSharePct: grandTotal > 0 ? (topAmount / grandTotal) * 100 : 0,
    };
  }, [invoices]);

  const handleMarkPaid = (invoiceId: string) => {
    setInvoices((prev) =>
      prev.map((inv) =>
        inv.id === invoiceId
          ? { ...inv, status: "Paid", daysOutstanding: 0 }
          : inv
      )
    );
  };

  const handleAddInvoice = (inv: Omit<Invoice, "id">) => {
    const newInvoice: Invoice = {
      ...inv,
      id: `inv-${Date.now()}`,
    };
    setInvoices((prev) => [newInvoice, ...prev]);
  };

  const handleAddExpenseEntry = (entry: Omit<ExpenseEntry, "id">) => {
    const newEntry: ExpenseEntry = {
      ...entry,
      id: `exp-${Date.now()}`,
    };
    setExpenseEntries((prev) => [newEntry, ...prev]);

    const mappedType: "business" | "personal" =
      entry.type === "personal" ? "personal" : "business";
    setExpenses((prev) => [
      {
        id: newEntry.id,
        label: entry.item,
        amount: entry.amount,
        type: mappedType,
        isCapex: entry.type === "assets",
        color: "#09090B",
      },
      ...prev,
    ]);
  };

  const handleAddEntry = (payload: NewEntryPayload) => {
    if (payload.kind === "invoice") {
      const nextNum = String(invoices.length + 1).padStart(3, "0");
      const newInvoice: Invoice = {
        id: `inv-${Date.now()}`,
        invoiceNumber: `SXL-INV-${nextNum}`,
        date: "Dec 21",
        client: payload.clientOrCategory,
        description: payload.title,
        amount: payload.amount,
        status: payload.status ?? "Unpaid",
        daysOutstanding: payload.status === "Paid" ? 0 : 1,
      };
      setInvoices((prev) => [newInvoice, ...prev]);
    } else {
      const isPersonal = payload.expenseType === "personal";
      handleAddExpenseEntry({
        date: "Dec 21",
        item: payload.clientOrCategory,
        category: isPersonal ? "Owner Draw" : "Business",
        type: isPersonal ? "personal" : "business",
        amount: payload.amount,
        notes: payload.title,
      });
    }
  };

  const renderContent = () => {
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
          />
        );
      case "clients":
        return (
          <ClientsPage invoices={invoices} onMarkPaid={handleMarkPaid} />
        );
      case "reports":
        return (
          <PLReports invoices={invoices} expenseCategories={expenses} />
        );
      default:
        return (
          <>
            <Header onOpenNewEntry={() => setIsModalOpen(true)} />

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
              <CashFlowChart data={MONTHLY_CASH_FLOW} />
              <OutflowsBreakdown summary={outflowSummary} />
            </section>

            <section className="grid grid-cols-1 gap-5 md:grid-cols-3">
              <CashRunwayGauge
                availableCash={kpis.availableCash}
                monthlyBurnRate={burnMetrics.monthlyBurnRate}
                outstandingReceivables={kpis.outstanding}
              />
              <ClientConcentration clients={CLIENT_CONCENTRATION} />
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
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        invoices={invoices}
      />

      <main className="flex-1 overflow-x-hidden px-4 py-7 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-[1360px] space-y-5">
          {renderContent()}
        </div>
      </main>

      <NewEntryModal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleAddEntry}
      />
    </div>
  );
}
