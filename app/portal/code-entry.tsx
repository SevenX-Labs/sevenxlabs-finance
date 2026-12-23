"use client";

import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { portalPath, slugify } from "@/lib/portal";
import { send } from "@/lib/portal-client";
import { PortalCard } from "./portal-card";
import { INPUT, PRIMARY } from "./styles";

/** /portal/<slug> until the client has entered their code. */
export function CodeEntry({ slug, name }: { slug: string; name: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await send(`/api/portal/${slug}/login`, "POST", { code });
    if (res.ok) {
      router.refresh(); // the page now finds the cookie
      return;
    }
    setError(res.error);
    setBusy(false);
    setCode("");
    input.current?.focus();
  };

  return (
    <PortalCard title="SevenX Portal" text={name}>
      <form onSubmit={submit} className="mt-6 space-y-3">
        <label htmlFor="access-code" className="block font-medium">
          Enter your access code
        </label>
        <div className={error ? "animate-shake" : undefined}>
          <input
            ref={input}
            id="access-code"
            required
            autoFocus
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            value={code}
            onChange={(e) =>
              setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))
            }
            aria-invalid={Boolean(error)}
            aria-describedby="code-error"
            placeholder="••••••"
            className={`${INPUT} min-h-14 text-center font-mono text-[24px] tracking-[0.35em] sm:text-[24px]`}
          />
        </div>
        <p id="code-error" role="alert" className="text-[13px] text-red-600 empty:hidden">
          {error}
        </p>
        <button
          type="submit"
          disabled={busy || code.length !== 6}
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
      </form>
      <p className="mt-6 text-[12px] text-[#666666]">Code provided by SevenX Labs</p>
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
