"use client";

import {
  Bell,
  Clock,
  DollarSign,
  FileText,
  LayoutGrid,
  Receipt,
  Search,
  TrendingUp,
} from "lucide-react";
import type { NavSectionId } from "@/types/finance";
import { PERIOD_LABEL } from "@/data/mock-finance";

interface TopNavbarProps {
  activeSection: NavSectionId;
  onSelectSection: (section: NavSectionId) => void;
}

const NAV_ITEMS: {
  id: NavSectionId;
  label: string;
  icon: typeof LayoutGrid;
}[] = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "income", label: "Invoices", icon: DollarSign },
  { id: "expenses", label: "Expenses", icon: Receipt },
  { id: "receivables", label: "Aging", icon: Clock },
  { id: "payables", label: "Payables", icon: FileText },
  { id: "reports", label: "P&L", icon: TrendingUp },
];

export function TopNavbar({ activeSection, onSelectSection }: TopNavbarProps) {
  return (
    <header className="sticky top-0 z-40 w-full border-b border-white/[0.06] bg-[#0B0B0F]/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1320px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <button
          type="button"
          onClick={() => onSelectSection("overview")}
          className="flex shrink-0 items-center gap-2.5 text-left"
        >
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/15 bg-white/[0.06] font-mono text-[11px] font-bold text-white">
            7X
          </div>
          <div className="leading-none">
            <div className="font-mono text-[13px] font-bold tracking-[0.12em] text-white">
              SEVENX
            </div>
            <div className="mt-0.5 font-mono text-[8.5px] font-medium tracking-[0.2em] text-zinc-500">
              LEDGER
            </div>
          </div>
        </button>

        {/* Center Floating Pill Nav */}
        <nav
          aria-label="Main navigation"
          className="flex items-center gap-0.5 overflow-x-auto rounded-full border border-white/[0.08] bg-[#141419] p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className={`relative flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-medium transition-all ${
                  isActive
                    ? "bg-gradient-to-b from-white/[0.16] to-white/[0.06] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_0_16px_rgba(168,85,247,0.18)] ring-1 ring-white/[0.14]"
                    : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
                }`}
              >
                <Icon
                  className={`h-3.5 w-3.5 shrink-0 ${
                    isActive ? "text-white" : "text-zinc-500"
                  }`}
                  strokeWidth={1.75}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Actions */}
        <div className="hidden shrink-0 items-center gap-2 sm:flex">
          <div className="rounded-full border border-white/[0.08] bg-[#141419] px-3 py-1 font-mono text-[10.5px] font-medium tracking-[0.06em] text-zinc-300">
            {PERIOD_LABEL}
          </div>
          <button
            type="button"
            aria-label="Search"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.08] bg-[#141419] text-zinc-400 transition-colors hover:border-white/20 hover:text-white"
          >
            <Search className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            aria-label="Notifications"
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.08] bg-[#141419] text-zinc-400 transition-colors hover:border-white/20 hover:text-white"
          >
            <Bell className="h-3.5 w-3.5" strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </header>
  );
}
