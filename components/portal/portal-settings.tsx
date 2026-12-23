"use client";

import { useState } from "react";
import {
  adminUrl,
  CopyLinkButton,
  field,
  Labelled,
  portalLink,
  primary,
  useAction,
  WhatsAppButton,
  type TabProps,
} from "@/components/portal/shared";
import { dangerButton, Panel, SelectRow, smallButton } from "@/components/settings/ui";
import { Toggle } from "@/components/ui/toggle";
import {
  LIMITS,
  PORTAL_PERMISSIONS,
  slugError,
  todayIST,
  type PortalPermission,
} from "@/lib/portal";
import { send } from "@/lib/portal-client";

export function PortalSettings({
  portal,
  onChanged,
  onDeleted,
  notify,
}: TabProps & { onDeleted: () => void }) {
  const url = adminUrl(portal.id);
  const { busy, run } = useAction(notify);
  const [slug, setSlug] = useState(portal.slug);
  const [welcomeMessage, setWelcomeMessage] = useState(portal.welcomeMessage);
  const [confirming, setConfirming] = useState<"token" | "delete" | null>(null);
  const expiresOn = portal.expiresAt
    ? new Date(portal.expiresAt).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })
    : "";

  const save = async (patch: object, message = "Saved") => {
    const ok = await run(() => send(url, "PATCH", patch), message);
    if (ok) onChanged();
    return ok;
  };
  const saveText = () => {
    const problem = slugError(slug);
    if (problem) return notify(problem);
    void save({ slug, welcomeMessage });
  };

  return (
    <div className="space-y-5">
      <Panel title="Portal link">
        <p className="font-mono text-[12.5px] break-all text-zinc-700">{portalLink(portal)}</p>
        <div className="flex flex-wrap gap-2">
          <CopyLinkButton portal={portal} />
          <WhatsAppButton portal={portal} />
          {confirming === "token" ? (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  await save({ regenerateToken: true }, "New link ready. The old one no longer works.");
                  setConfirming(null);
                }}
                className={dangerButton}
              >
                Replace link now
              </button>
              <button type="button" onClick={() => setConfirming(null)} className={smallButton}>
                Cancel
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setConfirming("token")} className={smallButton}>
              Regenerate token
            </button>
          )}
        </div>
        <p className="text-[12.5px] text-zinc-500">
          Portal code: <span className="font-mono text-zinc-800">{portal.token}</span>. Anyone
          with the link or the code can open the portal. Regenerating stops both from working.
        </p>
      </Panel>

      <Panel title="Details">
        <Labelled label="Slug (changing it breaks links you already sent)">
          <input
            value={slug}
            maxLength={50}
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
        <button
          type="button"
          disabled={
            busy || (slug === portal.slug && welcomeMessage === portal.welcomeMessage)
          }
          onClick={saveText}
          className={primary}
        >
          Save
        </button>
        <SelectRow
          label="Project status"
          value={portal.projectStatus}
          options={[
            { value: "active", label: "Active" },
            { value: "on_hold", label: "On hold" },
            { value: "completed", label: "Completed" },
          ]}
          onChange={(projectStatus) => void save({ projectStatus })}
        />
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-2 text-[13.5px] font-medium text-zinc-900">
          <label htmlFor="portal-expiry">Expires after</label>
          <span className="flex items-center gap-2">
            <input
              id="portal-expiry"
              key={expiresOn}
              type="date"
              min={todayIST()}
              defaultValue={expiresOn}
              onBlur={(e) => {
                if (e.target.value !== expiresOn) void save({ expiresOn: e.target.value });
              }}
              className={field}
            />
            {expiresOn ? (
              <button
                type="button"
                onClick={() => void save({ expiresOn: null })}
                className={smallButton}
              >
                Never
              </button>
            ) : (
              <span className="text-zinc-500">Never</span>
            )}
          </span>
        </div>
      </Panel>

      <Panel title="What the client can see and do">
        {(Object.keys(PORTAL_PERMISSIONS) as PortalPermission[]).map((key) => (
          <Toggle
            key={key}
            label={PORTAL_PERMISSIONS[key]}
            checked={portal[key]}
            disabled={busy}
            onChange={(checked) => void save({ [key]: checked })}
          />
        ))}
      </Panel>

      <Panel title="Danger zone" danger>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void save(
                { isActive: !portal.isActive },
                portal.isActive ? "Portal deactivated" : "Portal activated"
              )
            }
            className={smallButton}
          >
            {portal.isActive ? "Deactivate portal" : "Activate portal"}
          </button>
          {confirming === "delete" ? (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  if (await run(() => send(url, "DELETE"), "Portal deleted")) onDeleted();
                }}
                className="min-h-10 rounded-xl bg-rose-600 px-4 text-[13px] font-semibold text-[#fff] disabled:opacity-50"
              >
                Yes, delete it
              </button>
              <button type="button" onClick={() => setConfirming(null)} className={smallButton}>
                Cancel
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setConfirming("delete")} className={dangerButton}>
              Delete portal
            </button>
          )}
        </div>
        <p className="text-[12.5px] text-zinc-600">
          Deleting removes this portal&apos;s requests, messages, deliverables, milestones, files
          and activity for good. The collection, its tasks and payments stay.
        </p>
      </Panel>
    </div>
  );
}
