import { Check } from "lucide-react";
import { formatDay, type PortalData } from "@/lib/portal";
import { Empty, Section } from "./section";

const LABEL: Record<string, string> = {
  done: "Done",
  in_progress: "In progress",
  upcoming: "Upcoming",
};

export function MilestonesTimeline({
  items,
}: {
  items: NonNullable<PortalData["milestones"]>;
}) {
  return (
    <Section title="Milestones">
      {items.length === 0 ? (
        <Empty>No milestones yet.</Empty>
      ) : (
        <ol>
          {items.map((m, i) => (
            <li key={m.id} className="relative flex gap-4 pb-6 last:pb-0">
              {i < items.length - 1 && (
                <span
                  aria-hidden
                  className={`absolute top-6 bottom-0 left-[11px] w-0.5 ${
                    m.status === "done" ? "bg-green-600" : "bg-gray-200"
                  }`}
                />
              )}
              <span aria-hidden className="flex h-6 w-6 shrink-0 items-center justify-center">
                {m.status === "done" ? (
                  <Check className="h-6 w-6 rounded-full bg-[#16A34A] p-1 text-white" strokeWidth={3} />
                ) : m.status === "in_progress" ? (
                  <span className="relative h-3.5 w-3.5 rounded-full bg-[#2563EB]">
                    <span className="absolute inset-0 rounded-full bg-blue-600/60 motion-safe:animate-ping" />
                  </span>
                ) : (
                  <span className="h-3 w-3 rounded-full bg-gray-300" />
                )}
              </span>
              <div className="min-w-0">
                <p className={`font-medium break-words ${m.status === "upcoming" ? "text-[#666666]" : ""}`}>
                  {m.title}
                </p>
                <p className="text-[12px] text-[#666666]">
                  {LABEL[m.status]}
                  {m.dueDate && ` · ${formatDay(m.dueDate)}`}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </Section>
  );
}
