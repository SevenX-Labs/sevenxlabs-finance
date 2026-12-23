import Link from "next/link";
import { PortalCard } from "./portal-card";
import { SECONDARY } from "./styles";

export default function PortalNotFound() {
  return (
    <PortalCard
      title="Portal not found"
      text="This link is not valid. It may have been replaced by a newer one."
    >
      <Link href="/portal" className={`${SECONDARY} mt-6 w-full`}>
        Enter a portal code
      </Link>
    </PortalCard>
  );
}
