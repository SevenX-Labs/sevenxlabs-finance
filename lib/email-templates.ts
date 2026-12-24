import { formatDay, formatMoney } from "@/lib/portal";

/**
 * Every email the app sends, as HTML and plain text. All text that comes from
 * people goes through `escapeHtml`; styles are inline because mail apps drop
 * style sheets.
 */
export interface EmailContent {
  html: string;
  text: string;
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const INK = "#18181B";
const MUTED = "#71717A";
const LINE = "#E4E4E7";
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

const paragraph = (text: string) =>
  `<p style="margin:0 0 14px;white-space:pre-line">${escapeHtml(text)}</p>`;
const note = (text: string) =>
  `<p style="margin:0 0 14px;padding:12px 14px;border-radius:10px;background:#F7F8FA;white-space:pre-line">${escapeHtml(text)}</p>`;

function details(rows: readonly (readonly [string, string])[]): string {
  const cell = `padding:9px 0;border-top:1px solid ${LINE};vertical-align:top;font-size:14px`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px;border-bottom:1px solid ${LINE}">${rows
    .map(
      ([label, value]) =>
        `<tr><td style="${cell};padding-right:16px;color:${MUTED};white-space:nowrap">${escapeHtml(label)}</td><td style="${cell};width:100%;white-space:pre-line;word-break:break-word">${escapeHtml(value)}</td></tr>`
    )
    .join("")}</table>`;
}

const rowsText = (rows: readonly (readonly [string, string])[]) =>
  rows.map(([label, value]) => `${label}: ${value}`).join("\n");

function layout({
  title,
  previewText,
  body,
  text,
  cta,
}: {
  title: string;
  /** Shown after the subject in an inbox */
  previewText: string;
  /** HTML that is already escaped */
  body: string;
  text: string[];
  cta: { label: string; url: string } | null;
}): EmailContent {
  const button = cta
    ? `<p style="margin:22px 0 0"><a href="${escapeHtml(cta.url)}" style="display:inline-block;padding:12px 24px;border-radius:999px;background:${INK};color:#FFFFFF;font-size:14px;font-weight:600;text-decoration:none">${escapeHtml(cta.label)}</a></p>`
    : "";
  return {
    html: `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"><title>${escapeHtml(title)}</title></head><body style="margin:0;padding:0;background:#F7F8FA"><div style="display:none;max-height:0;overflow:hidden">${escapeHtml(previewText)}</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F7F8FA"><tr><td align="center" style="padding:32px 16px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;font-family:${FONT};font-size:15px;line-height:1.6;color:${INK};text-align:left"><tr><td style="padding:0 4px 14px;font-size:14px;font-weight:700">SevenX Labs</td></tr><tr><td style="padding:28px;border:1px solid ${LINE};border-radius:16px;background:#FFFFFF"><h1 style="margin:0 0 14px;font-size:20px;line-height:1.35;word-break:break-word">${escapeHtml(title)}</h1>${body}${button}</td></tr></table></td></tr></table></body></html>`,
    text: [title, ...text, ...(cta ? [`${cta.label}: ${cta.url}`] : []), "SevenX Labs"].join(
      "\n\n"
    ),
  };
}

/** To the agency owner: something a client did. */
export function buildAdminAlertEmail({
  title,
  subtitle,
  rows,
  previewText,
  ctaLabel,
  ctaUrl,
}: {
  title: string;
  subtitle?: string;
  rows: readonly (readonly [string, string])[];
  previewText?: string;
  ctaLabel: string;
  ctaUrl: string;
}): EmailContent {
  return layout({
    title,
    previewText: previewText ?? subtitle ?? rows.map(([, value]) => value).join(" · ").slice(0, 140),
    body: (subtitle ? paragraph(subtitle) : "") + details(rows),
    text: [...(subtitle ? [subtitle] : []), rowsText(rows)],
    cta: { label: ctaLabel, url: ctaUrl },
  });
}

/** To the client: news about their project. */
export function buildClientUpdateEmail({
  clientName,
  heading,
  bodyLines,
  link,
}: {
  clientName?: string;
  heading: string;
  bodyLines: string[];
  link: { label: string; url: string } | null;
}): EmailContent {
  const lines = clientName ? [`Hi ${clientName},`, ...bodyLines] : bodyLines;
  return layout({
    title: heading,
    previewText: bodyLines[0]?.slice(0, 140) ?? heading,
    body: lines.map(paragraph).join(""),
    text: lines,
    cta: link,
  });
}

export interface ReminderInvoice {
  invoiceNumber: string;
  description: string;
  amount: number;
  /** ISO date; null when the invoice has none */
  dueDate: string | null;
  daysOverdue: number;
}

export function buildPaymentReminderEmail({
  clientName,
  invoices,
  totalDue,
  currency = "INR",
  portalUrl,
  paymentNote,
}: {
  clientName: string;
  invoices: ReminderInvoice[];
  totalDue: number;
  currency?: string;
  /** Null when the client has no portal where they can pay */
  portalUrl: string | null;
  paymentNote?: string;
}): EmailContent {
  const total = formatMoney(totalDue, currency);
  const lines = [
    `Hi ${clientName},`,
    `This is a friendly reminder about ${
      invoices.length === 1 ? "a pending payment" : `${invoices.length} pending payments`
    } of ${total}.`,
  ];
  const closing = "If you have already paid, please ignore this email. Thank you!";
  const when = (i: ReminderInvoice) =>
    [
      i.dueDate && `Due ${formatDay(i.dueDate)}`,
      i.daysOverdue > 0 && `${i.daysOverdue} day${i.daysOverdue === 1 ? "" : "s"} overdue`,
    ]
      .filter(Boolean)
      .join(" · ");
  const cell = `padding:12px 0;border-top:1px solid ${LINE};vertical-align:top;font-size:14px`;
  const table = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 18px">${invoices
    .map(
      (i) =>
        `<tr><td style="${cell};padding-right:16px;word-break:break-word"><strong>${escapeHtml(i.invoiceNumber)}</strong><br>${escapeHtml(i.description)}<br><span style="font-size:13px;color:${i.daysOverdue > 0 ? "#BE123C" : MUTED}">${escapeHtml(when(i))}</span></td><td align="right" style="${cell};font-weight:600;white-space:nowrap">${escapeHtml(formatMoney(i.amount, currency))}</td></tr>`
    )
    .join(
      ""
    )}<tr><td style="${cell};font-weight:700">Total due</td><td align="right" style="${cell};font-size:17px;font-weight:700;white-space:nowrap">${escapeHtml(total)}</td></tr></table>`;
  return layout({
    title: "Payment reminder",
    previewText: `${total} is due`,
    body:
      lines.map(paragraph).join("") +
      table +
      (paymentNote ? note(paymentNote) : "") +
      paragraph(closing),
    text: [
      ...lines,
      invoices
        .map((i) =>
          [i.invoiceNumber, i.description, formatMoney(i.amount, currency), when(i)]
            .filter(Boolean)
            .join(" | ")
        )
        .join("\n"),
      `Total due: ${total}`,
      ...(paymentNote ? [paymentNote] : []),
      closing,
    ],
    cta: portalUrl ? { label: "View and pay", url: portalUrl } : null,
  });
}

export function buildPaymentReceiptEmail({
  clientName,
  invoiceNumber,
  description,
  amount,
  currency = "INR",
  paidDate,
  portalUrl,
}: {
  clientName: string;
  invoiceNumber: string;
  description: string;
  amount: number;
  currency?: string;
  paidDate: string;
  portalUrl: string | null;
}): EmailContent {
  const total = formatMoney(amount, currency);
  const lines = [`Hi ${clientName},`, `Thank you! We have received your payment of ${total}.`];
  const rows = [
    ...(invoiceNumber ? [["Invoice", invoiceNumber] as const] : []),
    ...(description ? [["For", description] as const] : []),
    ["Amount", total] as const,
    ["Paid on", formatDay(paidDate)] as const,
  ];
  return layout({
    title: "Payment received",
    previewText: `We have received ${total}`,
    body: lines.map(paragraph).join("") + details(rows),
    text: [...lines, rowsText(rows)],
    cta: portalUrl ? { label: "View your payments", url: portalUrl } : null,
  });
}
