import "server-only";
import { after } from "next/server";
import { sendNotification } from "web-push";
import type { Portal } from "@/lib/generated/prisma/client";
import { portalPath, REQUEST_STATUSES, type RequestStatus } from "@/lib/portal";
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

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Plain paragraphs, with an optional button. Returns false when it failed. */
export async function sendEmail(
  to: string,
  subject: string,
  lines: string[],
  link: { label: string; url: string }
): Promise<boolean> {
  if (!emailEnabled() || !to) return false;
  const html = `<div style="font-family:sans-serif;font-size:15px;line-height:1.6;color:#111">${lines
    .map((l) => `<p>${escapeHtml(l)}</p>`)
    .join("")}<p><a href="${escapeHtml(
    link.url
  )}" style="display:inline-block;padding:11px 20px;border-radius:8px;background:#2563eb;color:#fff;text-decoration:none">${escapeHtml(
    link.label
  )}</a></p></div>`;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: RESEND_FROM,
        to: [to],
        subject,
        html,
        text: [...lines, link.url].join("\n\n"),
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

/** Sends an email alert to the agency owner (`ADMIN_NOTIFY_EMAIL`) after response. */
export function notifyAdmin(
  subject: string,
  lines: string[],
  link: { label: string; url: string }
) {
  const to = ADMIN_NOTIFY_EMAIL?.trim();
  if (!to || !emailEnabled()) return;
  after(async () => {
    try {
      await sendEmail(to, subject, lines, link);
    } catch (error) {
      console.error("Admin notification failed:", error);
    }
  });
}
