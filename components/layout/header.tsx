"use client";

import { Plus } from "lucide-react";
import type { CapexMode } from "@/types/finance";

interface HeaderProps {
  capexMode: CapexMode;
  onChangeCapexMode: (mode: CapexMode) => void;
  onOpenNewEntry: () => void;
}

export function Header({
  capexMode,
  onChangeCapexMode,
  onOpenNewEntry,
}: HeaderProps) {
  return (
    <header className="flex flex-col justify-between gap-4 pb-6 sm:flex-row sm:items-center">
      <div>
        <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[#09090B]">
          CFO Overview
        </h1>
        <p className="mt-0.5 text-[11.5px] text-[#A1A1AA]">
          SevenX Labs · Executive Finance
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {/* Segmented Capex Toggle */}
        <div className="inline-flex items-center rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-0.5">
          <button
            type="button"
            onClick={() => onChangeCapexMode("include")}
            className={`rounded-md px-3 py-1.5 text-[11.5px] font-medium transition-colors ${
              capexMode === "include"
                ? "bg-[#09090B] text-white"
                : "text-[#71717A] hover:text-[#09090B]"
            }`}
          >
            Include Capex
          </button>
          <button
            type="button"
            onClick={() => onChangeCapexMode("exclude")}
            className={`rounded-md px-3 py-1.5 text-[11.5px] font-medium transition-colors ${
              capexMode === "exclude"
                ? "bg-[#09090B] text-white"
                : "text-[#71717A] hover:text-[#09090B]"
            }`}
          >
            Exclude ₹27k Mobile
          </button>
        </div>

        {/* Primary Action */}
        <button
          type="button"
          onClick={onOpenNewEntry}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#09090B] px-3.5 py-2 text-[12px] font-semibold text-white transition-opacity hover:opacity-80"
        >
          <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
          <span>New Entry</span>
        </button>
      </div>
    </header>
  );
}
