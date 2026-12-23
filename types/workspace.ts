export type AppMode = "finance" | "workspace";

export type WorkspaceSectionId =
  | "collections"
  | "tasks"
  | "notes"
  | "links"
  | "vault";

export type CollectionKind = "client" | "internal" | "custom";

export type TaskStatus = "todo" | "in_progress" | "done";

export type TaskPriority = "low" | "medium" | "high";

export interface WorkspaceTask {
  id: string;
  collectionId: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  createdAt: string;
}

export interface WorkspaceNote {
  id: string;
  collectionId: string;
  title: string;
  content: string;
  noteDate: string;
  createdAt: string;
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
}

export interface WorkspaceCollection {
  id: string;
  name: string;
  description: string;
  color: string;
  kind: CollectionKind;
  tasks: WorkspaceTask[];
  notes: WorkspaceNote[];
  links: WorkspaceLink[];
  secrets: WorkspaceSecret[];
  /** Set only while the vault is locked, when `secrets` is withheld. */
  secretCount?: number;
  createdAt: string;
}
