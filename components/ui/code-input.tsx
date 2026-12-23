"use client";

const LENGTH = 6;

/**
 * Six digit boxes drawn over a single real input. One input keeps fast typing,
 * paste, backspace and one-time-code autofill working natively; six separate
 * inputs lose digits while focus moves between them.
 */
export function CodeInput({
  value,
  onChange,
  onComplete,
  disabled,
  invalid,
  autoFocus,
  masked,
}: {
  value: string;
  onChange: (code: string) => void;
  onComplete: (code: string) => void;
  disabled?: boolean;
  invalid?: boolean;
  autoFocus?: boolean;
  /** For a fixed PIN: hide the digits and don't offer one-time codes. */
  masked?: boolean;
}) {
  return (
    <div className={`relative mx-auto w-fit ${invalid ? "animate-shake" : ""}`}>
      <input
        type="text"
        inputMode="numeric"
        autoComplete={masked ? "off" : "one-time-code"}
        aria-label={masked ? "6-digit PIN" : "6-digit code"}
        aria-invalid={invalid}
        autoFocus={autoFocus}
        disabled={disabled}
        value={value}
        onChange={(e) => {
          const code = e.target.value.replace(/\D/g, "").slice(0, LENGTH);
          onChange(code);
          if (code.length === LENGTH && code !== value) onComplete(code);
        }}
        className="peer absolute inset-0 z-10 h-full w-full cursor-text opacity-0"
      />
      <div aria-hidden className="flex gap-2 peer-disabled:opacity-60">
        {Array.from({ length: LENGTH }, (_, i) => (
          <span
            key={i}
            data-next={i === Math.min(value.length, LENGTH - 1)}
            className={`flex h-13 w-11 items-center justify-center rounded-xl border bg-zinc-50 font-mono text-[20px] font-semibold text-zinc-950 sm:w-12 ${
              invalid
                ? "border-rose-500"
                : "border-zinc-200 [input:focus~div>&[data-next=true]]:border-accent-600 [input:focus~div>&[data-next=true]]:ring-1 [input:focus~div>&[data-next=true]]:ring-accent-600"
            }`}
          >
            {value[i] ? (masked ? "•" : value[i]) : ""}
          </span>
        ))}
      </div>
    </div>
  );
}
