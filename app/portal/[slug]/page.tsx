import { notFound } from "next/navigation";
import { Suspense } from "react";
import { findPortalByToken } from "@/lib/portal-auth";
import { getPaymentDetails, getPortalData } from "@/lib/portal-data";
import { CodeEntry } from "../code-entry";
import { PortalCard } from "../portal-card";
import { DeliverablesSection } from "./components/deliverables-section";
import { MessagesSection } from "./components/messages-section";
import { MilestonesTimeline } from "./components/milestones-timeline";
import { PaymentSection } from "./components/payment-section";
import { PortalHeader } from "./components/portal-header";
import { PortalProvider } from "./components/portal-provider";
import { ProjectOverview } from "./components/project-overview";
import { TaskRequestForm } from "./components/task-request-form";
import { TaskRequestList } from "./components/task-request-list";
import { Section } from "./components/section";

type Props = PageProps<"/portal/[slug]">;

export default function PortalPage(props: Props) {
  return (
    <Suspense fallback={<Skeleton />}>
      <PortalContent {...props} />
    </Suspense>
  );
}

/** /portal/<slug>?key=<token>. The slug alone only gets the code form. */
async function PortalContent({ params, searchParams }: Props) {
  const [{ slug }, { key }] = await Promise.all([params, searchParams]);
  if (!key) return <CodeEntry />;
  const found = await findPortalByToken(key);
  if (!found || found.portal.slug !== slug) notFound();
  if (!found.available) {
    return (
      <PortalCard
        title="Portal unavailable"
        text="This portal is currently unavailable. Please contact your project manager."
      />
    );
  }

  const { portal } = found;
  const [data, paymentDetails] = await Promise.all([
    getPortalData(portal),
    getPaymentDetails(portal),
  ]);

  return (
    <PortalProvider base={`/api/portal/${portal.token}`}>
      <main className="mx-auto w-full max-w-3xl flex-1 space-y-4 px-4 py-6 sm:space-y-5 sm:py-10">
        <PortalHeader data={data} />
        <ProjectOverview data={data} />
        {data.payments && (
          <PaymentSection
            payments={data.payments}
            details={paymentDetails}
            projectName={data.name}
            uploadsEnabled={data.uploadsEnabled}
          />
        )}
        {data.deliverables && (
          <DeliverablesSection
            items={data.deliverables}
            allowFeedback={data.permissions.allowFeedback}
          />
        )}
        {data.milestones && <MilestonesTimeline items={data.milestones} />}
        {data.requests && (
          <Section title="Task requests">
            <TaskRequestForm uploadsEnabled={data.uploadsEnabled} />
            <TaskRequestList items={data.requests} />
          </Section>
        )}
        {data.messages && <MessagesSection items={data.messages} />}
      </main>
      <footer className="pb-8 text-center text-[12px] text-[#666666]">
        Powered by{" "}
        <a
          href="https://sevenxlabs.in"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-[#111111] underline-offset-2 hover:underline"
        >
          SevenX Labs
        </a>
      </footer>
    </PortalProvider>
  );
}

function Skeleton() {
  return (
    <div
      role="status"
      aria-label="Loading your portal"
      className="mx-auto w-full max-w-3xl space-y-5 px-4 py-10"
    >
      <div className="h-24 animate-pulse rounded-xl bg-gray-200/70" />
      <div className="h-32 animate-pulse rounded-xl border border-gray-200 bg-white" />
      <div className="h-72 animate-pulse rounded-xl border border-gray-200 bg-white" />
    </div>
  );
}
