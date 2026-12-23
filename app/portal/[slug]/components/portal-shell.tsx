"use client";

import {
  CreditCard,
  FolderOpen,
  LayoutDashboard,
  ListTodo,
  LogOut,
  MessageSquare,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { Activity, useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import {
  pick,
  PORTAL_TABS,
  type PaymentDetails,
  type PortalData,
  type PortalTab,
} from "@/lib/portal";
import { send } from "@/lib/portal-client";
import { DashboardSection } from "./dashboard-section";
import { FilesSection } from "./files-section";
import { MessagesSection } from "./messages-section";
import { PaymentSection } from "./payment-section";
import { NotificationsPrompt, stopNotifications } from "./notifications";
import { usePortalBase, usePortalHome } from "./portal-provider";
import { StatusBadge } from "./status-badge";
import { TasksSection } from "./tasks-section";

const TABS: Record<PortalTab, { label: string; icon: LucideIcon; intro: string }> = {
  dashboard: { label: "Dashboard", icon: LayoutDashboard, intro: "" },
  payments: { label: "Payments", icon: CreditCard, intro: "What is due and what you have paid." },
  tasks: { label: "Tasks", icon: ListTodo, intro: "Ask for work and follow its progress." },
  files: { label: "Files", icon: FolderOpen, intro: "Finished work and shared files." },
  messages: { label: "Messages", icon: MessageSquare, intro: "Talk to the SevenX Labs team." },
};

/** Changes page without a server trip: every page's data is already here. */
export function TabLink({
  tab,
  className,
  current,
  children,
}: {
  tab: PortalTab;
  className?: string;
  current?: boolean;
  children: ReactNode;
}) {
  const home = usePortalHome();
  const href = tab === "dashboard" ? home : `${home}?tab=${tab}`;
  const go = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // new tab or window
    e.preventDefault();
    if (!current) window.history.pushState(null, "", href);
    window.scrollTo(0, 0);
  };
  return (
    <a href={href} onClick={go} aria-current={current ? "page" : undefined} className={className}>
      {children}
    </a>
  );
}

export function PortalShell({
  data,
  paymentDetails,
}: {
  data: PortalData;
  paymentDetails: PaymentDetails | null;
}) {
  const shown: Record<PortalTab, boolean> = {
    dashboard: true,
    payments: Boolean(data.payments),
    tasks: Boolean(data.requests || data.tasks),
    files: Boolean(data.deliverables || data.files),
    messages: Boolean(data.messages),
  };
  const tabs = PORTAL_TABS.filter((t) => shown[t]);
  const tab = pick(tabs, useSearchParams().get("tab")) ?? "dashboard";

  // What is waiting for the client
  const waiting: Partial<Record<PortalTab, number>> = {
    payments: data.payments?.items.filter(
      (p) => p.status === "overdue" && p.submission?.status !== "pending_verification"
    ).length,
    files: data.permissions.allowFeedback
      ? data.deliverables?.filter((d) => d.status === "completed" && d.clientStatus === "pending")
          .length
      : 0,
  };

  const base = usePortalBase();
  const home = usePortalHome();
  const [leaving, setLeaving] = useState(false);
  const logOut = async () => {
    setLeaving(true);
    await stopNotifications(base, home);
    await send(`${base}/logout`, "POST");
    window.location.assign(home); // a full load, so nothing stays in memory
  };

  // Screen readers and keyboards should land on the new page, not the old link
  const heading = useRef<HTMLHeadingElement>(null);
  const previous = useRef(tab);
  useEffect(() => {
    if (previous.current !== tab) heading.current?.focus({ preventScroll: true });
    previous.current = tab;
  }, [tab]);

  const count = (t: PortalTab) =>
    waiting[t] ? (
      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-[11px] font-semibold text-white">
        {waiting[t]}
        <span className="sr-only"> waiting for you</span>
      </span>
    ) : null;

  return (
    <div className="flex flex-1 flex-col md:flex-row">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-gray-200 bg-white p-4 md:flex">
        <Logo />
        <p className="mt-4 px-2 text-[16px] font-semibold break-words">
          <Title name={data.name} />
        </p>
        <div className="mt-2 px-2">
          <StatusBadge status={data.projectStatus} />
        </div>
        <nav aria-label="Portal" className="mt-6 space-y-1">
          {tabs.map((t) => {
            const { label, icon: Icon } = TABS[t];
            return (
              <TabLink
                key={t}
                tab={t}
                current={t === tab}
                className={`flex min-h-11 items-center gap-3 rounded-lg px-3 font-medium transition-colors focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:outline-none ${
                  t === tab
                    ? "bg-blue-50 text-blue-700"
                    : "text-[#666666] hover:bg-gray-50 hover:text-[#111111]"
                }`}
              >
                <Icon aria-hidden className="h-[18px] w-[18px]" />
                <span className="flex-1">{label}</span>
                {count(t)}
              </TabLink>
            );
          })}
        </nav>
        <button
          type="button"
          disabled={leaving}
          onClick={logOut}
          className="mt-auto mb-3 flex min-h-11 items-center gap-3 rounded-lg px-3 font-medium text-[#666666] hover:bg-gray-50 hover:text-[#111111] focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:outline-none"
        >
          <LogOut aria-hidden className="h-[18px] w-[18px]" /> Logout
        </button>
        <p className="px-2 text-[12px] text-[#666666]">
          <PoweredBy />
        </p>
      </aside>

      <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-gray-200 bg-white px-4 md:hidden">
        <Logo />
        <p className="min-w-0 flex-1 truncate font-semibold">
          <Title name={data.name} />
        </p>
        <button
          type="button"
          disabled={leaving}
          onClick={logOut}
          className="-mr-2 flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-2 text-[13px] font-medium text-[#666666]"
        >
          <LogOut aria-hidden className="h-4 w-4" /> Logout
        </button>
      </header>

      <main
        className={`mx-auto w-full max-w-4xl min-w-0 flex-1 px-4 pt-6 md:px-8 md:py-10 ${
          tabs.length > 1 ? "pb-28" : "pb-8"
        }`}
      >
        <h1
          ref={heading}
          tabIndex={-1}
          className="text-[24px] leading-tight font-semibold outline-none md:text-[28px]"
        >
          {TABS[tab].label}
        </h1>
        <p className="mt-1 break-words text-[#666666]">{TABS[tab].intro || data.welcomeMessage}</p>

        <div className="mt-5 space-y-4 md:space-y-5">
          {tab === "dashboard" && (
            <>
              {data.requests && <NotificationsPrompt />}
              <DashboardSection data={data} />
            </>
          )}
          {tab === "payments" && data.payments && (
            <PaymentSection
              payments={data.payments}
              details={paymentDetails}
              projectName={data.name}
              uploadsEnabled={data.uploadsEnabled}
            />
          )}
        </div>
        {/* Kept while hidden, so half-written text survives a look at another page */}
        {shown.tasks && (
          <Activity mode={tab === "tasks" ? "visible" : "hidden"}>
            <TasksSection data={data} />
          </Activity>
        )}
        {shown.files && (
          <Activity mode={tab === "files" ? "visible" : "hidden"}>
            <FilesSection data={data} />
          </Activity>
        )}
        {data.messages && (
          <Activity mode={tab === "messages" ? "visible" : "hidden"}>
            <MessagesSection items={data.messages} />
          </Activity>
        )}
        <p className="mt-8 text-center text-[12px] text-[#666666] md:hidden">
          <PoweredBy />
        </p>
      </main>

      {tabs.length > 1 && (
        <nav
          aria-label="Portal"
          className="fixed inset-x-0 bottom-0 z-20 flex border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
        >
          {tabs.map((t) => {
            const { label, icon: Icon } = TABS[t];
            return (
              <TabLink
                key={t}
                tab={t}
                current={t === tab}
                className={`relative flex min-h-15 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:outline-none focus-visible:ring-inset ${
                  t === tab ? "text-blue-700" : "text-[#666666]"
                }`}
              >
                <Icon aria-hidden className="h-5 w-5" />
                {label}
                <span className="absolute top-1 left-1/2 ml-1.5">{count(t)}</span>
              </TabLink>
            );
          })}
        </nav>
      )}
    </div>
  );
}

const Title = ({ name }: { name: string }) => (
  <>
    SevenX <span className="text-[#666666]">×</span> {name}
  </>
);

function Logo() {
  return (
    <Image
      src="/logo-7x.png"
      alt="SevenX Labs"
      width={32}
      height={32}
      priority
      className="h-8 w-8 shrink-0 object-contain"
    />
  );
}

function PoweredBy() {
  return (
    <>
      Powered by{" "}
      <a
        href="https://sevenxlabs.in"
        target="_blank"
        rel="noopener noreferrer"
        className="font-medium text-[#111111] underline-offset-2 hover:underline"
      >
        SevenX Labs
      </a>
    </>
  );
}
