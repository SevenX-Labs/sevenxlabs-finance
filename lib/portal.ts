/** Client portal: types, labels and helpers shared by server and browser. */

export const PROJECT_STATUSES = ["active", "on_hold", "completed"] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];
export const REQUEST_PRIORITIES = ["low", "normal", "high"] as const;
export type RequestPriority = (typeof REQUEST_PRIORITIES)[number];
/** What kind of request it is, and the tag its task gets on the board. */
export const REQUEST_TYPES = {
  bug: { icon: "🐛", label: "Bug", plural: "Bugs", tag: "Bug" },
  feature: { icon: "✨", label: "Feature", plural: "Features", tag: "Feature Request" },
  change: { icon: "✏️", label: "Change", plural: "Changes", tag: "Change Request" },
  other: { icon: "📌", label: "Other", plural: "Other", tag: "Client Request" },
} as const;
export type RequestType = keyof typeof REQUEST_TYPES;
export const REQUEST_TYPE_IDS = Object.keys(REQUEST_TYPES) as RequestType[];
export const requestType = (type: string) => REQUEST_TYPES[pick(REQUEST_TYPE_IDS, type) ?? "other"];
/** Where the admin can move a request from each status. */
export const REQUEST_FLOW: Record<RequestStatus, readonly RequestStatus[]> = {
  pending_review: ["accepted", "declined"],
  accepted: ["in_progress", "declined"],
  in_progress: ["done"],
  done: [],
  declined: ["pending_review"],
};
export const REQUEST_STATUSES = {
  pending_review: "Pending",
  accepted: "Accepted",
  in_progress: "In progress",
  done: "Done",
  declined: "Declined",
} as const;
export type RequestStatus = keyof typeof REQUEST_STATUSES;
export const REQUEST_STATUS_IDS = Object.keys(REQUEST_STATUSES) as RequestStatus[];

/** What a shared file is for. */
export const FILE_PURPOSES = {
  brief: "Brief",
  contract: "Contract",
  assets: "Assets",
  report: "Report",
  invoice: "Invoice",
  other: "Other",
} as const;
export type FilePurpose = keyof typeof FILE_PURPOSES;
export const FILE_PURPOSE_IDS = Object.keys(FILE_PURPOSES) as FilePurpose[];
export const PAYMENT_METHODS = ["upi", "bank_transfer", "other"] as const;
export type PortalPaymentMethod = (typeof PAYMENT_METHODS)[number];
export const FEEDBACK_TYPES = ["approved", "changes_requested"] as const;

/** Every switch in the portal's Settings tab, in display order. */
export const PORTAL_PERMISSIONS = {
  showPayments: "Show payments",
  showPayButton: "Show pay button",
  showUpi: "Offer UPI (QR and app)",
  showBank: "Offer bank transfer",
  showDeliverables: "Show deliverables",
  showFiles: "Show files and downloads",
  showTasks: "Show your board's task titles and status",
  allowTaskRequests: "Allow task requests",
  allowFeedback: "Allow feedback",
  allowMessages: "Allow messages",
} as const;
export type PortalPermission = keyof typeof PORTAL_PERMISSIONS;

export const LIMITS = {
  name: 100,
  title: 200,
  description: 4000,
  message: 4000,
  reason: 1000,
  note: 500,
  items: 100,
  item: 300,
  attachments: 10,
  welcome: 300,
} as const;

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_SCREENSHOT_BYTES = 5 * 1024 * 1024;
export const IMAGE_ACCEPT = ".png,.jpg,.jpeg,.webp";
/** Voice notes: what browsers record */
export const VOICE_ACCEPT = ".webm,.m4a,.ogg";
export const isVoice = (name: string) => /\.(webm|m4a|ogg)$/i.test(name);
export const FILE_ACCEPT = `${IMAGE_ACCEPT},.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx`;
/** The Files section also takes archives. */
export const SHARED_FILE_ACCEPT = `${FILE_ACCEPT},.zip`;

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
  /** The team's own tasks, without those made from a request listed below. */
  tasks: { id: string; title: string; status: string; date: string }[] | null;
  requests:
    | {
        id: string;
        type: string;
        title: string;
        description: string;
        items: string[];
        urgent: boolean;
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
        fileSize: number | null;
        linkUrl: string;
        note: string;
        createdAt: string;
      }[]
    | null;
  files: SharedFile[] | null;
  recent: { id: string; text: string; date: string }[];
  messages:
    | { id: string; sender: string; message: string; createdAt: string }[]
    | null;
}

export interface SharedFile {
  id: string;
  uploadedBy: string;
  fileName: string;
  fileSize: number;
  note: string;
  purpose: string;
  createdAt: string;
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

export const PASSWORD_MAX = 100;

/** Spaces around it come from copy and paste, so they never count. */
export const cleanPassword = (value: unknown) => (typeof value === "string" ? value.trim() : "");

export function passwordError(password: string): string | null {
  const digits = /^\d+$/.test(password);
  const letters = /^[\p{L}\p{M}]+$/u.test(password);
  if (password.length < (digits || letters ? 4 : 6)) {
    return digits
      ? "Use at least 4 digits."
      : letters
        ? "Use at least 4 letters."
        : "Use at least 6 characters when you mix letters, numbers or symbols.";
  }
  if (password.length > PASSWORD_MAX) return `Use at most ${PASSWORD_MAX} characters.`;
  return isEasyToGuess(password)
    ? "That one is too easy to guess, like 1234 or 0000. Please choose another."
    : null;
}
export const PASSWORD_HINT =
  "At least 4 digits, or 4 letters, or 6 characters if you mix them.";

/** The first things anyone would try: 0000, 1212, 1234, 4321, abcd and a few words. */
function isEasyToGuess(password: string): boolean {
  const text = password.toLowerCase();
  const steps = new Set([...text].slice(1).map((c, i) => c.charCodeAt(0) - text.charCodeAt(i)));
  return (
    (steps.size === 1 && [0, 1, -1].includes([...steps][0])) ||
    /^(..)\1+$/.test(text) ||
    ["1122", "2580", "1004", "pass", "password", "password1", "password123", "qwerty", "qwerty123",
      "admin", "admin123", "test", "test123", "abc123", "sevenx", "login", "love"].includes(text)
  );
}

/** Trims, drops control characters and caps the length. Output is escaped by React. */
export function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "")
    .trim()
    .slice(0, max);
}

export const isEmail = (v: string) => /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/.test(v);

export function pick<T extends string>(
  options: readonly T[],
  value: unknown
): T | undefined {
  return options.find((o) => o === value);
}

// ─── Links and formatting ────────────────────────────────────────────────────

/** The portal's pages, in menu order. They share one URL: ?tab=payments */
export const PORTAL_TABS = ["dashboard", "payments", "tasks", "files", "messages"] as const;
export type PortalTab = (typeof PORTAL_TABS)[number];

/** The slug is only an address. The key lets the client register, once. */
export const portalPath = (slug: string, setupKey?: string | null) =>
  `/portal/${slug}${setupKey ? `?key=${setupKey}` : ""}`;

/** What the admin sends to the client. */
export const shareMessage = (url: string, registered: boolean) =>
  registered
    ? `Your SevenX Portal\n${url}`
    : `Your SevenX Portal\n${url}\n\nOpen this link and choose your email and password. After that, only your password is needed.`;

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

export function formatBytes(bytes: number): string {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

const IST = "Asia/Kolkata";

/** Today in India as YYYY-MM-DD. */
export function todayIST(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: IST }).format(new Date());
}

const UNTITLED: Record<RequestType, string> = {
  bug: "Bug report",
  feature: "Feature request",
  change: "Change request",
  other: "Request",
};
/** For requests sent as just a screenshot or voice note: "Change request — 24 Dec". */
export const untitledRequest = (type: RequestType) =>
  `${UNTITLED[type]} — ${new Date().toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: IST,
  })}`;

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
  | "registered"
  | "viewed_portal"
  | "viewed_payment_details"
  | "submitted_task"
  | "submitted_task_bug"
  | "submitted_task_feature"
  | "submitted_task_change"
  | "uploaded_file"
  | "submitted_payment"
  | "sent_message"
  | "approved_deliverable"
  | "requested_changes"
  | "downloaded_file";

/** Worth telling the admin about, and the management tab that deals with it. */
export const NOTIFY_ACTIONS: Partial<Record<PortalAction, string>> = {
  registered: "settings",
  submitted_task: "requests",
  submitted_task_bug: "requests",
  submitted_task_feature: "requests",
  submitted_task_change: "requests",
  uploaded_file: "files",
  submitted_payment: "overview",
  sent_message: "messages",
  approved_deliverable: "deliverables",
  requested_changes: "deliverables",
};

export function describeActivity(action: string, details: unknown): string {
  const d = (details ?? {}) as { title?: string; amount?: number; currency?: string };
  const title = d.title ? `: “${d.title}”` : "";
  switch (action as PortalAction) {
    case "registered":
      return "Set up their login";
    case "viewed_portal":
      return "Viewed portal";
    case "viewed_payment_details":
      return "Opened payment details";
    case "submitted_task":
      return `Submitted task${title}`;
    case "submitted_task_bug":
      return `Reported a bug${title}`;
    case "submitted_task_feature":
      return `Requested a feature${title}`;
    case "submitted_task_change":
      return `Requested a change${title}`;
    case "uploaded_file":
      return `Uploaded a file${title}`;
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
