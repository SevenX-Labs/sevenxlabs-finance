/** Client portal: types, labels and helpers shared by server and browser. */

export const PROJECT_STATUSES = ["active", "on_hold", "completed"] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];
export const REQUEST_PRIORITIES = ["low", "normal", "high"] as const;
export type RequestPriority = (typeof REQUEST_PRIORITIES)[number];
export const MILESTONE_STATUSES = ["done", "in_progress", "upcoming"] as const;
export type MilestoneStatus = (typeof MILESTONE_STATUSES)[number];
export const PAYMENT_METHODS = ["upi", "bank_transfer", "other"] as const;
export type PortalPaymentMethod = (typeof PAYMENT_METHODS)[number];
export const FEEDBACK_TYPES = ["approved", "changes_requested"] as const;

/** Every switch in the portal's Settings tab, in display order. */
export const PORTAL_PERMISSIONS = {
  showPayments: "Show payments",
  showPayButton: "Show pay button",
  showDeliverables: "Show deliverables",
  showFiles: "Show file downloads",
  showMilestones: "Show milestones",
  allowTaskRequests: "Allow task requests",
  allowFeedback: "Allow feedback",
  allowMessages: "Allow messages",
} as const;
export type PortalPermission = keyof typeof PORTAL_PERMISSIONS;

export const LIMITS = {
  title: 200,
  description: 4000,
  message: 4000,
  reason: 1000,
  welcome: 300,
} as const;

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_SCREENSHOT_BYTES = 5 * 1024 * 1024;
export const IMAGE_ACCEPT = ".png,.jpg,.jpeg,.webp";
export const FILE_ACCEPT = `${IMAGE_ACCEPT},.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx`;

// ─── What the client's browser receives ──────────────────────────────────────

export type PortalPaymentStatus = "paid" | "due" | "overdue" | "partial";

export interface PortalPayment {
  id: string;
  amount: number;
  currency: string;
  dueDate: string;
  paidDate: string | null;
  /** Days until due; negative when past. */
  daysLeft: number;
  status: PortalPaymentStatus;
  invoiceNumber: string | null;
  submission: { status: string; rejectionReason: string } | null;
}

export interface PortalData {
  name: string;
  welcomeMessage: string;
  projectStatus: ProjectStatus;
  progress: { done: number; total: number } | null;
  permissions: Record<PortalPermission, boolean>;
  uploadsEnabled: boolean;
  payments: {
    retainer: { amount: number; currency: string; cycle: string } | null;
    currency: string;
    paidThisQuarter: number;
    outstanding: number;
    next: PortalPayment | null;
    items: PortalPayment[];
  } | null;
  requests:
    | {
        id: string;
        title: string;
        priority: string;
        status: string;
        declineReason: string;
        createdAt: string;
      }[]
    | null;
  deliverables:
    | {
        id: string;
        title: string;
        status: string;
        clientStatus: string;
        fileName: string | null;
        createdAt: string;
      }[]
    | null;
  milestones:
    | { id: string; title: string; status: string; dueDate: string | null }[]
    | null;
  messages:
    | { id: string; sender: string; message: string; createdAt: string }[]
    | null;
}

export interface PaymentDetails {
  upiId: string;
  /** The UPI app's own QR picture, without an amount. A fallback. */
  qrImageUrl: string;
  bankName: string;
  accountHolder: string;
  accountNumber: string;
  ifscCode: string;
  additionalNote: string;
}

// ─── Validation ──────────────────────────────────────────────────────────────

const RESERVED_SLUGS = ["admin", "api", "verify", "login", "settings", "portal"];

export function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/[\s-]+/g, "-")
    .slice(0, 50)
    .replace(/^-|-$/g, "");
}

export function slugError(slug: string): string | null {
  if (slug.length < 3 || slug.length > 50) return "Slug must be 3–50 characters.";
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
    return "Slug can only use lowercase letters, numbers and single hyphens.";
  }
  if (RESERVED_SLUGS.includes(slug)) return "That slug is reserved.";
  return null;
}

/** Trims, drops control characters and caps the length. Output is escaped by React. */
export function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "")
    .trim()
    .slice(0, max);
}

export function pick<T extends string>(
  options: readonly T[],
  value: unknown
): T | undefined {
  return options.find((o) => o === value);
}

// ─── Links and formatting ────────────────────────────────────────────────────

/** The key is what grants access. The slug is there to be readable. */
export function portalPath(slug: string, token: string): string {
  return `/portal/${slug}?key=${token}`;
}

export function formatMoney(amount: number, currency = "INR"): string {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${amount}`; // not an ISO currency code
  }
}

const IST = "Asia/Kolkata";

/** Today in India as YYYY-MM-DD. */
export function todayIST(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: IST }).format(new Date());
}

/** For calendar dates, which are stored as noon or midnight UTC. */
export function formatDay(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
export function formatMonth(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** For moments in time. The zone is fixed so server and browser agree. */
export function formatMoment(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: IST,
  });
}

export function dueLabel(daysLeft: number): string {
  if (daysLeft === 0) return "due today";
  const n = Math.abs(daysLeft);
  const days = `${n} day${n === 1 ? "" : "s"}`;
  return daysLeft > 0 ? `due in ${days}` : `overdue by ${days}`;
}

// ─── Activity log ────────────────────────────────────────────────────────────

export type PortalAction =
  | "viewed_portal"
  | "viewed_payment_details"
  | "submitted_task"
  | "submitted_payment"
  | "sent_message"
  | "approved_deliverable"
  | "requested_changes"
  | "downloaded_file";

/** Worth telling the admin about, and the management tab that deals with it. */
export const NOTIFY_ACTIONS: Partial<Record<PortalAction, string>> = {
  submitted_task: "requests",
  submitted_payment: "payments",
  sent_message: "messages",
  approved_deliverable: "deliverables",
  requested_changes: "deliverables",
};

export function describeActivity(action: string, details: unknown): string {
  const d = (details ?? {}) as { title?: string; amount?: number; currency?: string };
  const title = d.title ? `: “${d.title}”` : "";
  switch (action as PortalAction) {
    case "viewed_portal":
      return "Viewed portal";
    case "viewed_payment_details":
      return "Opened payment details";
    case "submitted_task":
      return `Submitted task${title}`;
    case "submitted_payment":
      return `Submitted payment confirmation (${formatMoney(d.amount ?? 0, d.currency)})`;
    case "sent_message":
      return "Sent a message";
    case "approved_deliverable":
      return `Approved deliverable${title}`;
    case "requested_changes":
      return `Requested changes${title}`;
    case "downloaded_file":
      return `Downloaded${title}`;
    default:
      return action;
  }
}
