import type { ReactNode } from "react";

export function Section({
  title,
  action,
  children,
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.08)] sm:p-6">
      {title && (
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-[16px] font-semibold">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-3 text-center text-[#666666]">{children}</p>;
}

export function ErrorText({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-[13px] text-red-600 empty:hidden">
      {children}
    </p>
  );
}
