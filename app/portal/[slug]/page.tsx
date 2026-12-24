import { notFound } from "next/navigation";
import { Suspense } from "react";
import { portalPath } from "@/lib/portal";
import { findPortalBySlug, hasSession, isAvailable } from "@/lib/portal-auth";
import { getClientName, getPaymentDetails, getPortalData } from "@/lib/portal-data";
import { CodeEntry } from "../code-entry";
import { PortalCard } from "../portal-card";
import { PortalProvider } from "./components/portal-provider";
import { PortalShell } from "./components/portal-shell";

type Props = PageProps<"/portal/[slug]">;

export default function PortalPage(props: Props) {
  return (
    <Suspense fallback={<Skeleton />}>
      <PortalContent {...props} />
    </Suspense>
  );
}

async function PortalContent({ params }: Props) {
  const portal = await findPortalBySlug((await params).slug);
  if (!portal) notFound();
  if (!isAvailable(portal)) {
    return (
      <PortalCard
        title="Portal paused"
        text="This portal is not available right now. Please contact SevenX Labs."
      />
    );
  }
  if (!(await hasSession(portal))) {
    return (
      <CodeEntry
        slug={portal.slug}
        name={await getClientName(portal)}
        hasPassword={portal.passwordHash !== null}
        hasCode={portal.accessCodeHash !== null}
      />
    );
  }

  const [data, paymentDetails] = await Promise.all([
    getPortalData(portal),
    getPaymentDetails(portal),
  ]);
  return (
    <PortalProvider base={`/api/portal/${portal.slug}`} home={portalPath(portal.slug)}>
      <PortalShell data={data} paymentDetails={paymentDetails} />
    </PortalProvider>
  );
}

function Skeleton() {
  return (
    <div role="status" aria-label="Loading your portal" className="flex flex-1">
      <div className="hidden w-60 shrink-0 border-r border-gray-200 bg-white md:block" />
      <div className="mx-auto w-full max-w-4xl space-y-5 px-4 py-8 md:px-8">
        <div className="h-12 w-56 animate-pulse rounded-xl bg-gray-200/70" />
        <div className="h-32 animate-pulse rounded-xl border border-gray-200 bg-white" />
        <div className="h-72 animate-pulse rounded-xl border border-gray-200 bg-white" />
      </div>
    </div>
  );
}
