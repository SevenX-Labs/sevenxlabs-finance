import type { ReactNode } from "react";
import { Wallet } from "lucide-react";

export function AuthCard({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-dvh items-stretch justify-center sm:items-center sm:p-6">
      <div className="animate-fade-in flex w-full flex-col justify-center bg-white px-6 py-10 sm:max-w-[420px] sm:rounded-3xl sm:border sm:border-zinc-200 sm:px-9 sm:shadow-[0_12px_48px_rgba(9,9,11,0.08)]">
        <div className="mb-8 flex items-center justify-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-950 text-accent-400">
            <Wallet className="h-5 w-5" strokeWidth={2} />
          </span>
          <span className="text-[19px] font-bold tracking-[-0.02em] text-zinc-950">
            SevenX Finance
          </span>
        </div>
        {children}
      </div>
    </main>
  );
}

export const PRIMARY_BUTTON =
  "flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-accent-600 px-4 text-[14.5px] font-semibold text-accent-contrast transition-colors hover:bg-accent-700 disabled:opacity-60";
export const SECONDARY_BUTTON =
  "flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 text-[14px] font-medium text-zinc-700 transition-colors hover:bg-zinc-50 disabled:opacity-60";
