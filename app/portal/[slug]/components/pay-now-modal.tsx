"use client";

import { Check, Copy, Landmark, QrCode, Smartphone, X } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  formatMoney,
  formatMonth,
  IMAGE_ACCEPT,
  type PaymentDetails,
  type PortalPayment,
} from "@/lib/portal";
import { send, uploadFile } from "@/lib/portal-client";
import { INPUT, PRIMARY, SECONDARY } from "../../styles";
import { usePortalAction, usePortalBase } from "./portal-provider";
import { ErrorText } from "./section";

export function PayNowModal({
  payment,
  details,
  projectName,
  uploadsEnabled,
  onClose,
}: {
  payment: PortalPayment;
  details: PaymentDetails;
  projectName: string;
  uploadsEnabled: boolean;
  onClose: () => void;
}) {
  const base = usePortalBase();
  const { busy, error, run } = usePortalAction();
  const [sent, setSent] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);

  // A modal <dialog> brings focus trapping, Escape and focus restore with it
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    document.documentElement.style.overflow = "hidden";
    return () => {
      dialog?.close();
      document.documentElement.style.overflow = "";
    };
  }, []);

  const hasUpi = Boolean(details.upiId) && payment.currency === "INR";
  const hasBank = Boolean(details.accountNumber);
  const tabs = [
    ...(hasUpi
      ? ([
          { id: "qr", label: "Scan QR", icon: QrCode },
          { id: "upi", label: "UPI app", icon: Smartphone },
        ] as const)
      : []),
    ...(hasBank ? ([{ id: "bank", label: "Bank", icon: Landmark }] as const) : []),
  ];
  // Nobody can scan their own screen, so phones start with the app. Only ever
  // rendered after a click, so window is there.
  const [tab, setTab] = useState<"qr" | "upi" | "bank">(() =>
    !hasUpi ? "bank" : window.matchMedia("(pointer: coarse)").matches ? "upi" : "qr"
  );
  const [ownQr, setOwnQr] = useState(false);
  const amount = formatMoney(payment.amount, payment.currency);
  const month = formatMonth(payment.dueDate);
  // The UPI ID goes in as is: some apps do not decode %40
  const upiLink = `upi://pay?pa=${details.upiId}&pn=${encodeURIComponent(
    details.accountHolder || "SevenX Labs"
  )}&am=${payment.amount}.00&cu=INR&tn=${encodeURIComponent(
    payment.invoiceNumber ?? `${projectName} ${month}`.slice(0, 50)
  )}`;

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const file = form.get("screenshot");
    const ok = await run(async () => {
      let screenshot;
      if (file instanceof File && file.size > 0) {
        const uploaded = await uploadFile(`${base}/upload`, file, "payments");
        if (!uploaded.ok) return uploaded;
        screenshot = uploaded.data;
      }
      return send(`${base}/payments`, "POST", {
        retainerPaymentId: payment.id,
        paymentMethod: form.get("method"),
        transactionId: form.get("transactionId"),
        screenshot,
      });
    });
    if (ok) setSent(true);
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby="pay-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="drawer m-0 mt-auto max-h-[94dvh] w-full max-w-none overflow-y-auto rounded-t-2xl bg-white p-0 text-[#111111] shadow-2xl sm:m-auto sm:max-w-[460px] sm:rounded-2xl"
    >
      <div className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="pay-title" className="text-[20px] font-semibold">
              {sent ? "Thank you" : `Pay ${amount}`}
            </h2>
            <p className="text-[#666666]">Payment for {month}</p>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="-mt-2 -mr-2 flex h-11 w-11 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {sent ? (
          <div role="status" className="py-8 text-center">
            <Check className="mx-auto h-10 w-10 rounded-full bg-green-50 p-2 text-green-700" />
            <p className="mt-4">
              Payment confirmation submitted. We&apos;ll verify and update shortly.
            </p>
            <button type="button" onClick={onClose} className={`${PRIMARY} mt-6 w-full`}>
              Done
            </button>
          </div>
        ) : (
          <>
            {tabs.length > 1 && (
              <div
                role="group"
                aria-label="How would you like to pay?"
                className="mt-5 flex gap-1 rounded-xl bg-gray-100 p-1"
              >
                {tabs.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={tab === t.id}
                    onClick={() => setTab(t.id)}
                    className={`flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg px-1 text-[13px] font-medium ${
                      tab === t.id
                        ? "bg-white text-[#111111] shadow-sm"
                        : "text-[#666666] hover:text-[#111111]"
                    }`}
                  >
                    <t.icon className="h-4 w-4 shrink-0" /> {t.label}
                  </button>
                ))}
              </div>
            )}
            <div className="mt-3 rounded-xl border border-gray-200 p-4">
              {tab === "qr" && (
                <div className="text-center">
                  {ownQr ? (
                    // eslint-disable-next-line @next/next/no-img-element -- any host
                    <img
                      src={details.qrImageUrl}
                      alt={`UPI QR code for ${details.upiId}`}
                      className="mx-auto h-auto max-h-96 w-full max-w-64 object-contain"
                    />
                  ) : (
                    <QRCodeSVG
                      value={upiLink}
                      size={216}
                      marginSize={2}
                      title={`UPI QR code for ${amount}`}
                      className="mx-auto h-auto max-w-full"
                    />
                  )}
                  <p className="mt-2 font-medium">
                    {ownQr ? `Enter ${amount} in your app` : `${amount} is filled in for you`}
                  </p>
                  <p className="mt-1 text-[12px] text-[#666666]">
                    Scan with any UPI app: GPay · PhonePe · Paytm · BHIM
                  </p>
                  {details.qrImageUrl && (
                    <button
                      type="button"
                      onClick={() => setOwnQr(!ownQr)}
                      className="mt-1 min-h-11 text-[13px] font-medium text-blue-700 underline-offset-2 hover:underline"
                    >
                      {ownQr ? "Back to the QR with the amount" : "QR not working? Try our other QR"}
                    </button>
                  )}
                </div>
              )}
              {tab === "upi" && (
                <div className="text-center">
                  <a href={upiLink} className={`${PRIMARY} w-full`}>
                    <Smartphone className="h-4 w-4" /> Pay {amount} in UPI app
                  </a>
                  <p className="mt-2 text-[12px] text-[#666666]">
                    Opens the UPI app on your phone. If it does not open or accept the payment,
                    send {amount} to this UPI ID:
                  </p>
                  <p className="mt-3 font-mono text-[14px] font-medium break-all">
                    {details.upiId}
                  </p>
                  <CopyButton label="Copy UPI ID" text={details.upiId} />
                </div>
              )}
              {tab === "bank" && (
                <>
                  <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2">
                    {bankRows(details).map(([label, value]) => (
                      <div key={label} className="contents">
                        <dt className="text-[#666666]">{label}</dt>
                        <dd className="text-right font-medium break-words">{value}</dd>
                      </div>
                    ))}
                  </dl>
                  <CopyButton label="Copy account number" text={details.accountNumber} />
                  <CopyButton
                    label="Copy all details"
                    text={bankRows(details)
                      .map(([label, value]) => `${label}: ${value}`)
                      .join("\n")}
                  />
                </>
              )}
            </div>
            {(details.additionalNote || payment.invoiceNumber) && (
              <p className="mt-3 rounded-lg bg-amber-50 p-3 text-[13px] text-amber-800">
                {details.additionalNote && <>Note: {details.additionalNote} </>}
                {payment.invoiceNumber && (
                  <span className="whitespace-nowrap">Invoice: {payment.invoiceNumber}</span>
                )}
              </p>
            )}

            <form onSubmit={submit} className="mt-5 space-y-3 border-t border-gray-200 pt-5">
              <h3 className="font-semibold">After you have paid</h3>
              <label className="block">
                <span className="mb-1 block text-[12px] text-[#666666]">Paid with</span>
                <select
                  key={tab} // follows the option chosen above
                  name="method"
                  defaultValue={tab === "bank" ? "bank_transfer" : "upi"}
                  className={INPUT}
                >
                  <option value="upi">UPI</option>
                  <option value="bank_transfer">Bank transfer</option>
                  <option value="other">Other</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-[12px] text-[#666666]">
                  Transaction ID (optional)
                </span>
                <input name="transactionId" maxLength={100} autoComplete="off" className={INPUT} />
              </label>
              {uploadsEnabled && (
                <label className="block">
                  <span className="mb-1 block text-[12px] text-[#666666]">
                    Screenshot (optional, up to 5 MB)
                  </span>
                  <input name="screenshot" type="file" accept={IMAGE_ACCEPT} className={INPUT} />
                </label>
              )}
              <ErrorText>{error}</ErrorText>
              <button type="submit" disabled={busy} className={`${PRIMARY} w-full`}>
                {busy ? "Submitting…" : "Submit Payment Confirmation"}
              </button>
            </form>
          </>
        )}
      </div>
    </dialog>
  );
}

const bankRows = (d: PaymentDetails) =>
  [
    ["Bank", d.bankName],
    ["Account holder", d.accountHolder],
    ["Account no.", d.accountNumber],
    ["IFSC", d.ifscCode],
  ].filter(([, value]) => value);

function CopyButton({ label, text }: { label: string; text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {} // blocked by the browser: the text is on screen to select
      }}
      className={`${SECONDARY} mt-3 w-full`}
    >
      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      <span aria-live="polite">{copied ? "Copied" : label}</span>
    </button>
  );
}
