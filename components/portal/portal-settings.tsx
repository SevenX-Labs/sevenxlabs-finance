"use client";

import { useState } from "react";
import { PortalPassword, ResetLogin } from "@/components/portal/portal-access";
import {
  adminUrl,
  ClaimTag,
  CopyButton,
  field,
  Labelled,
  portalLink,
  primary,
  useAction,
  type TabProps,
} from "@/components/portal/shared";
import { dangerButton, Panel, SelectRow, smallButton } from "@/components/settings/ui";
import { Toggle } from "@/components/ui/toggle";
import {
  formatMoment,
  LIMITS,
  PORTAL_PERMISSIONS,
  slugError,
  todayIST,
  type PortalPermission,
} from "@/lib/portal";
import { send } from "@/lib/portal-client";
import { getRelativeTime } from "@/lib/workspace-helpers";

const PAYMENT_DISPLAY: readonly PortalPermission[] = ["showUpi", "showBank"];

export function PortalSettings({
  portal,
  onChanged,
  onDeleted,
  notify,
}: TabProps & { onDeleted: () => void }) {
  const url = adminUrl(portal.id);
  const { busy, run } = useAction(notify);
  const [slug, setSlug] = useState(portal.slug);
  const [clientName, setClientName] = useState(portal.clientName);
  const [clientEmail, setClientEmail] = useState(portal.clientEmail);
  const [welcomeMessage, setWelcomeMessage] = useState(portal.welcomeMessage);
  const [confirming, setConfirming] = useState(false);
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
    void save({ slug, clientName, welcomeMessage });
  };

  const toggles = (keys: readonly PortalPermission[]) =>
    keys.map((key) => (
      <Toggle
        key={key}
        label={PORTAL_PERMISSIONS[key]}
        checked={portal[key]}
        disabled={busy}
        onChange={(checked) => void save({ [key]: checked })}
      />
    ));

  return (
    <div className="space-y-5">
      <Panel title="Client access">
        <dl className="grid gap-3 text-[13px] sm:grid-cols-3">
          <div>
            <dt className="mb-1 text-zinc-500">Status</dt>
            <dd>
              <ClaimTag portal={portal} />
            </dd>
          </div>
          <div>
            <dt className="mb-1 text-zinc-500">Set up on</dt>
            <dd className="text-zinc-900">
              {portal.claimedAt
                ? formatMoment(portal.claimedAt)
                : portal.hasPassword
                  ? "Password set by you"
                  : "—"}
            </dd>
          </div>
          <div>
            <dt className="mb-1 text-zinc-500">Last visit</dt>
            <dd className="text-zinc-900">
              {portal.lastVisitAt ? getRelativeTime(portal.lastVisitAt) : "Not visited yet"}
            </dd>
          </div>
        </dl>
        <Labelled label="Registered email (for logging in on a new device, updates and payment reminders)">
          <input
            type="email"
            value={clientEmail}
            maxLength={200}
            autoComplete="off"
            onChange={(e) => setClientEmail(e.target.value)}
            className={field}
          />
        </Labelled>
        {clientEmail !== portal.clientEmail && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void save({ clientEmail })}
            className={primary}
          >
            Save email
          </button>
        )}
        {!portal.emailEnabled && (
          <p className="text-[12.5px] text-amber-700">
            Emails are off until RESEND_API_KEY and RESEND_FROM are set on the server.
          </p>
        )}
        <p className="font-mono text-[12.5px] break-all text-zinc-700">{portalLink(portal)}</p>
        <div className="flex flex-wrap gap-2">
          <CopyButton text={() => portalLink(portal)} label="Copy URL" />
          <ResetLogin portal={portal} onChanged={onChanged} notify={notify} />
        </div>
        <p className="text-[12.5px] text-zinc-500">
          {portal.hasPassword
            ? "The client chose their own password. If they forgot it, reset the login and send them the new link."
            : "The client has not registered yet. Send them this full link: it lets them choose their email and password, once."}
        </p>
      </Panel>

      <Panel title="Password">
        <PortalPassword portal={portal} onChanged={onChanged} notify={notify} />
      </Panel>

      <Panel title="Details">
        <Labelled label="Client name (blank uses the collection's)">
          <input
            value={clientName}
            maxLength={LIMITS.name}
            placeholder={portal.collectionName}
            onChange={(e) => setClientName(e.target.value)}
            className={field}
          />
        </Labelled>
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
            busy ||
            (slug === portal.slug &&
              clientName === portal.clientName &&
              welcomeMessage === portal.welcomeMessage)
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
        {toggles(
          (Object.keys(PORTAL_PERMISSIONS) as PortalPermission[]).filter(
            (key) => !PAYMENT_DISPLAY.includes(key)
          )
        )}
      </Panel>

      <Panel title="Payment details shown to this client">
        {toggles(PAYMENT_DISPLAY)}
        <p className="text-[12.5px] text-zinc-500">
          The UPI ID and bank account themselves are in Portals → Payment details.
        </p>
      </Panel>

      <Panel title="Danger zone" danger>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void save(
                { isActive: !portal.isActive },
                portal.isActive ? "Portal paused" : "Portal resumed"
              )
            }
            className={smallButton}
          >
            {portal.isActive ? "Pause portal" : "Resume portal"}
          </button>
          {confirming ? (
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
              <button type="button" onClick={() => setConfirming(false)} className={smallButton}>
                Cancel
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setConfirming(true)} className={dangerButton}>
              Delete portal
            </button>
          )}
        </div>
        <p className="text-[12.5px] text-zinc-600">
          Deleting removes this portal&apos;s requests, messages, deliverables, files
          and activity for good. The collection, its tasks and payments stay.
        </p>
      </Panel>
    </div>
  );
}
