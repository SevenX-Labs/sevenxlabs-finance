import { formatMoment, type PortalData } from "@/lib/portal";
import { StatusBadge } from "./status-badge";

export function TaskRequestList({
  items,
}: {
  items: NonNullable<PortalData["requests"]>;
}) {
  if (items.length === 0) return null;
  return (
    <div className="mt-6">
      <h3 className="font-semibold">My requests</h3>
      <ul className="mt-2 divide-y divide-gray-200 border-t border-gray-200">
        {items.map((r) => (
          <li key={r.id} className="py-3">
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 font-medium break-words">{r.title}</p>
              <StatusBadge status={r.status} />
            </div>
            <div className="mt-1.5 flex items-center gap-2 text-[12px] text-[#666666]">
              <StatusBadge status={r.priority} />
              {formatMoment(r.createdAt)}
            </div>
            {r.status === "declined" && r.declineReason && (
              <p className="mt-1.5 text-[13px] break-words text-red-700">
                Declined: {r.declineReason}
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
