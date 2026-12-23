"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { PaymentInfoSettings } from "@/components/portal/payment-info-settings";
import { PortalList } from "@/components/portal/portal-list";
import { PortalManager } from "@/components/portal/portal-manager";

const TABS = [
  { id: "portals", label: "Client Portals" },
  { id: "payment", label: "Payment Details" },
] as const;

/** /settings?tab=portals&portal=<id>&view=requests */
export function PortalSettingsPage() {
  const router = useRouter();
  const params = useSearchParams();
  const tab = params.get("tab") === "payment" ? "payment" : "portals";
  const portalId = params.get("portal");
  const [notice, setNotice] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const notify = useCallback((message: string) => {
    clearTimeout(timer.current);
    setNotice(message);
    timer.current = setTimeout(() => setNotice(null), 4000);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  const openPortal = useCallback(
    (id: string | null) =>
      router.push(id ? `/settings?tab=portals&portal=${id}` : "/settings?tab=portals"),
    [router]
  );

  return (
    <div className="mx-auto min-h-screen max-w-[960px] px-4 py-6 sm:px-6 sm:py-8">
      <Link
        href="/"
        className="inline-flex min-h-10 items-center gap-2 text-[13px] font-medium text-zinc-500 hover:text-zinc-950"
      >
        <ArrowLeft className="h-4 w-4" /> Dashboard
      </Link>
      <h1 className="mt-1 font-heading text-[26px] font-bold tracking-[-0.02em] text-zinc-950">
        Settings
      </h1>
      <nav aria-label="Settings" className="mt-4 mb-6 flex gap-5 border-b border-zinc-200">
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={`/settings?tab=${t.id}`}
            aria-current={tab === t.id ? "page" : undefined}
            className={`-mb-px min-h-11 pt-2.5 text-[14px] font-semibold ${
              tab === t.id
                ? "text-zinc-950 shadow-[inset_0_-2px_0_var(--accent-600)]"
                : "text-zinc-500 hover:text-zinc-950"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {tab === "payment" ? (
        <PaymentInfoSettings notify={notify} />
      ) : portalId ? (
        <PortalManager
          key={portalId}
          portalId={portalId}
          view={params.get("view")}
          onView={(view) =>
            router.replace(`/settings?tab=portals&portal=${portalId}&view=${view}`, {
              scroll: false,
            })
          }
          onBack={() => openPortal(null)}
          notify={notify}
        />
      ) : (
        <PortalList onManage={openPortal} notify={notify} />
      )}

      <div
        role="status"
        className={
          notice
            ? "animate-fade-in fixed right-4 bottom-5 z-50 max-w-[calc(100vw-2rem)] rounded-2xl bg-zinc-950 px-4 py-2.5 text-[13px] font-medium text-white shadow-xl"
            : "sr-only"
        }
      >
        {notice}
      </div>
    </div>
  );
}
