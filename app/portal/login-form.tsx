"use client";

import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  cleanPassword,
  LIMITS,
  PASSWORD_HINT,
  PASSWORD_MAX,
  passwordError,
  portalPath,
  slugify,
} from "@/lib/portal";
import { send } from "@/lib/portal-client";
import { PortalCard } from "./portal-card";
import { INPUT, PRIMARY } from "./styles";

// ─── Logins for one tab ──────────────────────────────────────────────────────

const tabKey = (slug: string) => `sx-portal:${slug}`;

/** Whether this tab logged in. Survives a reload, but not a new tab. */
export function isTabOpen(slug: string): boolean {
  try {
    return sessionStorage.getItem(tabKey(slug)) !== null;
  } catch {
    return true; // storage is blocked: rely on the server's time limit
  }
}

/** A full load, so the page starts afresh with the new session. */
function enter(slug: string, remember: boolean) {
  try {
    if (!remember) sessionStorage.setItem(tabKey(slug), "1");
  } catch {
    // see isTabOpen
  }
  const url = new URL(window.location.href);
  url.searchParams.delete("key");
  window.location.replace(url);
}

// ─── Forms ───────────────────────────────────────────────────────────────────

/** First visit, with the full link: the client chooses their login. */
export function SetupForm({
  slug,
  name,
  clientName,
  email,
  setupKey,
}: {
  slug: string;
  name: string;
  clientName: string;
  /** What the admin already knows, if anything */
  email: string;
  setupKey: string;
}) {
  return (
    <PortalCard title="Set up your portal access" text={`Choose how you log in to the ${name} portal.`}>
      <Credentials
        name={clientName}
        email={email}
        askEmail
        isNew
        action="Create Access & Enter Portal"
        submit={(values) =>
          send(`/api/portal/${slug}/setup`, "POST", { ...values, key: setupKey })
        }
        onDone={(remember) => enter(slug, remember)}
      />
      <p className="mt-6 text-[12px] text-[#666666]">
        Next time you only need your password on this device.
      </p>
    </PortalCard>
  );
}

export function LoginForm({
  slug,
  name,
  askEmail,
}: {
  slug: string;
  name: string;
  /** On a device that has not logged in before */
  askEmail: boolean;
}) {
  return (
    <PortalCard title="SevenX Portal" text={name}>
      <Credentials
        askEmail={askEmail}
        action="Open Portal"
        submit={(values) => send(`/api/portal/${slug}/login`, "POST", values)}
        onDone={(remember) => enter(slug, remember)}
      />
      <p className="mt-6 text-[12px] text-[#666666]">
        Forgot your password? Ask SevenX Labs for a new link.
      </p>
    </PortalCard>
  );
}

function Credentials({
  name: knownName = "",
  email: knownEmail = "",
  askEmail,
  isNew = false,
  action,
  submit,
  onDone,
}: {
  name?: string;
  email?: string;
  askEmail: boolean;
  isNew?: boolean;
  action: string;
  submit: (values: {
    name: string;
    email: string;
    password: string;
    remember: boolean;
  }) => Promise<{ ok: true } | { ok: false; error: string }>;
  onDone: (remember: boolean) => void;
}) {
  const passwordInput = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(knownName);
  const [email, setEmail] = useState(knownEmail);
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [visible, setVisible] = useState(false);
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const problem = isNew ? passwordError(cleanPassword(password)) : null;
    if (problem) return setError(problem);
    if (isNew && cleanPassword(password) !== cleanPassword(repeat)) {
      return setError("The two passwords are not the same.");
    }
    setBusy(true);
    setError(null);
    const res = await submit({ name, email, password, remember });
    if (res.ok) return onDone(remember); // stays busy while the page loads
    setError(res.error);
    setBusy(false);
    if (!isNew) setPassword("");
    passwordInput.current?.focus();
  };

  return (
    <form onSubmit={onSubmit} className="mt-6 space-y-4 text-left">
      {isNew && (
        <Field id="name" label="Your name or company (optional)">
          <input
            id="name"
            name="name"
            autoComplete="organization"
            maxLength={LIMITS.name}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={INPUT}
          />
        </Field>
      )}
      {askEmail && (
        <Field id="email" label={isNew ? "Your email" : "Email"}>
          <input
            id="email"
            type="email"
            name="email"
            required
            autoFocus={!knownEmail}
            autoComplete="username"
            maxLength={200}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={INPUT}
          />
        </Field>
      )}
      <Field id="password" label={isNew ? "Create a password" : "Password"}>
        <div className={`relative ${error ? "animate-shake" : ""}`}>
          <input
            ref={passwordInput}
            id="password"
            name="password"
            type={visible ? "text" : "password"}
            required
            autoFocus={!askEmail || Boolean(knownEmail)}
            autoComplete={isNew ? "new-password" : "current-password"}
            autoCapitalize="none"
            spellCheck={false}
            maxLength={PASSWORD_MAX}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={Boolean(error)}
            aria-describedby={isNew ? "login-error password-hint" : "login-error"}
            className={`${INPUT} pr-12`}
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
        {isNew && (
          <p id="password-hint" className="mt-1.5 text-[12px] text-[#666666]">
            {PASSWORD_HINT}
          </p>
        )}
      </Field>
      {isNew && (
        <Field id="repeat" label="Confirm password">
          <input
            id="repeat"
            type={visible ? "text" : "password"}
            required
            autoComplete="new-password"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={PASSWORD_MAX}
            value={repeat}
            onChange={(e) => setRepeat(e.target.value)}
            className={INPUT}
          />
        </Field>
      )}
      <label className="flex min-h-11 cursor-pointer items-center gap-2.5">
        <input
          type="checkbox"
          checked={remember}
          onChange={(e) => setRemember(e.target.checked)}
          className="h-[18px] w-[18px] accent-[#2563EB]"
        />
        Remember me for 30 days
      </label>
      <p id="login-error" role="alert" className="text-[13px] text-red-600 empty:hidden">
        {error}
      </p>
      <button type="submit" disabled={busy || !password.trim()} className={`${PRIMARY} w-full`}>
        {busy ? (
          "One moment…"
        ) : (
          <>
            {action} <ArrowRight aria-hidden className="h-4 w-4" />
          </>
        )}
      </button>
    </form>
  );
}

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-medium">
        {label}
      </label>
      {children}
    </div>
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
