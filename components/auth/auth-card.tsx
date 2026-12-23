import Image from "next/image";
import type { ReactNode } from "react";

export function AuthCard({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-dvh items-stretch justify-center bg-[#f7f8fc] sm:items-center sm:p-6 dark:bg-background">
      <div className="animate-fade-in flex w-full flex-col justify-center bg-white px-6 py-10 sm:max-w-[420px] sm:rounded-2xl sm:border sm:border-zinc-200 sm:px-9 sm:shadow-[0_4px_24px_rgba(0,0,0,0.06)]">
        <div className="mb-8 flex items-center justify-center gap-2.5">
          <Image
            src="/logo-7x.png"
            alt="SevenX Labs"
            width={34}
            height={34}
            priority
            className="h-8 w-8 object-contain"
          />
          <span className="font-heading text-[24px] font-bold tracking-[-0.03em] text-zinc-950">
            SevenX
            <span className="ml-0.5 inline-block h-2 w-2 rounded-full bg-[#059669]" />{" "}
            <span className="font-medium text-zinc-500">Finance</span>
          </span>
        </div>
        {children}
      </div>
    </main>
  );
}

export const PRIMARY_BUTTON =
  "flex min-h-12 w-full items-center justify-center gap-2 rounded-[10px] bg-accent-600 px-4 text-[14.5px] font-semibold text-accent-contrast transition-colors hover:bg-accent-700 disabled:opacity-60";
export const SECONDARY_BUTTON =
  "flex min-h-12 w-full items-center justify-center gap-2 rounded-[10px] border border-zinc-200 bg-white px-4 text-[14px] font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-60";
