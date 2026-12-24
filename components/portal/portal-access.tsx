"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  adminUrl,
  CopyButton,
  field,
  Labelled,
  portalLink,
  primary,
  useAction,
  type PortalSummary,
} from "@/components/portal/shared";
import { smallButton } from "@/components/settings/ui";
import {
  cleanPassword,
  PASSWORD_HINT,
  PASSWORD_MAX,
  passwordError,
  shareMessage,
} from "@/lib/portal";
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

/** The link to send, for the client to register with or to log in at. */
export function ShareLinkDialog({
  title,
  portal,
  onDone,
}: {
  title: string;
  portal: PortalSummary;
  onDone: () => void;
}) {
  const [note, setNote] = useState<string | null>(null);
  const { busy, run } = useAction(setNote);
  const url = portalLink(portal);
  const message = shareMessage(url, portal.hasPassword);
  return (
    <PortalDialog title={title} onClose={onDone}>
      <div className="space-y-4">
        <p className="rounded-xl bg-zinc-100 p-4 font-mono text-[12.5px] break-all text-zinc-800">
          {url}
        </p>
        <p className="text-[13px] text-zinc-600">
          Send this link to your client. The first time, they choose their email and password.
          After that the same link asks for their password. Send it only to them: whoever opens it
          first sets the login.
        </p>
        <div className="flex flex-wrap gap-2">
          <CopyButton text={() => message} label="Copy message" className={primary} />
          <CopyButton text={() => url} label="Copy link" />
          {portal.clientEmail && portal.emailEnabled && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                run(
                  () => send(adminUrl(portal.id, "/send-link"), "POST"),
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

/** Shares the first link again or, once the client has registered, starts over. */
export function ResetLogin({
  portal,
  onChanged,
  notify,
}: {
  portal: PortalSummary;
  onChanged: () => void;
  notify: (message: string) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [shared, setShared] = useState<PortalSummary | null>(null);
  const { busy, run } = useAction(notify);

  const reset = async () => {
    await run(async () => {
      const res = await send<PortalSummary>(adminUrl(portal.id), "PATCH", { password: null });
      if (res.ok) setShared(res.data);
      return res;
    });
    setConfirming(false);
  };

  return (
    <>
      {confirming ? (
        <>
          <button type="button" disabled={busy} onClick={reset} className={primary}>
            {busy ? "Working…" : "Yes, reset and make a new link"}
          </button>
          <button type="button" onClick={() => setConfirming(false)} className={smallButton}>
            Cancel
          </button>
          <p className="w-full text-[12.5px] text-zinc-600">
            {portal.hasPassword
              ? "The client is logged out everywhere and chooses a new password with the new link."
              : "The link you sent before stops working."}
          </p>
        </>
      ) : (
        <>
          {!portal.hasPassword && (
            <button type="button" onClick={() => setShared(portal)} className={smallButton}>
              Share link
            </button>
          )}
          <button type="button" onClick={() => setConfirming(true)} className={smallButton}>
            {portal.hasPassword ? "Reset client access" : "Make a new link"}
          </button>
        </>
      )}
      {shared && (
        <ShareLinkDialog
          title="Share the portal"
          portal={shared}
          onDone={() => {
            setShared(null);
            onChanged();
          }}
        />
      )}
    </>
  );
}

/** For a client who wants the admin to choose the password for them. */
export function PortalPassword({
  portal,
  onChanged,
  notify,
}: {
  portal: PortalSummary;
  onChanged: () => void;
  notify: (message: string) => void;
}) {
  const [value, setValue] = useState("");
  const { busy, run } = useAction(notify);

  const save = async () => {
    const password = cleanPassword(value);
    const problem = passwordError(password);
    if (problem) return notify(problem);
    if (!(await run(() => send(adminUrl(portal.id), "PATCH", { password }), "Password saved"))) {
      return;
    }
    setValue("");
    onChanged();
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      className="space-y-3"
    >
      <Labelled label="Set the password yourself">
        <input
          value={value}
          maxLength={PASSWORD_MAX}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          onChange={(e) => setValue(e.target.value)}
          className={`${field} font-mono`}
        />
      </Labelled>
      <button type="submit" disabled={busy || !value.trim()} className={primary}>
        {portal.hasPassword ? "Change password" : "Set password"}
      </button>
      <p className="text-[12.5px] text-zinc-500">
        {PASSWORD_HINT}{" "}
        {portal.hasPassword
          ? "The client is logged out everywhere."
          : "The client then does not register, and logs in with this."}{" "}
        Keep your own copy: it cannot be shown again.
      </p>
    </form>
  );
}
