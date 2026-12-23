import { notFound } from "next/navigation";
import { Suspense } from "react";
import { portalPath } from "@/lib/portal";
import { findPortalByToken } from "@/lib/portal-auth";
import { getPaymentDetails, getPortalData } from "@/lib/portal-data";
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
    <PortalProvider
      base={`/api/portal/${portal.token}`}
      home={portalPath(portal.slug, portal.token)}
    >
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
