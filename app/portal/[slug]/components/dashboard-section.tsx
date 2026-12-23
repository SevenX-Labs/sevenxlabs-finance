import { formatMoment, formatMoney, type PortalData, type PortalTab } from "@/lib/portal";
import { TabLink } from "./portal-shell";
import { Empty, Section } from "./section";
import { listWork } from "./tasks-section";

const PENDING = ["pending_review", "todo"];
const ACTIVE = ["accepted", "in_progress", "review"];

/** Read only: everything here is acted on from its own page. */
export function DashboardSection({ data }: { data: PortalData }) {
  const work = data.requests || data.tasks ? listWork(data) : null;
  const count = (statuses: string[]) =>
    work?.filter((w) => statuses.includes(w.status)).length ?? 0;
  const cards: { label: string; value: string | number; tab: PortalTab }[] = [
    ...(work
      ? ([
          { label: "Pending", value: count(PENDING), tab: "tasks" },
          { label: "Active", value: count(ACTIVE), tab: "tasks" },
          { label: "Done", value: count(["done"]), tab: "tasks" },
        ] as const)
      : []),
    ...(data.payments
      ? ([
          {
            label: "Due",
            value: formatMoney(data.payments.outstanding, data.payments.currency),
            tab: "payments",
          },
        ] as const)
      : []),
  ];

  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        {cards.map((c) => (
          <TabLink
            key={c.label}
            tab={c.tab}
            className="min-w-0 rounded-xl border border-gray-200 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.08)] transition-colors hover:bg-gray-50 focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:outline-none"
          >
            <span className="block text-[#666666]">{c.label}</span>
            <span className="mt-1 block text-[22px] font-semibold break-words tabular-nums md:text-[24px]">
              {c.value}
            </span>
          </TabLink>
        ))}
      </div>
      <Section title="Recent Activity">
        {data.recent.length === 0 ? (
          <Empty>Updates on your project will appear here.</Empty>
        ) : (
          <ul className="divide-y divide-gray-200">
            {data.recent.map((r) => (
              <li key={r.id} className="py-3 first:pt-0 last:pb-0">
                <p className="break-words">{r.text}</p>
                <p className="text-[12px] text-[#666666]">{formatMoment(r.date)}</p>
              </li>
            ))}
          </ul>
        )}
      </Section>
    </>
  );
}
