import type { ReactNode } from "react";

export function Panel({
  title,
  children,
  danger,
}: {
  title?: string;
  children: ReactNode;
  danger?: boolean;
}) {
  return (
    <section>
      {title && (
        <h3
          className={`mb-2 text-[12.5px] font-semibold ${
            danger ? "text-rose-600" : "text-zinc-500"
          }`}
        >
          {title}
        </h3>
      )}
      <div
        className={`space-y-3 rounded-2xl border p-4 ${
          danger ? "border-rose-200 bg-rose-50" : "border-zinc-200 bg-white"
        }`}
      >
        {children}
      </div>
    </section>
  );
}

export function SelectRow<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <label className="flex min-h-11 items-center justify-between gap-4 text-[13.5px] font-medium text-zinc-900">
      {label}
      <select
        value={value}
        onChange={(e) => {
          const picked = options.find((o) => String(o.value) === e.target.value);
          if (picked) onChange(picked.value);
        }}
        className="min-h-10 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-[13px] font-medium text-zinc-900 focus:border-zinc-500 focus:outline-none"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export const smallButton =
  "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-[13px] font-medium text-zinc-700 hover:bg-zinc-50 hover:text-zinc-950 disabled:opacity-50";
export const dangerButton =
  "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 text-[13px] font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-50";
