"use client";

import { Bell } from "lucide-react";
import { useEffect, useState } from "react";
import { send } from "@/lib/portal-client";
import { SECONDARY } from "../../styles";
import { usePortalBase, usePortalHome } from "./portal-provider";
import { ErrorText, Section } from "./section";

const PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

const supported = () =>
  "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

const save = (base: string, subscription: PushSubscription) =>
  send(`${base}/push`, "POST", subscription.toJSON());

/** Offers notifications until this browser has them or said no. */
export function NotificationsPrompt() {
  const base = usePortalBase();
  const home = usePortalHome();
  const [offer, setOffer] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!PUBLIC_KEY || !supported() || Notification.permission === "denied") return;
    let active = true;
    void (async () => {
      const registration = await navigator.serviceWorker.getRegistration(home);
      const existing = await registration?.pushManager.getSubscription();
      // Saved again: a new access code makes the server forget its browsers
      if (existing) await save(base, existing);
      else if (active) setOffer(true);
    })().catch(() => {});
    return () => {
      active = false;
    };
  }, [base, home]);

  const turnOn = async () => {
    setBusy(true);
    setError(null);
    try {
      if ((await Notification.requestPermission()) === "granted") {
        // One scope per portal, so two portals in one browser stay apart
        await navigator.serviceWorker.register("/portal-sw.js", { scope: home });
        const registration = await navigator.serviceWorker.ready;
        const res = await save(
          base,
          await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: PUBLIC_KEY,
          })
        );
        if (!res.ok) throw new Error(res.error);
      }
      setOffer(false);
    } catch {
      setError("Notifications could not be turned on in this browser.");
    }
    setBusy(false);
  };

  if (!offer) return null;
  return (
    <Section>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <p className="flex flex-1 items-center gap-3">
          <Bell aria-hidden className="h-5 w-5 shrink-0 text-[#2563EB]" />
          Get a notification when one of your requests moves forward.
        </p>
        <button type="button" disabled={busy} onClick={turnOn} className={SECONDARY}>
          {busy ? "Turning on…" : "Turn on"}
        </button>
      </div>
      <ErrorText>{error}</ErrorText>
    </Section>
  );
}

/** On logout. Best effort: never keeps anyone logged in. */
export async function stopNotifications(base: string, home: string) {
  try {
    if (!supported()) return;
    const registration = await navigator.serviceWorker.getRegistration(home);
    const existing = await registration?.pushManager.getSubscription();
    if (!existing) return;
    await send(`${base}/push`, "DELETE", { endpoint: existing.endpoint });
    await existing.unsubscribe();
  } catch {
    // The next visit asks again
  }
}
