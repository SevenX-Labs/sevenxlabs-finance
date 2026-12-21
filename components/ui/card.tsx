import type { CSSProperties, ReactNode } from "react";

interface CardProps {
  children: ReactNode;
  className?: string;
  hover?: boolean;
  onClick?: () => void;
  style?: CSSProperties;
}

export function Card({
  children,
  className = "",
  hover,
  onClick,
  style,
}: CardProps) {
  const interactive = hover || onClick;
  const baseClass = `rounded-2xl border border-zinc-200/80 bg-white text-left shadow-[0_1px_2px_rgba(9,9,11,0.03),0_4px_16px_rgba(9,9,11,0.02)] transition-all duration-200 ${
    interactive
      ? "hover:border-zinc-300 hover:shadow-[0_6px_24px_rgba(9,9,11,0.06)]"
      : ""
  } ${onClick ? "cursor-pointer active:scale-[0.99]" : ""} ${className}`;

  if (onClick) {
    return (
      <button type="button" onClick={onClick} style={style} className={baseClass}>
        {children}
      </button>
    );
  }

  return (
    <div style={style} className={baseClass}>
      {children}
    </div>
  );
}

interface CardHeaderProps {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}

export function CardHeader({ title, subtitle, action }: CardHeaderProps) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-zinc-900">
          {title}
        </h2>
        {subtitle ? (
          <p className="mt-0.5 text-[13px] text-zinc-500">{subtitle}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
