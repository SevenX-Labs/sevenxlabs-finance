"use client";

import { useState, type FormEvent } from "react";
import { AccessCodeDialog, PortalDialog } from "@/components/portal/access-code";
import { field, Labelled, primary, type PortalSummary } from "@/components/portal/shared";
import { smallButton } from "@/components/settings/ui";
import { cleanPassword, LIMITS, PASSWORD_MAX, passwordError, slugError, slugify } from "@/lib/portal";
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
  const [name, setName] = useState("");
  const [collectionId, setCollectionId] = useState("");
  /** null until typed: it follows the name */
  const [ownSlug, setOwnSlug] = useState<string | null>(null);
  const [clientEmail, setClientEmail] = useState("");
  const [password, setPassword] = useState("");
  const [created, setCreated] = useState<PortalSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const slug = ownSlug ?? slugify(name);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const problem = slugError(slug) ?? (password.trim() ? passwordError(password.trim()) : null);
    if (problem) return setError(problem);
    setBusy(true);
    setError(null);
    const res = await send<PortalSummary>("/api/portal/admin", "POST", {
      clientName: name,
      collectionId,
      slug,
      clientEmail,
      password,
    });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setCreated(res.data);
    onCreated();
  };

  if (created?.accessCode) {
    return (
      <AccessCodeDialog
        key="code"
        title="✅ Portal created"
        portal={created}
        code={created.accessCode}
        password={cleanPassword(password)}
        onDone={onClose}
      />
    );
  }
  return (
    <PortalDialog key="form" title="Create Client Portal" onClose={onClose}>
      {collections.length === 0 ? (
        <div className="space-y-4">
          <p className="text-[13px] text-zinc-600">
            Every collection already has a portal. Add a collection in Workspace first.
          </p>
          <button type="button" onClick={onClose} className={smallButton}>
            Close
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <Labelled label="Client name">
            <input
              required
              value={name}
              maxLength={LIMITS.name}
              onChange={(e) => setName(e.target.value)}
              className={field}
            />
          </Labelled>
          <Labelled label="Link to collection">
            <select
              required
              value={collectionId}
              onChange={(e) => {
                setCollectionId(e.target.value);
                const picked = collections.find((c) => c.id === e.target.value);
                if (!name.trim() && picked) setName(picked.name.slice(0, LIMITS.name));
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
          <Labelled label="Portal slug (the end of its address)">
            <input
              required
              value={slug}
              maxLength={50}
              autoCapitalize="none"
              onChange={(e) => setOwnSlug(e.target.value.toLowerCase().replace(/\s/g, "-"))}
              className={`${field} font-mono`}
            />
          </Labelled>
          <Labelled label="Client email (optional, for updates)">
            <input
              type="email"
              value={clientEmail}
              maxLength={200}
              autoComplete="off"
              onChange={(e) => setClientEmail(e.target.value)}
              className={field}
            />
          </Labelled>
          <Labelled label="Password (optional, at least 8 characters)">
            <input
              value={password}
              maxLength={PASSWORD_MAX}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              onChange={(e) => setPassword(e.target.value)}
              className={`${field} font-mono`}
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
    </PortalDialog>
  );
}
