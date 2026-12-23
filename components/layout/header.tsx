export function Header({ agencyName }: { agencyName: string }) {
  return (
    <header className="pb-2">
      <h1 className="text-[28px] font-bold tracking-[-0.03em] text-zinc-950 sm:text-[30px]">
        Financial Overview
      </h1>
      <p className="mt-1 text-[14px] text-zinc-500">
        {agencyName && `${agencyName} · `}Track income, expenses, net profit, and cash flow
      </p>
    </header>
  );
}
