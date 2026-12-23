import "server-only";
import type { Portal } from "@/lib/generated/prisma/client";
import {
  PORTAL_PERMISSIONS,
  todayIST,
  type PaymentDetails,
  type PortalData,
  type PortalPayment,
  type PortalPermission,
  type ProjectStatus,
  type SharedFile,
} from "@/lib/portal";
import { uploadsEnabled } from "@/lib/portal-files";
import { prisma } from "@/lib/prisma";

const DAY_MS = 86_400_000;

/**
 * Everything the client may see, read live. Fields are picked one by one: a
 * payment's notes and anything about other clients stay here, and so do task
 * titles unless the portal's showTasks switch is on.
 */
export async function getPortalData(portal: Portal): Promise<PortalData> {
  const portalId = portal.id;
  const newestFirst = { createdAt: "desc" } as const;
  const [collection, taskCounts, tasks, payments, requests, deliverables, files, milestones, messages] =
    await Promise.all([
      prisma.collection.findUniqueOrThrow({
        where: { id: portal.collectionId },
        select: {
          name: true,
          retainerAmount: true,
          retainerCurrency: true,
          retainerCycle: true,
        },
      }),
      prisma.workspaceTask.groupBy({
        by: ["status"],
        where: { collectionId: portal.collectionId },
        _count: true,
      }),
      portal.showTasks
        ? prisma.workspaceTask.findMany({
            where: {
              collectionId: portal.collectionId,
              ...(portal.allowTaskRequests && { portalRequest: null }),
            },
            orderBy: { updatedAt: "desc" },
            take: 200,
            select: { id: true, title: true, status: true, updatedAt: true },
          })
        : null,
      portal.showPayments ? getPayments(portal) : null,
      portal.allowTaskRequests
        ? prisma.portalTaskRequest.findMany({ where: { portalId }, orderBy: newestFirst })
        : null,
      portal.showDeliverables
        ? prisma.portalDeliverable.findMany({ where: { portalId }, orderBy: newestFirst })
        : null,
      portal.showFiles ? listSharedFiles(portalId) : null,
      portal.showMilestones
        ? prisma.portalMilestone.findMany({
            where: { portalId },
            orderBy: [{ position: "asc" }, { createdAt: "asc" }],
          })
        : null,
      portal.allowMessages
        ? prisma.portalMessage.findMany({ where: { portalId }, orderBy: newestFirst, take: 200 })
        : null,
    ]);

  const total = taskCounts.reduce((sum, t) => sum + t._count, 0);
  const done = taskCounts.find((t) => t.status === "done")?._count ?? 0;

  return {
    name: collection.name,
    welcomeMessage: portal.welcomeMessage,
    projectStatus: portal.projectStatus as ProjectStatus,
    progress: total > 0 ? { done, total } : null,
    permissions: Object.fromEntries(
      Object.keys(PORTAL_PERMISSIONS).map((k) => [k, portal[k as PortalPermission]])
    ) as Record<PortalPermission, boolean>,
    uploadsEnabled: uploadsEnabled(),
    payments: payments && {
      ...summarise(payments),
      retainer:
        collection.retainerAmount > 0
          ? {
              amount: collection.retainerAmount,
              currency: collection.retainerCurrency,
              cycle: { monthly: "month", quarterly: "quarter", yearly: "year" }[
                collection.retainerCycle
              ],
            }
          : null,
    },
    tasks:
      tasks?.map((t) => ({
        id: t.id,
        title: t.title,
        status: t.status,
        date: t.updatedAt.toISOString(),
      })) ?? null,
    requests:
      requests?.map((r) => ({
        id: r.id,
        type: r.type,
        title: r.title,
        description: r.description,
        status: r.status,
        declineReason: r.declineReason,
        createdAt: r.createdAt.toISOString(),
      })) ?? null,
    deliverables:
      deliverables?.map((d) => ({
        id: d.id,
        title: d.title,
        status: d.status,
        clientStatus: d.clientStatus,
        fileName: portal.showFiles && d.status === "completed" ? d.fileName : null,
        createdAt: d.createdAt.toISOString(),
      })) ?? null,
    files,
    milestones:
      milestones?.map((m) => ({
        id: m.id,
        title: m.title,
        status: m.status,
        dueDate: m.dueDate?.toISOString() ?? null,
      })) ?? null,
    messages:
      messages
        ?.map((m) => ({
          id: m.id,
          sender: m.sender,
          message: m.message,
          createdAt: m.createdAt.toISOString(),
        }))
        .reverse() ?? null,
  };
}

/** Both sides' files. The storage path stays on the server. */
export async function listSharedFiles(portalId: string): Promise<SharedFile[]> {
  const rows = await prisma.portalFile.findMany({
    where: { portalId },
    orderBy: { createdAt: "desc" },
    omit: { portalId: true, filePath: true },
  });
  return rows.map((f) => ({ ...f, createdAt: f.createdAt.toISOString() }));
}

async function getPayments(portal: Portal): Promise<PortalPayment[]> {
  const rows = await prisma.retainerPayment.findMany({
    where: { collectionId: portal.collectionId },
    orderBy: { dueDate: "desc" },
    select: {
      id: true,
      amount: true,
      currency: true,
      dueDate: true,
      paidDate: true,
      status: true,
      referenceNumber: true,
      portalSubmissions: {
        orderBy: { submittedAt: "desc" },
        take: 1,
        select: { status: true, rejectionReason: true },
      },
    },
  });
  // The reference is free text. Only show it when it really is an invoice number.
  const refs = rows.map((r) => r.referenceNumber).filter(Boolean);
  const invoices = refs.length
    ? await prisma.invoice.findMany({
        where: { invoiceNumber: { in: refs } },
        select: { invoiceNumber: true },
      })
    : [];
  const invoiceNumbers = new Set(invoices.map((i) => i.invoiceNumber));
  const today = Date.parse(todayIST());

  return rows.map((r) => {
    const daysLeft = Math.round(
      (Date.parse(r.dueDate.toISOString().slice(0, 10)) - today) / DAY_MS
    );
    return {
      id: r.id,
      amount: r.amount,
      currency: r.currency,
      dueDate: r.dueDate.toISOString(),
      paidDate: r.paidDate?.toISOString() ?? null,
      daysLeft,
      status:
        r.status === "paid" || r.status === "partial"
          ? r.status
          : daysLeft < 0
            ? "overdue"
            : "due",
      invoiceNumber: invoiceNumbers.has(r.referenceNumber) ? r.referenceNumber : null,
      submission: r.portalSubmissions[0] ?? null,
    };
  });
}

function summarise(items: PortalPayment[]) {
  const [year, month] = todayIST().split("-").map(Number);
  const quarter = (y: number, m: number) => y * 4 + Math.floor((m - 1) / 3);
  // Totals only make sense in one currency: the one most recently billed
  const currency = items[0]?.currency ?? "INR";
  const sum = (list: PortalPayment[]) =>
    list
      .filter((p) => p.currency === currency)
      .reduce((total, p) => total + p.amount, 0);
  const open = items.filter((p) => p.status === "due" || p.status === "overdue");

  return {
    currency,
    items,
    paidThisQuarter: sum(
      items.filter((p) => {
        if (p.status !== "paid") return false;
        const [y, m] = (p.paidDate ?? p.dueDate).split("-").map(Number);
        return quarter(y, m) === quarter(year, month);
      })
    ),
    outstanding: sum(open),
    next: open.at(-1) ?? null, // newest first, so the last one is due soonest
  };
}

/** Bank details: only for the server-rendered page, never a JSON route. */
export async function getPaymentDetails(portal: Portal): Promise<PaymentDetails | null> {
  if (!portal.showPayments || !portal.showPayButton) return null;
  const info = await prisma.paymentInfo.findUnique({
    where: { userId: portal.userId },
    omit: { userId: true, updatedAt: true },
  });
  return info && (info.upiId || info.accountNumber) ? info : null;
}
