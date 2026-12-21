import type {
  AgingBucket,
  CapexMode,
  ExpenseCategory,
  ExpenseEntry,
  Invoice,
  KpiMetrics,
  OutflowSummary,
} from "@/types/finance";

export interface MonthlyBurnMetrics {
  totalRegularBusinessSpend: number;
  monthlyBurnRate: number;
  dailyBurnRate: number;
  monthsCount: number;
}

/**
 * Computes Monthly Burn Rate from regular business expenses only,
 * excluding one-time asset purchases and personal withdrawals.
 */
export function computeMonthlyBurnRate(
  entries: ExpenseEntry[],
  monthsCount = 6
): MonthlyBurnMetrics {
  const safeMonths = Math.max(monthsCount, 1);
  const totalRegularBusinessSpend = entries
    .filter((entry) => entry.type === "business")
    .reduce((sum, entry) => sum + entry.amount, 0);

  const monthlyBurnRate = totalRegularBusinessSpend / safeMonths;
  const dailyBurnRate = monthlyBurnRate / 30;

  return {
    totalRegularBusinessSpend,
    monthlyBurnRate,
    dailyBurnRate,
    monthsCount: safeMonths,
  };
}

export function computeOutflowSummary(
  categories: ExpenseCategory[],
  capexMode: CapexMode
): OutflowSummary {
  const filtered =
    capexMode === "exclude"
      ? categories.filter((c) => !c.isCapex)
      : categories;

  const businessOps = filtered
    .filter((c) => c.type === "business")
    .reduce((sum, c) => sum + c.amount, 0);

  const personalDraws = filtered
    .filter((c) => c.type === "personal")
    .reduce((sum, c) => sum + c.amount, 0);

  const totalOutflows = businessOps + personalDraws;
  const businessSharePct =
    totalOutflows > 0 ? (businessOps / totalOutflows) * 100 : 0;

  return {
    totalOutflows,
    businessOps,
    personalDraws,
    businessSharePct,
    categories: filtered,
  };
}

export function computeKpis(
  invoices: Invoice[],
  outflows: OutflowSummary,
  capexMode: CapexMode
): KpiMetrics {
  const totalInvoiced = invoices.reduce((sum, inv) => sum + inv.amount, 0);
  const invoiceCount = invoices.length;
  const monthlyAverage = totalInvoiced / 6;

  const paidInvoices = invoices.filter((inv) => inv.status === "Paid");
  const unpaidInvoices = invoices.filter((inv) => inv.status === "Unpaid");

  const cashReceived = paidInvoices.reduce((sum, inv) => sum + inv.amount, 0);
  const collectionRate =
    totalInvoiced > 0 ? (cashReceived / totalInvoiced) * 100 : 0;

  const outstanding = unpaidInvoices.reduce((sum, inv) => sum + inv.amount, 0);
  const unpaidCount = unpaidInvoices.length;
  const overdueAmount = unpaidInvoices
    .filter((inv) => inv.daysOutstanding >= 30)
    .reduce((sum, inv) => sum + inv.amount, 0);

  const operatingProfit =
    capexMode === "exclude"
      ? totalInvoiced - outflows.businessOps
      : totalInvoiced - outflows.businessOps;

  const operatingMargin =
    totalInvoiced > 0 ? (operatingProfit / totalInvoiced) * 100 : 0;

  const availableCash = cashReceived - outflows.totalOutflows;

  return {
    totalInvoiced,
    invoiceCount,
    monthlyAverage,
    cashReceived,
    collectionRate,
    operatingProfit,
    operatingMargin,
    outstanding,
    unpaidCount,
    overdueAmount,
    availableCash,
  };
}

export function computeAgingBuckets(invoices: Invoice[]): AgingBucket[] {
  const unpaid = invoices.filter((inv) => inv.status === "Unpaid");

  const current = unpaid
    .filter((inv) => inv.daysOutstanding <= 30)
    .reduce((sum, inv) => sum + inv.amount, 0);

  const watch = unpaid
    .filter((inv) => inv.daysOutstanding > 30 && inv.daysOutstanding <= 60)
    .reduce((sum, inv) => sum + inv.amount, 0);

  const overdue = unpaid
    .filter((inv) => inv.daysOutstanding > 60)
    .reduce((sum, inv) => sum + inv.amount, 0);

  return [
    {
      id: "current",
      label: "0 – 30 Days",
      sublabel: "On Time · Recent invoices",
      amount: current,
      variant: "current",
    },
    {
      id: "watch",
      label: "31 – 60 Days",
      sublabel: "Follow Up · Getting delayed",
      amount: watch,
      variant: "watch",
    },
    {
      id: "overdue",
      label: "60+ Days Overdue",
      sublabel: "Action Needed · PuretyFarm",
      amount: overdue,
      variant: "overdue",
    },
  ];
}
