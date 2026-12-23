export type AppMode = "finance" | "workspace";

export type WorkspaceSectionId =
  | "collections"
  | "tasks"
  | "notes"
  | "links"
  | "vault"
  | "portals";

export type CollectionKind = "client" | "internal" | "custom";

export type TaskStatus = "todo" | "in_progress" | "review" | "done";

export type TaskPriority = "low" | "medium" | "high" | "urgent";

export type RetainerCycle = "monthly" | "quarterly" | "yearly";

export type RetainerPaymentStatus = "pending" | "paid" | "overdue" | "partial";

export interface RetainerPayment {
  id: string;
  collectionId: string;
  amount: number;
  currency: string;
  dueDate: string;
  paidDate: string | null;
  status: RetainerPaymentStatus;
  paymentMethod: string;
  referenceNumber: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceTask {
  id: string;
  collectionId: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  position: number;
  dueDate: string | null;
  createdAt: string;
  updatedAt?: string;
  /** Set when a client asked for this on their portal. */
  clientRequest?: { type: string; description: string };
}

export interface WorkspaceNote {
  id: string;
  collectionId: string;
  title: string;
  content: string;
  noteDate: string;
  createdAt: string;
  updatedAt?: string;
}

export interface WorkspaceLink {
  id: string;
  collectionId: string;
  label: string;
  url: string;
  createdAt: string;
}

export interface WorkspaceSecret {
  id: string;
  collectionId: string;
  service: string;
  username: string;
  url: string;
  notes: string;
  createdAt: string;
  updatedAt?: string;
}

export interface WorkspaceCollection {
  id: string;
  name: string;
  description: string;
  color: string;
  kind: CollectionKind;
  retainerAmount: number;
  retainerCurrency: string;
  retainerDueDay: number;
  retainerCycle: RetainerCycle;
  retainerPayments: RetainerPayment[];
  tasks: WorkspaceTask[];
  notes: WorkspaceNote[];
  links: WorkspaceLink[];
  secrets: WorkspaceSecret[];
  /** Set only while the vault is locked, when `secrets` is withheld. */
  secretCount?: number;
  createdAt: string;
  updatedAt?: string;
}
