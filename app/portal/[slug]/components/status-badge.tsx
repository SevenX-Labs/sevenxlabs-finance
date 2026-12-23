const GREEN = "border-green-200 bg-green-50 text-green-700";
const AMBER = "border-amber-200 bg-amber-50 text-amber-700";
const RED = "border-red-200 bg-red-50 text-red-700";
const ORANGE = "border-orange-200 bg-orange-50 text-orange-700";
const BLUE = "border-blue-200 bg-blue-50 text-blue-700";
const GRAY = "border-gray-200 bg-gray-50 text-gray-600";

/** Every status the portal shows, in the client's words. */
const STATUS = {
  active: ["Active", GREEN],
  on_hold: ["On hold", AMBER],
  completed: ["Completed", GREEN],
  paid: ["Paid", GREEN],
  due: ["Due", AMBER],
  overdue: ["Overdue", RED],
  partial: ["Partly paid", AMBER],
  verifying: ["Verifying", BLUE],
  pending_review: ["Pending", AMBER],
  accepted: ["Accepted", BLUE],
  in_progress: ["In progress", ORANGE],
  todo: ["Planned", GRAY],
  review: ["In review", BLUE],
  done: ["Done", GREEN],
  declined: ["Declined", RED],
  awaiting_review: ["Pending review", AMBER],
  approved: ["Approved", GREEN],
  changes_requested: ["Needs changes", RED],
  low: ["Low", GRAY],
  normal: ["Normal", GRAY],
  high: ["High", RED],
} as const satisfies Record<string, readonly [string, string]>;

export function StatusBadge({ status }: { status: string }) {
  const [label, tone] = Object.hasOwn(STATUS, status)
    ? STATUS[status as keyof typeof STATUS]
    : [status, GRAY];
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12px] font-medium whitespace-nowrap ${tone}`}
    >
      {status === "in_progress" && (
        <span className="h-1.5 w-1.5 rounded-full bg-orange-500 motion-safe:animate-pulse" />
      )}
      {label}
    </span>
  );
}
