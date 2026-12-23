export function Toggle({
  label,
  description,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange?: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label
      className={`flex min-h-11 items-center justify-between gap-4 ${
        disabled ? "opacity-50" : "cursor-pointer"
      }`}
    >
      <span>
        <span className="block text-[13.5px] font-medium text-zinc-900">{label}</span>
        {description && (
          <span className="block text-[12px] text-zinc-500">{description}</span>
        )}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange?.(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden
        className="relative h-6 w-11 shrink-0 rounded-full bg-zinc-300 transition-colors peer-checked:bg-accent-600 peer-focus-visible:ring-2 peer-focus-visible:ring-accent-600 peer-focus-visible:ring-offset-2 after:absolute after:top-0.5 after:left-0.5 after:h-5 after:w-5 after:rounded-full after:bg-[#fff] after:shadow-sm after:transition-transform peer-checked:after:translate-x-5"
      />
    </label>
  );
}
