"use client";

import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import type { InvoiceStatus, NewEntryPayload } from "@/types/finance";
import { currencySymbol } from "@/lib/format";

interface NewEntryModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (payload: NewEntryPayload) => void;
}

export function NewEntryModal({
  open,
  onClose,
  onSubmit,
}: NewEntryModalProps) {
  const [kind, setKind] = useState<"invoice" | "expense">("invoice");
  const [clientOrCategory, setClientOrCategory] = useState("");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [status, setStatus] = useState<InvoiceStatus>("Unpaid");
  const [expenseType, setExpenseType] = useState<"business" | "personal">(
    "business"
  );

  if (!open) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!numericAmount || numericAmount <= 0) return;

    onSubmit({
      kind,
      title: title.trim() || (kind === "invoice" ? "Work done" : "Other cost"),
      clientOrCategory:
        clientOrCategory.trim() ||
        (kind === "invoice" ? "New Customer" : "General"),
      amount: numericAmount,
      status,
      expenseType,
    });

    setClientOrCategory("");
    setTitle("");
    setAmount("");
    onClose();
  };

  return (
    <div className="animate-overlay-in fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-xs">
      <div className="animate-scale-in w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-[17px] font-bold text-zinc-950">
              New Entry
            </h3>
            <p className="mt-0.5 text-[13px] text-zinc-500">
              Add client income or record a business/personal expense.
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

        {/* Kind switch */}
        <div className="mt-5 grid grid-cols-2 rounded-full border border-zinc-200/80 bg-zinc-100/80 p-1">
          <button
            type="button"
            onClick={() => setKind("invoice")}
            className={`rounded-full py-2 text-[13px] font-medium transition-all ${
              kind === "invoice"
                ? "bg-zinc-950 text-white shadow-sm"
                : "text-zinc-600 hover:text-zinc-950"
            }`}
          >
            Income (Invoice)
          </button>
          <button
            type="button"
            onClick={() => setKind("expense")}
            className={`rounded-full py-2 text-[13px] font-medium transition-all ${
              kind === "expense"
                ? "bg-zinc-950 text-white shadow-sm"
                : "text-zinc-600 hover:text-zinc-950"
            }`}
          >
            Expense
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-[13px] font-medium text-zinc-700">
              {kind === "invoice" ? "Client Name" : "Expense Name"}
            </label>
            <input
              type="text"
              required
              value={clientOrCategory}
              onChange={(e) => setClientOrCategory(e.target.value)}
              placeholder={
                kind === "invoice" ? "e.g. PuretyFarm" : "e.g. Internet bill"
              }
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-[14px] text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[13px] font-medium text-zinc-700">
              Description
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                kind === "invoice"
                  ? "e.g. Made their website"
                  : "e.g. Monthly Wi-Fi"
              }
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-[14px] text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-[13px] font-medium text-zinc-700">
                Amount ({currencySymbol()})
              </label>
              <input
                type="number"
                min="1"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="5000"
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 font-mono text-[14px] text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:bg-white focus:outline-none"
              />
            </div>

            {kind === "invoice" ? (
              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-zinc-700">
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as InvoiceStatus)}
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-[14px] text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none"
                >
                  <option value="Unpaid">Pending</option>
                  <option value="Paid">Paid</option>
                </select>
              </div>
            ) : (
              <div>
                <label className="mb-1.5 block text-[13px] font-medium text-zinc-700">
                  Type
                </label>
                <select
                  value={expenseType}
                  onChange={(e) =>
                    setExpenseType(e.target.value as "business" | "personal")
                  }
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-[14px] text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none"
                >
                  <option value="business">Business Expense</option>
                  <option value="personal">Personal Expense</option>
                </select>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-zinc-200 px-4 py-2.5 text-[13px] font-medium text-zinc-600 hover:bg-zinc-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-full bg-zinc-950 px-5 py-2.5 text-[13px] font-semibold text-white hover:bg-zinc-800"
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
