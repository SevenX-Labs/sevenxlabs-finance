import "server-only";
import { after } from "next/server";
import { sendNotification } from "web-push";
import {
  buildAdminAlertEmail,
  buildClientUpdateEmail,
  buildPaymentReceiptEmail,
  buildPaymentReminderEmail,
  type EmailContent,
  type ReminderInvoice,
} from "@/lib/email-templates";
import type { Portal } from "@/lib/generated/prisma/client";
import {
  formatMoney,
  portalPath,
  REQUEST_STATUSES,
  type PortalTab,
  type RequestStatus,
} from "@/lib/portal";
import { isAvailable } from "@/lib/portal-auth";
import { prisma } from "@/lib/prisma";

/** Email needs both. RESEND_FROM must be on a domain verified with Resend. */
const { RESEND_API_KEY, RESEND_FROM, ADMIN_NOTIFY_EMAIL, VAPID_PRIVATE_KEY } = process.env;
const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

export const emailEnabled = () => Boolean(RESEND_API_KEY && RESEND_FROM);

/** The server posts to these addresses, so only the browsers' own services. */
const PUSH_HOSTS =
  /^(fcm\.googleapis\.com|([a-z0-9-]+\.)*(push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com))$/;

export function isPushEndpoint(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 1000 || !URL.canParse(value)) return false;
  const url = new URL(value);
  return url.protocol === "https:" && !url.port && PUSH_HOSTS.test(url.hostname);
}

/** A simple email with a button, unless `content` is given. Returns false when it failed. */
export async function sendEmail(
  to: string,
  subject: string,
  lines: string[],
  link: { label: string; url: string } | null,
  content?: EmailContent
): Promise<boolean> {
  if (!emailEnabled() || !to) return false;
  const { html, text } =
    content ?? buildClientUpdateEmail({ heading: subject, bodyLines: lines, link });
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: RESEND_FROM,
        to: [to],
        subject: subject.replace(/\s+/g, " ").slice(0, 200),
        html,
        text,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) console.error("Portal email failed:", res.status, await res.text());
    return res.ok;
  } catch (error) {
    console.error("Portal email failed:", error);
    return false;
  }
}

async function sendPush(portalId: string, message: { title: string; body: string; url: string }) {
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) return;
  const devices = await prisma.portalPushDevice.findMany({ where: { portalId } });
  await Promise.all(
    devices.map(async ({ endpoint, p256dh, auth }) => {
      try {
        await sendNotification(
          { endpoint, keys: { p256dh, auth } },
          JSON.stringify(message),
          {
            vapidDetails: {
              subject: "https://sevenxlabs.in",
              publicKey: VAPID_PUBLIC_KEY,
              privateKey: VAPID_PRIVATE_KEY,
            },
            timeout: 10_000,
          }
        );
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          await prisma.portalPushDevice.deleteMany({ where: { endpoint } }); // unsubscribed
        } else {
          console.error("Portal push failed:", status ?? error);
        }
      }
    })
  );
}

const STATUS_TEXT: Record<RequestStatus, string> = {
  pending_review: "is open again and waiting for review",
  accepted: "was accepted",
  in_progress: "is now in progress",
  done: "is done",
  declined: "was declined",
};

/** Tells the client by push and email, once the response has been sent. */
export function notifyRequestStatus(
  portal: Pick<Portal, "id" | "slug" | "clientEmail" | "isActive" | "allowTaskRequests">,
  request: { title: string; status: string; declineReason: string },
  origin: string
) {
  if (!portal.isActive || !portal.allowTaskRequests) return;
  const status = request.status as RequestStatus;
  const text = `“${request.title}” ${STATUS_TEXT[status]}.`;
  const reason =
    status === "declined" && request.declineReason ? [`Reason: ${request.declineReason}`] : [];
  const path = `${portalPath(portal.slug)}?tab=tasks`;
  after(async () => {
    try {
      await Promise.all([
        sendPush(portal.id, {
          title: `Request ${REQUEST_STATUSES[status].toLowerCase()}`,
          body: [text, ...reason].join(" ").slice(0, 300),
          url: path,
        }),
        sendEmail(
          portal.clientEmail,
          `Request ${REQUEST_STATUSES[status].toLowerCase()}: ${request.title}`,
          ["Hello,", `Your request ${text}`, ...reason],
          { label: "Open your portal", url: `${origin}${path}` }
        ),
      ]);
    } catch (error) {
      console.error("Portal notification failed:", error);
    }
  });
}

/** Emails the agency owner (`ADMIN_NOTIFY_EMAIL`), once the response has been sent. */
export function notifyAdmin(
  subject: string,
  rows: readonly (readonly [string, string])[],
  link: { label: string; url: string },
  subtitle?: string
) {
  const to = ADMIN_NOTIFY_EMAIL?.trim();
  if (!to || !emailEnabled()) return;
  after(() =>
    sendEmail(
      to,
      subject,
      [],
      null,
      buildAdminAlertEmail({
        title: subject,
        subtitle,
        rows,
        ctaLabel: link.label,
        ctaUrl: link.url,
      })
    )
  );
}

/**
 * The address of one of the portal's pages, for an email to `to`. Until the
 * client registers it needs their key, which only their own address may get.
 * Null when the link would not work.
 */
function clientLink(portal: Portal, tab: PortalTab, origin: string, to = portal.clientEmail) {
  if (!isAvailable(portal)) return null;
  const registered = portal.passwordHash !== null;
  if (!registered && to.toLowerCase() !== portal.clientEmail.toLowerCase()) return null;
  const url = new URL(portalPath(portal.slug, registered ? null : portal.token), origin);
  if (tab !== "dashboard") url.searchParams.set("tab", tab);
  return url.href;
}

/** Emails the client about something new in their portal, once the response has been sent. */
export function notifyClient(
  portal: Portal,
  tab: PortalTab,
  origin: string,
  { heading, lines, action }: { heading: string; lines: string[]; action: string }
) {
  const url = portal.clientEmail && emailEnabled() ? clientLink(portal, tab, origin) : null;
  if (!url) return;
  after(() =>
    sendEmail(
      portal.clientEmail,
      heading,
      [],
      null,
      buildClientUpdateEmail({
        clientName: portal.clientName,
        heading,
        bodyLines: lines,
        link: { label: action, url },
      })
    )
  );
}

// ─── Payments ────────────────────────────────────────────────────────────────

/** Finance knows clients by name: that of their collection. */
export async function findClientPortal(client: string): Promise<Portal | null> {
  const name = client.trim();
  if (!name) return null;
  return prisma.portal.findFirst({
    where: { collection: { name: { equals: name.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" } } },
  });
}

const paymentsLink = (portal: Portal | null, origin: string, to: string) =>
  portal?.showPayments ? clientLink(portal, "payments", origin, to) : null;

export async function sendPaymentReminder({
  to,
  client,
  portal,
  invoices,
  currency,
  note,
  origin,
}: {
  to: string;
  client: string;
  portal: Portal | null;
  invoices: ReminderInvoice[];
  currency: string;
  note: string;
  origin: string;
}): Promise<boolean> {
  const totalDue = invoices.reduce((sum, i) => sum + i.amount, 0);
  const url = paymentsLink(portal, origin, to);
  return sendEmail(
    to,
    `Payment reminder: ${formatMoney(totalDue, currency)} due to SevenX Labs`,
    [],
    null,
    buildPaymentReminderEmail({
      clientName: portal?.clientName || client,
      invoices,
      totalDue,
      currency,
      portalUrl: url,
      paymentNote: note,
    })
  );
}

/**
 * Thanks the client for a payment: an invoice, or a retainer payment, which may
 * have no invoice. Returns false when nothing was sent. Never throws: the payment
 * is already saved.
 */
export async function sendPaymentReceipt({
  invoiceId,
  retainerPaymentId,
  origin,
}: {
  invoiceId?: string;
  retainerPaymentId?: string;
  origin: string;
}): Promise<boolean> {
  if (!emailEnabled()) return false;
  try {
    const paid = retainerPaymentId
      ? await prisma.retainerPayment
          .findUnique({
            where: { id: retainerPaymentId },
            include: { collection: { select: { name: true } } },
          })
          .then(
            (p) =>
              p?.status === "paid" && {
                client: p.collection.name,
                invoiceNumber: p.referenceNumber,
                description: p.notes || "Retainer",
                amount: p.amount,
                currency: p.currency,
                paidAt: p.paidDate,
              }
          )
      : await prisma.invoice
          .findUnique({ where: { id: invoiceId ?? "" } })
          .then((i) => i?.status === "Paid" && { ...i, currency: "INR" });
    if (!paid) return false;
    const portal = await findClientPortal(paid.client);
    if (!portal?.clientEmail) return false;
    const { invoiceNumber, description, amount, currency } = paid;
    return await sendEmail(
      portal.clientEmail,
      `Payment received: ${formatMoney(amount, currency)}`,
      [],
      null,
      buildPaymentReceiptEmail({
        clientName: portal.clientName || paid.client,
        invoiceNumber,
        description,
        amount,
        currency,
        paidDate: (paid.paidAt ?? new Date()).toISOString(),
        portalUrl: paymentsLink(portal, origin, portal.clientEmail),
      })
    );
  } catch (error) {
    console.error("Payment receipt failed:", error);
    return false;
  }
}
