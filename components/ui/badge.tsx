import type { InvoiceStatus } from "@/types/finance";

interface StatusBadgeProps {
  status: InvoiceStatus;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  if (status === "Paid") {
    return (
      <span className="inline-flex items-center rounded-md border border-[#E4E4E7] bg-[#F4F4F5] px-2.5 py-0.5 text-[11px] font-medium text-[#09090B]">
        Paid
      </span>
    );
  }

  return (
    <span className="inline-flex items-center rounded-md border border-dashed border-[#A1A1AA] bg-transparent px-2.5 py-0.5 text-[11px] font-medium text-[#71717A]">
      Unpaid
    </span>
  );
}
