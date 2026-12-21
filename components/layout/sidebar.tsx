"use client";

import {
  Clock,
  DollarSign,
  FileText,
  LayoutGrid,
  Receipt,
  TrendingUp,
} from "lucide-react";
import type { NavSectionId } from "@/types/finance";
import { PERIOD_LABEL } from "@/data/mock-finance";

interface SidebarProps {
  activeSection: NavSectionId;
  onSelectSection: (section: NavSectionId) => void;
}

const NAV_ITEMS: {
  id: NavSectionId;
  label: string;
  icon: typeof LayoutGrid;
}[] = [
  { id: "overview", label: "CFO Overview", icon: LayoutGrid },
  { id: "income", label: "Income & Invoices", icon: DollarSign },
  { id: "expenses", label: "Expenses & Drawings", icon: Receipt },
  { id: "receivables", label: "Receivables & Aging", icon: Clock },
  { id: "payables", label: "Payables & Bills", icon: FileText },
  { id: "reports", label: "P&L Reports", icon: TrendingUp },
];

export function Sidebar({ activeSection, onSelectSection }: SidebarProps) {
  return (
    <aside className="hidden w-[224px] shrink-0 flex-col justify-between border-r border-[#18181B] bg-[#09090B] lg:flex">
      <div>
        {/* Brand */}
        <div className="px-6 pt-7 pb-7">
          <div className="font-mono text-[15px] font-bold tracking-[0.14em] text-[#FAFAFA]">
            SEVENX
          </div>
          <div className="mt-0.5 font-mono text-[10px] font-medium tracking-[0.22em] text-[#52525B]">
            LEDGER
          </div>
        </div>

        {/* Navigation */}
        <nav className="space-y-1 px-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className={`group relative flex w-full items-center gap-3 rounded-lg px-4 py-2.5 text-left text-[12.5px] font-medium transition-colors ${
                  isActive
                    ? "bg-white/[0.08] text-[#FAFAFA]"
                    : "text-[#71717A] hover:bg-white/[0.04] hover:text-[#D4D4D8]"
                }`}
              >
                {isActive ? (
                  <span className="absolute top-1.5 bottom-1.5 left-0 w-[2.5px] rounded-r-full bg-white" />
                ) : null}
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive
                      ? "text-white"
                      : "text-[#52525B] group-hover:text-[#A1A1AA]"
                  }`}
                  strokeWidth={1.75}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Period pill */}
      <div className="p-4">
        <div className="flex items-center justify-between rounded-lg border border-[#27272A] bg-[#18181B] px-3.5 py-2.5">
          <span className="font-mono text-[10px] font-medium tracking-[0.12em] text-[#52525B]">
            PERIOD
          </span>
          <span className="font-mono text-[11px] font-semibold text-[#FAFAFA]">
            {PERIOD_LABEL}
          </span>
        </div>
      </div>
    </aside>
  );
}
