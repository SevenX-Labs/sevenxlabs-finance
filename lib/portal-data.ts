import "server-only";
import type { Portal } from "@/lib/generated/prisma/client";
import {
  formatMoney,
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
const RECENT = 8;
const REQUEST_NEWS: Record<string, string> = {
  pending_review: "sent",
  accepted: "accepted",
  in_progress: "in progress",
  done: "marked done",
  declined: "declined",
};

/**
 * Everything the client may see, read live. Fields are picked one by one: a
 * payment's notes and anything about other clients stay here, and so do task
 * titles unless the portal's showTasks switch is on.
 */
export async function getPortalData(portal: Portal): Promise<PortalData> {
  const portalId = portal.id;
  const newestFirst = { createdAt: "desc" } as const;
  const [collection, tasks, payments, requests, deliverables, files, messages, submissions] =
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
      portal.allowMessages
        ? prisma.portalMessage.findMany({ where: { portalId }, orderBy: newestFirst, take: 200 })
        : null,
      portal.showPayments
        ? prisma.portalPaymentSubmission.findMany({
            where: { portalId, status: "verified" },
            orderBy: { verifiedAt: "desc" },
            take: RECENT,
            select: { id: true, amount: true, currency: true, verifiedAt: true },
          })
        : null,
    ]);

  // Newest first, from every page the client can open
  const recent: PortalData["recent"] = [];
  const add = (id: string, text: string, date: Date | null) => {
    if (date) recent.push({ id, text, date: date.toISOString() });
  };
  for (const r of requests ?? []) {
    add(r.id, `Request “${r.title}” ${REQUEST_NEWS[r.status] ?? "updated"}`, r.updatedAt);
  }
  for (const d of deliverables ?? []) {
    if (d.status === "completed") add(d.id, `New deliverable shared: “${d.title}”`, d.createdAt);
  }
  for (const f of files ?? []) {
    if (f.uploadedBy === "admin") {
      add(f.id, `New file shared: “${f.fileName}”`, new Date(f.createdAt));
    }
  }
  for (const m of messages ?? []) {
    if (m.sender === "admin") add(m.id, "New message from SevenX Labs", m.createdAt);
  }
  for (const p of submissions ?? []) {
    add(p.id, `Payment of ${formatMoney(p.amount, p.currency)} verified`, p.verifiedAt);
  }
  recent.sort((a, b) => b.date.localeCompare(a.date)).splice(RECENT);

  return {
    name: portal.clientName || collection.name,
    welcomeMessage: portal.welcomeMessage,
    projectStatus: portal.projectStatus as ProjectStatus,
    recent,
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
        items: r.items as string[],
        urgent: r.priority === "high",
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
        // Work in progress is announced, not handed over
        ...(d.status === "completed"
          ? {
              fileName: portal.showFiles ? d.fileName : null,
              fileSize: d.fileSize,
              linkUrl: d.linkUrl,
              note: d.note,
            }
          : { fileName: null, fileSize: null, linkUrl: "", note: "" }),
        createdAt: d.createdAt.toISOString(),
      })) ?? null,
    files,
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

/** The money figures on the admin's overview. */
export async function getPaymentTotals(portal: Portal) {
  const items = await getPayments(portal);
  const { currency, outstanding } = summarise(items);
  const paid = items
    .filter((p) => p.status === "paid" && p.currency === currency)
    .reduce((sum, p) => sum + p.amount, 0);
  return { currency, outstanding, paid };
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

/** All that someone who is not logged in gets to see. */
export async function getClientName(portal: Portal): Promise<string> {
  if (portal.clientName) return portal.clientName;
  const where = { id: portal.collectionId };
  return (await prisma.collection.findUniqueOrThrow({ where, select: { name: true } })).name;
}

/** Bank details: only for the server-rendered page, never a JSON route. */
export async function getPaymentDetails(portal: Portal): Promise<PaymentDetails | null> {
  if (!portal.showPayments || !portal.showPayButton) return null;
  const info = await prisma.paymentInfo.findUnique({
    where: { userId: portal.userId },
    omit: { userId: true, updatedAt: true },
  });
  if (!info) return null;
  const shown = {
    ...info,
    ...(!portal.showUpi && { upiId: "", qrImageUrl: "" }),
    ...(!portal.showBank && { bankName: "", accountHolder: "", accountNumber: "", ifscCode: "" }),
  };
  return shown.upiId || shown.accountNumber ? shown : null;
}
