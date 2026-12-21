"use client";

import { useState, type FormEvent } from "react";
import { Check, MessageSquare, Plus, Search, X } from "lucide-react";
import type { Invoice, InvoiceFilter } from "@/types/finance";
import { formatINR } from "@/lib/format";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";

interface IncomeInvoicesProps {
  invoices: Invoice[];
  onMarkPaid: (id: string) => void;
  onAddInvoice: (inv: Omit<Invoice, "id">) => void;
}

export function IncomeInvoices({
  invoices,
  onMarkPaid,
  onAddInvoice,
}: IncomeInvoicesProps) {
  const [filter, setFilter] = useState<InvoiceFilter>("all");
  const [search, setSearch] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);

  const totalBilled = invoices.reduce((s, i) => s + i.amount, 0);
  const received = invoices
    .filter((i) => i.status === "Paid")
    .reduce((s, i) => s + i.amount, 0);
  const pending = totalBilled - received;
  const paidCount = invoices.filter((i) => i.status === "Paid").length;
  const unpaidCount = invoices.filter((i) => i.status === "Unpaid").length;

  const filtered = invoices
    .filter((inv) => {
      if (filter === "paid") return inv.status === "Paid";
      if (filter === "unpaid") return inv.status === "Unpaid";
      return true;
    })
    .filter((inv) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        inv.client.toLowerCase().includes(q) ||
        inv.invoiceNumber.toLowerCase().includes(q) ||
        inv.description.toLowerCase().includes(q)
      );
    });

  const handleCopyReminder = (inv: Invoice) => {
    const text = `Hi ${inv.client}, friendly reminder regarding invoice ${inv.invoiceNumber} for ${formatINR(inv.amount)} (${inv.description}). Kindly process when convenient. Thank you!`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(inv.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <header className="flex flex-col justify-between gap-4 pb-2 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-[26px] font-bold tracking-[-0.03em] text-zinc-950">
            Income & Invoices
          </h1>
          <p className="mt-1 text-[14px] text-zinc-500">
            All client invoices and received income
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNew(true)}
          className="inline-flex w-fit items-center gap-2 rounded-full bg-zinc-950 px-5 py-2.5 text-[13.5px] font-semibold text-white shadow-sm transition-all hover:bg-zinc-800"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          New Invoice
        </button>
      </header>

      {/* Summary strip */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        {[
          { label: "TOTAL INCOME", value: formatINR(totalBilled), dot: "bg-zinc-400" },
          { label: "RECEIVED", value: formatINR(received), dot: "bg-emerald-500" },
          { label: "RECEIVABLES", value: formatINR(pending), dot: "bg-amber-500" },
        ].map((kpi) => (
          <Card key={kpi.label} hover className="px-4 py-4">
            <div className="flex items-center gap-2">
              <span className={`h-1.5 w-1.5 rounded-full ${kpi.dot}`} />
              <span className="font-mono text-[10px] font-medium tracking-[0.1em] text-[#A1A1AA]">
                {kpi.label}
              </span>
            </div>
            <div className="mt-2.5 font-mono text-[22px] font-bold tracking-[-0.02em] tabular-nums text-[#09090B]">
              {kpi.value}
            </div>
          </Card>
        ))}
      </section>

      {/* Filter + Search */}
      <Card className="p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex items-center rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-0.5">
            {(
              [
                { key: "all", label: `All (${invoices.length})` },
                { key: "paid", label: `Paid (${paidCount})` },
                { key: "unpaid", label: `Pending (${unpaidCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  filter === tab.key
                    ? "bg-[#09090B] text-white"
                    : "text-[#71717A] hover:text-[#09090B]"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#A1A1AA]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search client or invoice..."
              className="w-full rounded-lg border border-[#E4E4E7] bg-white py-1.5 pr-3 pl-9 text-[12px] text-[#09090B] placeholder:text-[#D4D4D8] focus:border-[#09090B] focus:outline-none sm:w-[220px]"
            />
          </div>
        </div>

        {/* Table */}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#E4E4E7] font-mono text-[10px] font-medium tracking-[0.08em] text-[#A1A1AA]">
                <th className="py-3 pr-4">INVOICE</th>
                <th className="py-3 pr-4">DATE</th>
                <th className="py-3 pr-4">CLIENT</th>
                <th className="py-3 pr-4">WORK DONE</th>
                <th className="py-3 pr-4 text-right">AMOUNT (₹)</th>
                <th className="py-3 pr-4 text-center">STATUS</th>
                <th className="py-3 text-right">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F4F4F5] text-[12px]">
              {filtered.map((inv) => (
                <tr key={inv.id} className="transition-colors hover:bg-[#FAFAFA]">
                  <td className="py-3.5 pr-4 font-mono text-[11.5px] text-[#71717A]">
                    {inv.invoiceNumber}
                  </td>
                  <td className="py-3.5 pr-4 text-[#A1A1AA]">{inv.date}</td>
                  <td className="py-3.5 pr-4 font-medium text-[#09090B]">
                    {inv.client}
                  </td>
                  <td className="py-3.5 pr-4 text-[#71717A]">
                    {inv.description}
                  </td>
                  <td className="py-3.5 pr-4 text-right font-mono font-medium text-[#09090B] tabular-nums">
                    {formatINR(inv.amount)}
                  </td>
                  <td className="py-3.5 pr-4 text-center">
                    <StatusBadge status={inv.status} />
                  </td>
                  <td className="py-3.5 text-right">
                    {inv.status === "Unpaid" ? (
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onMarkPaid(inv.id)}
                          className="rounded-md bg-[#09090B] px-2.5 py-1 text-[11px] font-medium text-white transition-opacity hover:opacity-80"
                        >
                          Mark Paid
                        </button>
                        <button
                          type="button"
                          title="Copy WhatsApp reminder"
                          onClick={() => handleCopyReminder(inv)}
                          className="inline-flex h-6 items-center gap-1 rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2 text-[10.5px] font-medium text-[#71717A] transition-colors hover:text-[#09090B]"
                        >
                          {copiedId === inv.id ? (
                            <Check className="h-3 w-3 text-[#09090B]" />
                          ) : (
                            <MessageSquare className="h-3 w-3" />
                          )}
                          <span className="hidden sm:inline">
                            {copiedId === inv.id ? "Copied" : "WhatsApp"}
                          </span>
                        </button>
                      </div>
                    ) : (
                      <span className="text-[#D4D4D8]">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* New Invoice Slide-over */}
      {showNew && (
        <NewInvoiceSlideOver
          nextNumber={`SXL-INV-${String(invoices.length + 1).padStart(3, "0")}`}
          onClose={() => setShowNew(false)}
          onSubmit={(inv) => {
            onAddInvoice(inv);
            setShowNew(false);
          }}
        />
      )}
    </div>
  );
}

function NewInvoiceSlideOver({
  nextNumber,
  onClose,
  onSubmit,
}: {
  nextNumber: string;
  onClose: () => void;
  onSubmit: (inv: Omit<Invoice, "id">) => void;
}) {
  const [client, setClient] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (!num || num <= 0) return;
    onSubmit({
      invoiceNumber: nextNumber,
      date: "Dec 21",
      client: client.trim() || "New Client",
      description: description.trim() || "Consulting",
      amount: num,
      status: "Unpaid",
      daysOutstanding: 0,
    });
  };

  return (
    <div className="animate-overlay-in fixed inset-0 z-50 flex justify-end bg-black/30 backdrop-blur-sm">
      <div className="animate-slide-in-right flex h-full w-full max-w-md flex-col border-l border-[#F4F4F5] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E4E4E7] px-6 py-5">
          <div>
            <h3 className="text-[16px] font-bold text-zinc-950">
              New Invoice
            </h3>
            <p className="mt-0.5 font-mono text-[11.5px] text-[#A1A1AA]">
              {nextNumber}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#A1A1AA] hover:bg-[#F4F4F5] hover:text-[#09090B]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-4 p-6">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#52525B]">
              Client Name
            </label>
            <input
              type="text"
              required
              value={client}
              onChange={(e) => setClient(e.target.value)}
              placeholder="e.g. PuretyFarm"
              className="w-full rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 text-[12.5px] text-[#09090B] placeholder:text-[#D4D4D8] focus:border-[#09090B] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#52525B]">
              Work Done
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Web Development"
              className="w-full rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 text-[12.5px] text-[#09090B] placeholder:text-[#D4D4D8] focus:border-[#09090B] focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#52525B]">
              Amount (₹)
            </label>
            <input
              type="number"
              min="1"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="5000"
              className="w-full rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 font-mono text-[12.5px] text-[#09090B] placeholder:text-[#D4D4D8] focus:border-[#09090B] focus:outline-none"
            />
          </div>

          <div className="mt-auto flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-lg border border-[#E4E4E7] py-2 text-[12px] font-medium text-[#71717A] hover:bg-[#F4F4F5]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 rounded-lg bg-[#09090B] py-2 text-[12px] font-semibold text-white hover:opacity-80"
            >
              Create Invoice
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
