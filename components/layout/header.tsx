"use client";

import { Plus } from "lucide-react";

interface HeaderProps {
  onOpenNewEntry: () => void;
}

export function Header({ onOpenNewEntry }: HeaderProps) {
  return (
    <header className="flex flex-col justify-between gap-4 pb-2 sm:flex-row sm:items-center">
      <div>
        <h1 className="text-[28px] font-bold tracking-[-0.03em] text-zinc-950 sm:text-[30px]">
          Financial Overview
        </h1>
        <p className="mt-1 text-[14px] text-zinc-500">
          SevenX Labs · Track income, expenses, net profit, and cash flow
        </p>
      </div>

      <button
        type="button"
        onClick={onOpenNewEntry}
        className="inline-flex w-fit items-center gap-2 rounded-full bg-zinc-950 px-5 py-2.5 text-[13.5px] font-semibold text-white shadow-[0_4px_14px_rgba(9,9,11,0.18)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-zinc-800 active:translate-y-0"
      >
        <Plus className="h-4 w-4" strokeWidth={2.5} />
        <span>New Entry</span>
      </button>
    </header>
  );
}
