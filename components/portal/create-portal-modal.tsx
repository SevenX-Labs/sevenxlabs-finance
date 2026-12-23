"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  CopyLinkButton,
  field,
  Labelled,
  portalLink,
  primary,
  WhatsAppButton,
  type PortalSummary,
} from "@/components/portal/shared";
import { smallButton } from "@/components/settings/ui";
import { LIMITS, slugError, slugify } from "@/lib/portal";
import { send } from "@/lib/portal-client";

export function CreatePortalModal({
  collections,
  onCreated,
  onClose,
}: {
  /** Only those without a portal */
  collections: { id: string; name: string }[];
  onCreated: () => void;
  onClose: () => void;
}) {
  const [collectionId, setCollectionId] = useState("");
  const [slug, setSlug] = useState("");
  const [welcomeMessage, setWelcomeMessage] = useState("Welcome to your project dashboard");
  const [created, setCreated] = useState<PortalSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const problem = slugError(slug);
    if (problem) return setError(problem);
    setBusy(true);
    setError(null);
    const res = await send<PortalSummary>("/api/portal/admin", "POST", {
      collectionId,
      slug,
      welcomeMessage,
    });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setCreated(res.data);
    onCreated();
  };

  return (
    <div
      className="animate-overlay-in fixed inset-0 z-40 flex items-end justify-center bg-zinc-950/45 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-portal"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="animate-scale-in max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-zinc-200 bg-white p-5 shadow-2xl outline-none sm:rounded-2xl sm:p-6"
      >
        <h2 id="create-portal" className="text-[17px] font-bold text-zinc-950">
          {created ? "Portal created" : "Create Client Portal"}
        </h2>
        {created ? (
          <div className="mt-4 space-y-4">
            <p className="text-[13px] text-zinc-600">
              Send this link to {created.name}. Anyone who has it can open the portal.
            </p>
            <p className="rounded-xl bg-zinc-100 p-3 font-mono text-[12px] break-all text-zinc-800">
              {portalLink(created)}
            </p>
            <div className="flex flex-wrap gap-2">
              <CopyLinkButton portal={created} />
              <WhatsAppButton portal={created} />
              <button type="button" onClick={onClose} className={primary}>
                Done
              </button>
            </div>
          </div>
        ) : collections.length === 0 ? (
          <div className="mt-4 space-y-4">
            <p className="text-[13px] text-zinc-600">
              Every collection already has a portal. Add a collection in Workspace first.
            </p>
            <button type="button" onClick={onClose} className={smallButton}>
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-4 space-y-4">
            <Labelled label="Collection">
              <select
                required
                value={collectionId}
                onChange={(e) => {
                  setCollectionId(e.target.value);
                  const picked = collections.find((c) => c.id === e.target.value);
                  setSlug(slugify(picked?.name ?? ""));
                }}
                className={field}
              >
                <option value="">Select a collection</option>
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Labelled>
            <Labelled label="Portal slug (shown in the link)">
              <input
                required
                value={slug}
                maxLength={50}
                autoCapitalize="none"
                onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/\s/g, "-"))}
                className={`${field} font-mono`}
              />
            </Labelled>
            <Labelled label="Welcome message">
              <textarea
                rows={2}
                maxLength={LIMITS.welcome}
                value={welcomeMessage}
                onChange={(e) => setWelcomeMessage(e.target.value)}
                className={field}
              />
            </Labelled>
            {error && (
              <p role="alert" className="text-[12.5px] text-rose-700">
                {error}
              </p>
            )}
            <div className="flex gap-2">
              <button type="submit" disabled={busy} className={primary}>
                {busy ? "Creating…" : "Create Portal"}
              </button>
              <button type="button" onClick={onClose} className={smallButton}>
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
