"use client";

import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { PASSWORD_MAX, portalPath, slugify } from "@/lib/portal";
import { send } from "@/lib/portal-client";
import { PortalCard } from "./portal-card";
import { INPUT, PRIMARY } from "./styles";

/** /portal/<slug> until the client has logged in, by password if there is one. */
export function CodeEntry({
  slug,
  name,
  hasPassword,
  hasCode,
}: {
  slug: string;
  name: string;
  hasPassword: boolean;
  hasCode: boolean;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [byPassword, setByPassword] = useState(hasPassword);
  const [visible, setVisible] = useState(false);
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await send(
      `/api/portal/${slug}/login`,
      "POST",
      byPassword ? { password: value } : { code: value }
    );
    if (res.ok) {
      router.refresh(); // the page now finds the cookie
      return;
    }
    setError(res.error);
    setBusy(false);
    setValue("");
    input.current?.focus();
  };

  return (
    <PortalCard title="SevenX Portal" text={name}>
      <form onSubmit={submit} className="mt-6 space-y-3">
        {/* Tells password managers which portal the password is for */}
        <input type="text" name="username" autoComplete="username" value={slug} readOnly hidden />
        <label htmlFor="access" className="block font-medium">
          {byPassword ? "Enter your password" : "Enter your access code"}
        </label>
        <div className={error ? "animate-shake" : undefined}>
          {byPassword ? (
            <div className="relative">
              <input
                key="password"
                ref={input}
                id="access"
                name="password"
                type={visible ? "text" : "password"}
                required
                autoFocus
                autoComplete="current-password"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={PASSWORD_MAX}
                value={value}
                onChange={(e) => setValue(e.target.value)}
                aria-invalid={Boolean(error)}
                aria-describedby="code-error"
                className={`${INPUT} min-h-14 pr-12`}
              />
              <button
                type="button"
                onClick={() => setVisible(!visible)}
                aria-label={visible ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-[#666666]"
              >
                {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          ) : (
            <input
              key="code"
              ref={input}
              id="access"
              required
              autoFocus
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              value={value}
              onChange={(e) =>
                setValue(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))
              }
              aria-invalid={Boolean(error)}
              aria-describedby="code-error"
              placeholder="••••••"
              className={`${INPUT} min-h-14 text-center font-mono text-[24px] tracking-[0.35em] sm:text-[24px]`}
            />
          )}
        </div>
        <p id="code-error" role="alert" className="text-[13px] text-red-600 empty:hidden">
          {error}
        </p>
        <button
          type="submit"
          disabled={busy || (byPassword ? !value.trim() : value.length !== 6)}
          className={`${PRIMARY} w-full`}
        >
          {busy ? (
            "Checking…"
          ) : (
            <>
              Access Portal <ArrowRight aria-hidden className="h-4 w-4" />
            </>
          )}
        </button>
        {hasPassword && hasCode && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setByPassword(!byPassword);
              setValue("");
              setError(null);
            }}
            className="min-h-11 w-full text-[13px] font-medium text-[#2563EB] hover:underline"
          >
            {byPassword ? "Use an access code instead" : "Use a password instead"}
          </button>
        )}
      </form>
      <p className="mt-6 text-[12px] text-[#666666]">
        You stay logged in on this device. {byPassword ? "Password" : "Code"} provided by SevenX
        Labs.
      </p>
    </PortalCard>
  );
}

/** /portal without a client's name in the address. */
export function PortalFinder() {
  const router = useRouter();
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const typed = String(new FormData(e.currentTarget).get("name"));
    // They may paste the whole address
    const slug = slugify(typed.split(/[?#]/)[0].replace(/\/+$/, "").split("/").pop() ?? "");
    if (slug) router.push(portalPath(slug));
  };
  return (
    <PortalCard
      title="SevenX Portal"
      text="Open the portal address we sent you, or type your portal name."
    >
      <form onSubmit={submit} className="mt-6 space-y-3">
        <input
          name="name"
          required
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          aria-label="Portal name"
          placeholder="your-company"
          className={`${INPUT} text-center`}
        />
        <button type="submit" className={`${PRIMARY} w-full`}>
          Continue
        </button>
      </form>
      <p className="mt-6 text-[12px] text-[#666666]">
        Can&apos;t find it? Ask your contact at SevenX Labs.
      </p>
    </PortalCard>
  );
}
