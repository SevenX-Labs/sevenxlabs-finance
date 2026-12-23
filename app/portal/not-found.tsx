import Link from "next/link";
import { PortalCard } from "./portal-card";
import { SECONDARY } from "./styles";

export default function PortalNotFound() {
  return (
    <PortalCard
      title="Portal not found"
      text="There is no portal at this address. Please check it with SevenX Labs."
    >
      <Link href="/portal" className={`${SECONDARY} mt-6 w-full`}>
        Try another name
      </Link>
    </PortalCard>
  );
}
