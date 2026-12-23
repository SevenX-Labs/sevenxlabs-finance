"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  adminUrl,
  CopyButton,
  portalLink,
  primary,
  useAction,
  type PortalSummary,
} from "@/components/portal/shared";
import { smallButton } from "@/components/settings/ui";
import { accessMessage } from "@/lib/portal";
import { send } from "@/lib/portal-client";

/** Without `onClose` only its own buttons close it. */
export function PortalDialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose?: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  // A modal <dialog> brings focus trapping, Escape and focus restore with it
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose?.();
      }}
      // Chrome closes on a second Escape whatever onCancel says
      onKeyDown={(e) => {
        if (e.key === "Escape" && !onClose) e.preventDefault();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto rounded-t-3xl border border-zinc-200 bg-white p-0 text-zinc-900 shadow-2xl backdrop:bg-zinc-950/45 sm:m-auto sm:max-w-md sm:rounded-2xl"
    >
      <div className="p-5 sm:p-6">
        <h2 className="text-[17px] font-bold text-zinc-950">{title}</h2>
        <div className="mt-4">{children}</div>
      </div>
    </dialog>
  );
}

/** The one time a code can be seen, so a stray click must not close it. */
export function AccessCodeDialog({
  title,
  portal,
  code,
  onDone,
}: {
  title: string;
  portal: PortalSummary;
  code: string;
  onDone: () => void;
}) {
  const [note, setNote] = useState<string | null>(null);
  const { busy, run } = useAction(setNote);
  const url = portalLink(portal);
  const message = accessMessage(url, code);
  return (
    <PortalDialog title={title}>
      <div className="space-y-4">
        <dl className="space-y-3 rounded-xl bg-zinc-100 p-4">
          <div>
            <dt className="text-[12px] text-zinc-500">Portal URL</dt>
            <dd className="font-mono text-[12.5px] break-all text-zinc-800">{url}</dd>
          </div>
          <div>
            <dt className="text-[12px] text-zinc-500">Access code</dt>
            <dd className="font-mono text-[28px] font-bold tracking-[0.2em] text-zinc-950">
              {code}
            </dd>
          </div>
        </dl>
        <p className="text-[13px] text-zinc-600">
          Share this code with your client. They need it to log in. This code won&apos;t be shown
          again.
        </p>
        <div className="flex flex-wrap gap-2">
          <CopyButton text={() => message} label="Copy URL + Code" className={primary} />
          {portal.clientEmail && portal.emailEnabled && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                run(
                  () => send(adminUrl(portal.id, "/send-code"), "POST", { code }),
                  `Sent to ${portal.clientEmail}`
                )
              }
              className={smallButton}
            >
              {busy ? "Sending…" : "Send via Email"}
            </button>
          )}
          <a
            href={`https://wa.me/?text=${encodeURIComponent(message)}`}
            target="_blank"
            rel="noopener noreferrer"
            className={smallButton}
          >
            WhatsApp
          </a>
          <button type="button" onClick={onDone} className={smallButton}>
            Done
          </button>
        </div>
        <p role="status" className="text-[12.5px] text-zinc-600 empty:hidden">
          {note}
        </p>
      </div>
    </PortalDialog>
  );
}

export function RegenerateCode({
  portal,
  onChanged,
  notify,
}: {
  portal: PortalSummary;
  onChanged: () => void;
  notify: (message: string) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const { busy, run } = useAction(notify);

  const regenerate = async () => {
    await run(async () => {
      const res = await send<PortalSummary>(adminUrl(portal.id), "PATCH", {
        regenerateCode: true,
      });
      if (res.ok) setCode(res.data.accessCode ?? null);
      return res;
    });
    setConfirming(false);
  };

  return (
    <>
      {confirming ? (
        <>
          <button type="button" disabled={busy} onClick={regenerate} className={primary}>
            {busy ? "Working…" : "Yes, make a new code"}
          </button>
          <button type="button" onClick={() => setConfirming(false)} className={smallButton}>
            Cancel
          </button>
          <p className="w-full text-[12.5px] text-zinc-600">
            {portal.hasAccessCode
              ? "The old code stops working and the client is logged out."
              : "The link you sent before stops working. The client will need this code."}
          </p>
        </>
      ) : (
        <button type="button" onClick={() => setConfirming(true)} className={smallButton}>
          {portal.hasAccessCode ? "Regenerate Code" : "Create Access Code"}
        </button>
      )}
      {code && (
        <AccessCodeDialog
          title="New access code"
          portal={portal}
          code={code}
          onDone={() => {
            setCode(null);
            onChanged();
          }}
        />
      )}
    </>
  );
}
