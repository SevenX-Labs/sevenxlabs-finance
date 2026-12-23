export default function Loading() {
  return (
    <div className="min-h-screen bg-[#f7f8fa] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[1360px] space-y-5">
        <div className="h-14 w-full animate-pulse rounded-full bg-white shadow-xs" />
        <div className="h-10 w-64 animate-pulse rounded-xl bg-zinc-200/70" />
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-5">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl border border-zinc-200/70 bg-white"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.58fr_1fr]">
          <div className="h-80 animate-pulse rounded-2xl border border-zinc-200/70 bg-white" />
          <div className="h-80 animate-pulse rounded-2xl border border-zinc-200/70 bg-white" />
        </div>
      </div>
    </div>
  );
}
