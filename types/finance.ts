export type NavSectionId =
  | "overview"
  | "income"
  | "expenses"
  | "receivables"
  | "clients"
  | "reports";

export type CapexMode = "include" | "exclude";

export type ChartViewMode = "cashflow" | "profitability";

export type InvoiceFilter = "all" | "paid" | "unpaid";

export type InvoiceStatus = "Paid" | "Unpaid";

export interface Invoice {
  id: string;
  invoiceNumber: string;
  date: string;
  issuedAt?: string;
  dueAt?: string | null;
  paidAt?: string | null;
  client: string;
  description: string;
  amount: number;
  status: InvoiceStatus;
  daysOutstanding: number;
}

export interface MonthlyCashFlow {
  month: string;
  received: number;
  billedRevenue?: number;
  receivable?: number;
  bizExpense: number;
  ownerDraw: number;
  netProfit: number;
}

export interface ExpenseCategory {
  id: string;
  label: string;
  amount: number;
  type: "business" | "personal";
  isCapex?: boolean;
  color: string;
}

export interface ClientShare {
  id: string;
  name: string;
  percentage: number;
  revenue: number;
  color: string;
}

export interface AgingBucket {
  id: string;
  label: string;
  sublabel: string;
  amount: number;
  variant: "current" | "watch" | "overdue";
}

export interface KpiMetrics {
  totalInvoiced: number;
  invoiceCount: number;
  monthlyAverage: number;
  cashReceived: number;
  collectionRate: number;
  operatingProfit: number;
  operatingMargin: number;
  outstanding: number;
  unpaidCount: number;
  overdueAmount: number;
  availableCash: number;
}

export interface OutflowSummary {
  totalOutflows: number;
  businessOps: number;
  personalDraws: number;
  businessSharePct: number;
  categories: ExpenseCategory[];
}

export interface NewEntryPayload {
  kind: "invoice" | "expense";
  title: string;
  clientOrCategory: string;
  amount: number;
  status?: InvoiceStatus;
  expenseType?: "business" | "personal";
}

export type ExpenseTabId = "business" | "assets" | "personal";

export interface ExpenseEntry {
  id: string;
  date: string;
  spentAt?: string;
  item: string;
  category: string;
  type: ExpenseTabId;
  amount: number;
  notes: string;
}

export interface PeriodFilter {
  mode: "all" | "year" | "month";
  year?: number;
  month?: number; // 0-indexed (0 = Jan, 11 = Dec)
}

export type PayableStatus = "Upcoming" | "Paid";

export interface Payable {
  id: string;
  billName: string;
  category: string;
  dueDate: string;
  repeat: string;
  amount: number;
  status: PayableStatus;
}
