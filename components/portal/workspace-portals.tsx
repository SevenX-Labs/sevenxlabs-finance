"use client";

import { PaymentInfoSettings } from "@/components/portal/payment-info-settings";
import { PortalList } from "@/components/portal/portal-list";
import { PortalManager } from "@/components/portal/portal-manager";

/** Where the Portals section is: a tab, or one client's portal. */
export interface PortalPlace {
  tab: "portals" | "payment";
  portalId?: string;
  view?: string;
}

const TABS = [
  { id: "portals", label: "All portals" },
  { id: "payment", label: "Payment details" },
] as const;

export function WorkspacePortals({
  place,
  onGo,
  notify,
}: {
  place: PortalPlace;
  onGo: (place: PortalPlace) => void;
  notify: (message: string) => void;
}) {
  const { tab, portalId, view } = place;
  if (portalId) {
    return (
      <PortalManager
        key={portalId}
        portalId={portalId}
        view={view ?? null}
        onView={(next) => onGo({ tab: "portals", portalId, view: next })}
        onBack={() => onGo({ tab: "portals" })}
        notify={notify}
      />
    );
  }
  return (
    <div>
      <h1 className="text-[24px] font-bold tracking-[-0.02em] text-zinc-950 sm:text-[28px]">
        Client Portals
      </h1>
      <p className="mt-1 text-[13.5px] text-zinc-500">
        Each client&apos;s own page: requests, payments, files and messages
      </p>
      <div role="tablist" aria-label="Portals" className="my-5 flex gap-1">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => onGo({ tab: t.id })}
            className={`min-h-10 rounded-full px-4 text-[13px] font-medium ${
              tab === t.id ? "bg-zinc-950 text-white" : "text-zinc-600 hover:bg-zinc-100"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === "payment" ? (
        <div className="max-w-3xl">
          <PaymentInfoSettings notify={notify} />
        </div>
      ) : (
        <PortalList onManage={(id) => onGo({ tab: "portals", portalId: id })} notify={notify} />
      )}
    </div>
  );
}
