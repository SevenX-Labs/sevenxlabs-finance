import Image from "next/image";
import type { PortalData } from "@/lib/portal";
import { StatusBadge } from "./status-badge";

export function PortalHeader({ data }: { data: PortalData }) {
  return (
    <header className="pb-2">
      <Image
        src="/logo-7x.png"
        alt="SevenX Labs"
        width={32}
        height={32}
        priority
        className="h-8 w-8 object-contain"
      />
      <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2">
        <h1 className="min-w-0 text-[28px] leading-tight font-semibold break-words">
          {data.name}
        </h1>
        <StatusBadge status={data.projectStatus} />
      </div>
      <p className="mt-1.5 text-[#666666]">{data.welcomeMessage}</p>
    </header>
  );
}
