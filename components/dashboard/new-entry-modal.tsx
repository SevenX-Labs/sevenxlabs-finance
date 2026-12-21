"use client";

import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import type { InvoiceStatus, NewEntryPayload } from "@/types/finance";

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
      title: title.trim() || (kind === "invoice" ? "Consulting" : "Misc"),
      clientOrCategory:
        clientOrCategory.trim() ||
        (kind === "invoice" ? "New Client" : "General"),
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl border border-[#E4E4E7] bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-[15px] font-semibold text-[#09090B]">
              New Ledger Entry
            </h3>
            <p className="mt-0.5 text-[11.5px] text-[#A1A1AA]">
              Add an invoice or record an outflow.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#A1A1AA] hover:bg-[#F4F4F5] hover:text-[#09090B]"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Kind switch */}
        <div className="mt-4 grid grid-cols-2 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-0.5">
          <button
            type="button"
            onClick={() => setKind("invoice")}
            className={`rounded-md py-1.5 text-[12px] font-medium transition-colors ${
              kind === "invoice"
                ? "bg-[#09090B] text-white"
                : "text-[#71717A] hover:text-[#09090B]"
            }`}
          >
            Invoice
          </button>
          <button
            type="button"
            onClick={() => setKind("expense")}
            className={`rounded-md py-1.5 text-[12px] font-medium transition-colors ${
              kind === "expense"
                ? "bg-[#09090B] text-white"
                : "text-[#71717A] hover:text-[#09090B]"
            }`}
          >
            Expense / Draw
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#52525B]">
              {kind === "invoice" ? "Client Name" : "Category"}
            </label>
            <input
              type="text"
              required
              value={clientOrCategory}
              onChange={(e) => setClientOrCategory(e.target.value)}
              placeholder={
                kind === "invoice" ? "e.g. PuretyFarm" : "e.g. Cloud Hosting"
              }
              className="w-full rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 text-[12.5px] text-[#09090B] placeholder:text-[#D4D4D8] focus:border-[#09090B] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#52525B]">
              Description
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                kind === "invoice"
                  ? "e.g. Web Development"
                  : "e.g. Monthly server bill"
              }
              className="w-full rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 text-[12.5px] text-[#09090B] placeholder:text-[#D4D4D8] focus:border-[#09090B] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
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

            {kind === "invoice" ? (
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#52525B]">
                  Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as InvoiceStatus)}
                  className="w-full rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 text-[12.5px] text-[#09090B] focus:border-[#09090B] focus:outline-none"
                >
                  <option value="Unpaid">Unpaid</option>
                  <option value="Paid">Paid</option>
                </select>
              </div>
            ) : (
              <div>
                <label className="mb-1 block text-[11px] font-medium text-[#52525B]">
                  Type
                </label>
                <select
                  value={expenseType}
                  onChange={(e) =>
                    setExpenseType(e.target.value as "business" | "personal")
                  }
                  className="w-full rounded-lg border border-[#E4E4E7] bg-white px-3 py-2 text-[12.5px] text-[#09090B] focus:border-[#09090B] focus:outline-none"
                >
                  <option value="business">Business Ops</option>
                  <option value="personal">Personal Draw</option>
                </select>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#E4E4E7] px-3.5 py-2 text-[12px] font-medium text-[#71717A] hover:bg-[#F4F4F5]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#09090B] px-4 py-2 text-[12px] font-semibold text-white hover:opacity-80"
            >
              Add Entry
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
