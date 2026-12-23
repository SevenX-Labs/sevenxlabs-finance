"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Check, MessageSquare, Plus, Search, Sparkles, X } from "lucide-react";
import type { Invoice, InvoiceFilter, InvoiceStatus } from "@/types/finance";
import { currencySymbol, formatINR } from "@/lib/format";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";

interface IncomeInvoicesProps {
  invoices: Invoice[];
  onMarkPaid: (id: string) => void;
  onAddInvoice: (inv: Omit<Invoice, "id">) => void;
}

const DEFAULT_CLIENTS = [
  "KickAt",
  "PuretyFarm",
  "Masako Enterprises",
  "YF Advisor",
];

const CLIENT_BILLING_DAY: Record<string, number> = {
  kickat: 1,
  puretyfarm: 20,
};

function getNextBillingDateIso(clientName: string, latestIso?: string): string {
  const billingDay = CLIENT_BILLING_DAY[clientName.toLowerCase()];
  if (latestIso && billingDay) {
    const d = new Date(latestIso);
    if (!Number.isNaN(d.getTime())) {
      const nextMonth = new Date(
        Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, billingDay)
      );
      return nextMonth.toISOString().slice(0, 10);
    }
  }
  const now = new Date();
  if (billingDay) {
    const target = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, billingDay)
    );
    return target.toISOString().slice(0, 10);
  }
  return now.toISOString().slice(0, 10);
}

function getTwoDaysPriorIso(dateIso: string): string {
  const d = new Date(`${dateIso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return dateIso;
  d.setUTCDate(d.getUTCDate() - 2);
  return d.toISOString().slice(0, 10);
}

function bumpMonthLabel(description: string): string {
  const match = description.match(/^(.*month\s*[-–]?\s*)(\d+)(.*)$/i);
  if (match) {
    const nextNum = parseInt(match[2], 10) + 1;
    return `${match[1]}${nextNum}${match[3]}`;
  }
  return description;
}

function formatIsoDate(iso?: string | null, fallback = "—"): string {
  if (!iso) return fallback;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return fallback;
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatFullDate(inv: Invoice): string {
  return formatIsoDate(inv.issuedAt, inv.date);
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

  const clientOptions = useMemo(() => {
    const set = new Set<string>(DEFAULT_CLIENTS);
    for (const inv of invoices) {
      if (inv.client.trim()) set.add(inv.client.trim());
    }
    return Array.from(set).sort();
  }, [invoices]);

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
    const text = `Hi ${inv.client}, friendly reminder regarding invoice ${inv.invoiceNumber} (${formatFullDate(inv)}) for ${formatINR(inv.amount)} (${inv.description}). Kindly process when convenient. Thank you!`;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(inv.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <header className="flex flex-col justify-between gap-4 pb-1 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-[28px] font-bold tracking-[-0.03em] text-zinc-950">
            Income &amp; Invoices
          </h1>
          <p className="mt-1 text-[14px] text-zinc-500">
            All client invoices and received income
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNew(true)}
          className="inline-flex w-fit items-center gap-2 rounded-full bg-zinc-950 px-5 py-2.5 text-[13.5px] font-semibold text-white shadow-[0_4px_14px_rgba(9,9,11,0.18)] transition-all hover:-translate-y-0.5 hover:bg-zinc-800 active:translate-y-0"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
          New Invoice
        </button>
      </header>

      {/* Summary strip */}
      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        {[
          {
            label: "TOTAL INCOME",
            value: formatINR(totalBilled),
            sub: `${invoices.length} total invoices`,
            dot: "bg-zinc-400",
          },
          {
            label: "RECEIVED",
            value: formatINR(received),
            sub: `${paidCount} paid invoices`,
            dot: "bg-emerald-500",
          },
          {
            label: "RECEIVABLES",
            value: formatINR(pending),
            sub: `${unpaidCount} pending invoices`,
            dot: "bg-amber-500",
          },
        ].map((kpi) => (
          <Card key={kpi.label} hover className="px-5 py-4">
            <div className="flex items-center gap-2">
              <span className={`h-2 w-2 rounded-full ${kpi.dot}`} />
              <span className="font-mono text-[11px] font-semibold tracking-[0.06em] text-zinc-500">
                {kpi.label}
              </span>
            </div>
            <div className="mt-2.5 font-mono text-[22px] font-bold leading-none tracking-[-0.02em] tabular-nums text-zinc-950 sm:text-[26px]">
              {kpi.value}
            </div>
            <div className="mt-1.5 text-[12px] text-zinc-500">{kpi.sub}</div>
          </Card>
        ))}
      </section>

      {/* Filter + Search */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="inline-flex w-fit items-center rounded-full border border-zinc-200/80 bg-zinc-100/80 p-1">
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
                className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition-all ${
                  filter === tab.key
                    ? "bg-zinc-950 text-white shadow-sm"
                    : "text-zinc-600 hover:text-zinc-950"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search client or invoice..."
              className="w-full rounded-full border border-zinc-200 bg-zinc-50 py-2 pr-4 pl-10 text-[13px] text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:bg-white focus:outline-none sm:w-[240px]"
            />
          </div>
        </div>

        {/* Desktop Table */}
        <div className="mt-4 hidden overflow-x-auto md:block">
          <table className="w-full min-w-[920px] border-collapse text-left">
            <thead>
              <tr className="border-b border-zinc-200/80 font-mono text-[11px] font-semibold tracking-[0.06em] text-zinc-500">
                <th className="py-3 pr-4">INVOICE</th>
                <th className="py-3 pr-4">INVOICE DATE</th>
                <th className="py-3 pr-4">PAYMENT DATE</th>
                <th className="py-3 pr-4">RECEIVED DATE</th>
                <th className="py-3 pr-4">CLIENT</th>
                <th className="py-3 pr-4">WORK DONE</th>
                <th className="py-3 pr-4 text-right">AMOUNT ({currencySymbol()})</th>
                <th className="py-3 pr-4 text-center">STATUS</th>
                <th className="py-3 text-right">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 text-[13.5px]">
              {filtered.map((inv) => (
                <tr key={inv.id} className="transition-colors hover:bg-zinc-50/90">
                  <td className="py-3.5 pr-4 font-mono text-[12.5px] font-medium text-zinc-600">
                    {inv.invoiceNumber}
                  </td>
                  <td className="py-3.5 pr-4 font-mono text-[12px] text-zinc-500 whitespace-nowrap">
                    {formatIsoDate(inv.issuedAt, inv.date)}
                  </td>
                  <td className="py-3.5 pr-4 font-mono text-[12px] text-zinc-700 whitespace-nowrap">
                    {formatIsoDate(inv.dueAt ?? inv.issuedAt, inv.date)}
                  </td>
                  <td className="py-3.5 pr-4 font-mono text-[12px] whitespace-nowrap">
                    {inv.paidAt ? (
                      <span className="font-semibold text-emerald-700">
                        {formatIsoDate(inv.paidAt)}
                      </span>
                    ) : (
                      <span className="text-zinc-400">—</span>
                    )}
                  </td>
                  <td className="py-3.5 pr-4 font-semibold text-zinc-900">
                    {inv.client}
                  </td>
                  <td className="py-3.5 pr-4 text-zinc-600">
                    {inv.description}
                  </td>
                  <td className="py-3.5 pr-4 text-right font-mono text-[14px] font-bold text-zinc-950 tabular-nums">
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
                          className="rounded-lg bg-zinc-950 px-3 py-1.5 text-[12px] font-semibold text-white transition-colors hover:bg-emerald-600"
                        >
                          Mark Paid
                        </button>
                        <button
                          type="button"
                          title="Copy WhatsApp reminder"
                          onClick={() => handleCopyReminder(inv)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 text-[11.5px] font-medium text-zinc-600 transition-colors hover:text-zinc-950"
                        >
                          {copiedId === inv.id ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <MessageSquare className="h-3.5 w-3.5" />
                          )}
                          <span className="hidden sm:inline">
                            {copiedId === inv.id ? "Copied" : "Remind"}
                          </span>
                        </button>
                      </div>
                    ) : (
                      <span className="text-[12.5px] text-zinc-400">Paid</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile Card View */}
        <div className="mt-4 space-y-3 md:hidden">
          {filtered.length > 0 ? (
            filtered.map((inv) => (
              <div
                key={inv.id}
                className="rounded-xl border border-zinc-200/80 bg-zinc-50/60 p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[14px] font-semibold text-zinc-900">
                      {inv.client}
                    </div>
                    <div className="mt-0.5 font-mono text-[11.5px] text-zinc-500">
                      {inv.invoiceNumber} · {formatIsoDate(inv.issuedAt, inv.date)}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-mono text-[15px] font-bold text-zinc-950 tabular-nums">
                      {formatINR(inv.amount)}
                    </div>
                    <div className="mt-1">
                      <StatusBadge status={inv.status} />
                    </div>
                  </div>
                </div>

                <div className="mt-3 space-y-1.5 border-t border-zinc-200/70 pt-3">
                  <div className="text-[12.5px] text-zinc-600">
                    {inv.description}
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[11px] text-zinc-500">
                    <span>Due: {formatIsoDate(inv.dueAt ?? inv.issuedAt, inv.date)}</span>
                    <span>
                      Received:{" "}
                      {inv.paidAt ? (
                        <span className="font-semibold text-emerald-700">
                          {formatIsoDate(inv.paidAt)}
                        </span>
                      ) : (
                        "—"
                      )}
                    </span>
                  </div>
                </div>

                {inv.status === "Unpaid" && (
                  <div className="mt-3 flex items-center gap-2 border-t border-zinc-200/70 pt-3">
                    <button
                      type="button"
                      onClick={() => onMarkPaid(inv.id)}
                      className="flex-1 rounded-lg bg-zinc-950 py-2.5 text-center text-[13px] font-semibold text-white active:bg-zinc-800"
                    >
                      Mark Paid
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyReminder(inv)}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 active:bg-zinc-100"
                    >
                      {copiedId === inv.id ? (
                        <Check className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <MessageSquare className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                )}
              </div>
            ))
          ) : (
            <div className="py-8 text-center text-[13.5px] text-zinc-500">
              No invoices match your search.
            </div>
          )}
        </div>
      </Card>

      {/* New Invoice Slide-over */}
      {showNew && (
        <NewInvoiceSlideOver
          nextNumber={`SXL-INV-${String(invoices.length + 1).padStart(3, "0")}`}
          clientOptions={clientOptions}
          invoices={invoices}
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
  clientOptions,
  invoices,
  onClose,
  onSubmit,
}: {
  nextNumber: string;
  clientOptions: string[];
  invoices: Invoice[];
  onClose: () => void;
  onSubmit: (inv: Omit<Invoice, "id">) => void;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const [selectedClient, setSelectedClient] = useState<string>("");
  const [customClient, setCustomClient] = useState<string>("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [issuedAt, setIssuedAt] = useState(today);
  const [status, setStatus] = useState<InvoiceStatus>("Unpaid");
  const [paidAt, setPaidAt] = useState(today);
  const [entryMode, setEntryMode] = useState<"monthly" | "extra">("monthly");
  const [autoFilledFrom, setAutoFilledFrom] = useState<string | null>(null);

  const isAddingNewClient = selectedClient === "__new__";

  const applyClientPreset = (clientName: string, mode: "monthly" | "extra") => {
    const clientInvoices = invoices
      .filter((i) => i.client.toLowerCase() === clientName.toLowerCase())
      .sort((a, b) => {
        const da = a.issuedAt ? new Date(a.issuedAt).getTime() : 0;
        const db = b.issuedAt ? new Date(b.issuedAt).getTime() : 0;
        return db - da;
      });

    if (mode === "extra") {
      setDescription("");
      setAmount("");
      setIssuedAt(today);
      setPaidAt(today);
      setAutoFilledFrom(null);
      return;
    }

    // Monthly retainer: prefer latest invoice containing "month", else latest overall
    const latestMonthly =
      clientInvoices.find((i) => /month/i.test(i.description)) ??
      clientInvoices[0];

    if (latestMonthly) {
      setDescription(bumpMonthLabel(latestMonthly.description));
      setAmount(String(latestMonthly.amount));
      const nextDueDate = getNextBillingDateIso(
        clientName,
        latestMonthly.issuedAt
      );
      setPaidAt(nextDueDate);
      // Pre-invoice created 2 days prior to expected payment date
      setIssuedAt(
        CLIENT_BILLING_DAY[clientName.toLowerCase()]
          ? getTwoDaysPriorIso(nextDueDate)
          : nextDueDate
      );
      setAutoFilledFrom(latestMonthly.invoiceNumber);
    } else {
      setAutoFilledFrom(null);
    }
  };

  const handleSelectClient = (value: string) => {
    setSelectedClient(value);
    if (!value || value === "__new__") {
      setAutoFilledFrom(null);
      setIssuedAt(today);
      setPaidAt(today);
      return;
    }
    applyClientPreset(value, entryMode);
  };

  const handleSwitchMode = (mode: "monthly" | "extra") => {
    setEntryMode(mode);
    if (selectedClient && selectedClient !== "__new__") {
      applyClientPreset(selectedClient, mode);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const finalClient = isAddingNewClient
      ? customClient.trim()
      : selectedClient.trim();
    const num = Number(amount);
    if (!finalClient || !num || num <= 0) return;

    onSubmit({
      invoiceNumber: nextNumber,
      date: issuedAt,
      issuedAt,
      dueAt: paidAt || issuedAt,
      paidAt: status === "Paid" ? paidAt || issuedAt : null,
      client: finalClient,
      description: description.trim() || "Service",
      amount: num,
      status,
      daysOutstanding: 0,
    });
  };

  return (
    <div
      className="animate-overlay-in fixed inset-0 z-50 flex justify-end bg-zinc-950/40 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="animate-slide-in-right flex h-full w-full max-w-md flex-col border-l border-zinc-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-100 px-6 py-5">
          <div>
            <h3 className="text-[18px] font-bold text-zinc-950">New Invoice</h3>
            <p className="mt-0.5 font-mono text-[12px] text-zinc-500">
              {nextNumber}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex flex-1 flex-col gap-4 overflow-y-auto p-6"
        >
          {/* Client Dropdown + Add New */}
          <div>
            <label className="mb-1.5 block text-[12.5px] font-semibold text-zinc-700">
              Client Name
            </label>
            <select
              required
              value={selectedClient}
              onChange={(e) => handleSelectClient(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-[14px] text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none"
            >
              <option value="">Select a client...</option>
              {clientOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
              <option value="__new__">+ Add New Client</option>
            </select>

            {isAddingNewClient && (
              <input
                type="text"
                required
                autoFocus
                value={customClient}
                onChange={(e) => setCustomClient(e.target.value)}
                placeholder="Type new client name..."
                className="mt-2.5 w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-[14px] text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none"
              />
            )}

            {autoFilledFrom && (
              <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11.5px] font-medium text-emerald-700">
                <Sparkles className="h-3.5 w-3.5" />
                Auto-filled from {autoFilledFrom} — pre-invoice set 2 days before due date
              </p>
            )}
          </div>

          {/* Monthly vs Extra Work Switch */}
          {selectedClient && !isAddingNewClient && (
            <div>
              <label className="mb-1.5 block text-[12.5px] font-semibold text-zinc-700">
                Invoice Type
              </label>
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-zinc-200/80 bg-zinc-100/80 p-1">
                <button
                  type="button"
                  onClick={() => handleSwitchMode("monthly")}
                  className={`rounded-lg py-2 text-[12.5px] font-semibold transition-all ${
                    entryMode === "monthly"
                      ? "bg-zinc-950 text-white shadow-sm"
                      : "text-zinc-600 hover:text-zinc-950"
                  }`}
                >
                  Monthly Payment
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchMode("extra")}
                  className={`rounded-lg py-2 text-[12.5px] font-semibold transition-all ${
                    entryMode === "extra"
                      ? "bg-zinc-950 text-white shadow-sm"
                      : "text-zinc-600 hover:text-zinc-950"
                  }`}
                >
                  Extra / One-Off Work
                </button>
              </div>
              {CLIENT_BILLING_DAY[selectedClient.toLowerCase()] &&
                entryMode === "monthly" && (
                  <p className="mt-1.5 text-[11.5px] text-zinc-500">
                    Fixed schedule:{" "}
                    <span className="font-semibold text-zinc-700">
                      {selectedClient} pays on the{" "}
                      {CLIENT_BILLING_DAY[selectedClient.toLowerCase()] === 1
                        ? "1st"
                        : "20th"}{" "}
                      of each month
                    </span>
                    .
                  </p>
                )}
            </div>
          )}

          {/* Work Done */}
          <div>
            <label className="mb-1.5 block text-[12.5px] font-semibold text-zinc-700">
              Work Done / Description
            </label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Purety Farm Month - 5"
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-[14px] text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:bg-white focus:outline-none"
            />
          </div>

          {/* Amount + Pre-Invoice / Invoice Date */}
          <div>
            <label className="mb-1.5 block text-[12.5px] font-semibold text-zinc-700">
              Amount ({currencySymbol()})
            </label>
            <input
              type="number"
              min="1"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="2000"
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 font-mono text-[14px] text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[12.5px] font-semibold text-zinc-700">
                Invoice Date
              </label>
              <input
                type="date"
                required
                value={issuedAt}
                onChange={(e) => setIssuedAt(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-[14px] text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-zinc-400">
                Pre-invoice / sent date
              </p>
            </div>

            <div>
              <label className="mb-1.5 block text-[12.5px] font-semibold text-zinc-700">
                {status === "Paid" ? "Payment Received Date" : "Expected Payment Date"}
              </label>
              <input
                type="date"
                required={status === "Paid"}
                value={paidAt}
                onChange={(e) => setPaidAt(e.target.value)}
                className={`w-full rounded-xl border px-3.5 py-2.5 text-[14px] text-zinc-900 focus:bg-white focus:outline-none ${
                  status === "Paid"
                    ? "border-emerald-200 bg-emerald-50/40 focus:border-emerald-500"
                    : "border-zinc-200 bg-zinc-50 focus:border-zinc-500"
                }`}
              />
              <p className="mt-1 text-[11px] text-zinc-400">
                {status === "Paid"
                  ? "Counts in this month's cash"
                  : "Planned due / collection date"}
              </p>
            </div>
          </div>

          {/* Status Toggle: Pending (Unpaid) / Paid */}
          <div>
            <label className="mb-1.5 block text-[12.5px] font-semibold text-zinc-700">
              Payment Status
            </label>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-zinc-200/80 bg-zinc-100/80 p-1">
              <button
                type="button"
                onClick={() => setStatus("Unpaid")}
                className={`rounded-lg py-2 text-[13px] font-semibold transition-all ${
                  status === "Unpaid"
                    ? "bg-amber-500 text-white shadow-sm"
                    : "text-zinc-600 hover:text-zinc-950"
                }`}
              >
                Unpaid (Pending)
              </button>
              <button
                type="button"
                onClick={() => {
                  setStatus("Paid");
                  if (!paidAt) setPaidAt(issuedAt);
                }}
                className={`rounded-lg py-2 text-[13px] font-semibold transition-all ${
                  status === "Paid"
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "text-zinc-600 hover:text-zinc-950"
                }`}
              >
                Paid
              </button>
            </div>

            {status === "Unpaid" ? (
              <p className="mt-2 rounded-lg border border-amber-200/80 bg-amber-50/70 px-3 py-2 text-[12px] text-amber-800">
                This pre-invoice will automatically appear in{" "}
                <span className="font-semibold">Receivables</span> until you
                mark it paid.
              </p>
            ) : (
              <p className="mt-2 rounded-lg border border-emerald-200/80 bg-emerald-50/70 px-3 py-2 text-[12px] text-emerald-800">
                Cash will be counted under the{" "}
                <span className="font-semibold">Payment Received Date</span>{" "}
                month/year.
              </p>
            )}
          </div>

          <div className="mt-auto flex flex-col-reverse gap-2.5 border-t border-zinc-100 pt-4 sm:flex-row">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-full border border-zinc-200 py-2.5 text-[13.5px] font-medium text-zinc-600 hover:bg-zinc-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 rounded-full bg-zinc-950 py-2.5 text-[13.5px] font-semibold text-white hover:bg-zinc-800"
            >
              Create Invoice
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
