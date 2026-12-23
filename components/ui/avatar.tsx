export function Avatar({
  name,
  email,
  className = "h-9 w-9 text-[13px]",
}: {
  name: string;
  email: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center rounded-full bg-accent-600 font-semibold text-accent-contrast uppercase ${className}`}
    >
      {(name || email || "?").charAt(0)}
    </span>
  );
}
