import { notFound } from "next/navigation";
import { Suspense } from "react";
import { portalPath } from "@/lib/portal";
import {
  findPortalBySlug,
  getSession,
  isAvailable,
  isKnownDevice,
  isSetupKey,
} from "@/lib/portal-auth";
import { getClientName, getPaymentDetails, getPortalData } from "@/lib/portal-data";
import { LoginForm, SetupForm } from "../login-form";
import { PortalCard } from "../portal-card";
import { PortalProvider } from "./components/portal-provider";
import { PortalShell } from "./components/portal-shell";
import { TabGate } from "./components/tab-gate";

type Props = PageProps<"/portal/[slug]">;

export default function PortalPage(props: Props) {
  return (
    <Suspense fallback={<Skeleton />}>
      <PortalContent {...props} />
    </Suspense>
  );
}

async function PortalContent({ params, searchParams }: Props) {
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
  const { key } = await searchParams;
  if (isSetupKey(key, portal)) {
    return (
      <SetupForm
        slug={portal.slug}
        name={await getClientName(portal)}
        clientName={portal.clientName}
        email={portal.clientEmail}
        setupKey={portal.token}
      />
    );
  }
  const session = await getSession(portal);
  if (!session && !portal.passwordHash) {
    return (
      <PortalCard
        title="Almost there"
        text="This portal is not set up yet. Please open the full link SevenX Labs sent you, or ask for a new one."
      />
    );
  }
  const login = {
    slug: portal.slug,
    name: await getClientName(portal),
    askEmail: portal.clientEmail !== "" && !(await isKnownDevice(portal)),
  };
  if (!session) return <LoginForm {...login} />;

  const [data, paymentDetails] = await Promise.all([
    getPortalData(portal),
    getPaymentDetails(portal),
  ]);
  const content = (
    <PortalProvider base={`/api/portal/${portal.slug}`} home={portalPath(portal.slug)}>
      <PortalShell data={data} paymentDetails={paymentDetails} />
    </PortalProvider>
  );
  return session === "tab" ? <TabGate login={login}>{content}</TabGate> : content;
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
