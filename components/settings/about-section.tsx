import { Panel, smallButton } from "@/components/settings/ui";

const REPO = "https://github.com/SevenX-Labs/sevenxlabs-finance";
const ROWS = [
  ["Version", `v${process.env.NEXT_PUBLIC_APP_VERSION}`],
  ["Built by", "SevenX Labs"],
  ["Stack", "Next.js + Supabase"],
  ["Last updated", process.env.NEXT_PUBLIC_BUILD_DATE],
];

export function AboutSection() {
  return (
    <Panel>
      <dl className="space-y-2.5 text-[13.5px]">
        {ROWS.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4">
            <dt className="text-zinc-500">{label}</dt>
            <dd className="font-medium text-zinc-900">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex gap-2 pt-1">
        <a href={`${REPO}/commits/main`} target="_blank" rel="noreferrer" className={smallButton}>
          View changelog
        </a>
        <a href={`${REPO}/issues/new`} target="_blank" rel="noreferrer" className={smallButton}>
          Report a bug
        </a>
      </div>
    </Panel>
  );
}
