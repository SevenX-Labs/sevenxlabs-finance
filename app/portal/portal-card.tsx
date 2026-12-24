import Image from "next/image";
import type { ReactNode } from "react";

/** The centred card behind the login forms and the "not available" pages. */
export function PortalCard({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <main className="flex flex-1 items-center justify-center bg-white p-5">
      <div className="w-full max-w-[400px] rounded-xl border border-gray-200 bg-white p-6 text-center shadow-[0_1px_3px_rgba(0,0,0,0.08)] sm:p-8">
        <Image
          src="/logo-7x.png"
          alt="SevenX Labs"
          width={48}
          height={48}
          priority
          className="mx-auto h-12 w-12 object-contain"
        />
        <h1 className="mt-5 text-[28px] leading-tight font-semibold">{title}</h1>
        <p className="mt-2 text-[#666666]">{text}</p>
        {children}
      </div>
    </main>
  );
}
