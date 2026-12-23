"use client";

import { useCallback, useRef, useState, type FormEvent } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Lock,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import type { WorkspaceCollection, WorkspaceSecret } from "@/types/workspace";
import { Card } from "@/components/ui/card";

interface VaultItem extends WorkspaceSecret {
  collectionName?: string;
  collectionColor?: string;
}

interface VaultSectionProps {
  items: VaultItem[];
  collections?: WorkspaceCollection[];
  fixedCollectionId?: string;
  fixedCollectionName?: string;
  onAddSecret: (payload: {
    collectionId: string;
    service: string;
    username: string;
    password: string;
    url: string;
    notes: string;
  }) => Promise<boolean>;
  onDeleteSecret: (collectionId: string, secretId: string) => Promise<void>;
  onShowToast: (message: string) => void;
}

function generateStrongPassword(length = 16): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const nums = "23456789";
  const symbols = "!@#$%^&*-_+=?";
  const all = upper + lower + nums + symbols;
  const random = new Uint32Array(length);
  crypto.getRandomValues(random);
  const chars = [
    upper[random[0] % upper.length],
    lower[random[1] % lower.length],
    nums[random[2] % nums.length],
    symbols[random[3] % symbols.length],
  ];
  for (let i = 4; i < length; i++) {
    chars.push(all[random[i] % all.length]);
  }
  return chars.join("");
}

function getPasswordStrength(password: string): {
  label: string;
  score: number;
  color: string;
} {
  if (!password) return { label: "", score: 0, color: "bg-zinc-200" };
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^A-Za-z0-9]/.test(password)) score += 1;

  if (score <= 2) return { label: "Weak", score: 25, color: "bg-rose-500" };
  if (score === 3) return { label: "Fair", score: 50, color: "bg-amber-500" };
  if (score === 4) return { label: "Good", score: 75, color: "bg-blue-500" };
  return { label: "Strong", score: 100, color: "bg-emerald-500" };
}

export function VaultSection({
  items,
  collections = [],
  fixedCollectionId,
  fixedCollectionName,
  onAddSecret,
  onDeleteSecret,
  onShowToast,
}: VaultSectionProps) {
  const [targetCol, setTargetCol] = useState(
    fixedCollectionId ?? collections[0]?.id ?? ""
  );
  const [service, setService] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [url, setUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [showInputPassword, setShowInputPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");

  const [revealedMap, setRevealedMap] = useState<Record<string, string>>({});
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const hideTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const activeColId =
    fixedCollectionId ?? (targetCol || collections[0]?.id || "");
  const strength = getPasswordStrength(password);

  const filteredItems = items.filter((item) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      item.service.toLowerCase().includes(q) ||
      item.username.toLowerCase().includes(q) ||
      item.notes.toLowerCase().includes(q) ||
      (item.collectionName ?? "").toLowerCase().includes(q)
    );
  });

  const scheduleAutoHide = useCallback((secretId: string) => {
    if (hideTimers.current[secretId]) {
      clearTimeout(hideTimers.current[secretId]);
    }
    hideTimers.current[secretId] = setTimeout(() => {
      setRevealedMap((prev) => {
        if (!prev[secretId]) return prev;
        const next = { ...prev };
        delete next[secretId];
        return next;
      });
    }, 10000);
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeColId || !service.trim() || !password) return;
    setSaving(true);
    try {
      const ok = await onAddSecret({
        collectionId: activeColId,
        service: service.trim(),
        username: username.trim(),
        password,
        url: url.trim(),
        notes: notes.trim(),
      });
      if (ok) {
        setService("");
        setUsername("");
        setPassword("");
        setUrl("");
        setNotes("");
        setShowInputPassword(false);
      }
    } finally {
      setSaving(false);
    }
  };

  const fetchDecrypted = async (secretId: string): Promise<string | null> => {
    if (revealedMap[secretId]) return revealedMap[secretId];
    setLoadingId(secretId);
    try {
      const res = await fetch(`/api/workspace/vault/${secretId}/reveal`, {
        method: "POST",
      });
      if (!res.ok) throw new Error("Could not decrypt password");
      const data = (await res.json()) as { password: string };
      return data.password;
    } catch {
      onShowToast("Failed to reveal password");
      return null;
    } finally {
      setLoadingId(null);
    }
  };

  const handleToggleReveal = async (secretId: string) => {
    if (revealedMap[secretId]) {
      if (hideTimers.current[secretId]) {
        clearTimeout(hideTimers.current[secretId]);
      }
      setRevealedMap((prev) => {
        const next = { ...prev };
        delete next[secretId];
        return next;
      });
      return;
    }
    const decrypted = await fetchDecrypted(secretId);
    if (decrypted !== null) {
      setRevealedMap((prev) => ({ ...prev, [secretId]: decrypted }));
      scheduleAutoHide(secretId);
    }
  };

  const handleCopyText = (key: string, text: string, label: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    onShowToast(`Copied ${label}`);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const handleCopyPassword = async (secretId: string) => {
    const decrypted = await fetchDecrypted(secretId);
    if (decrypted !== null) {
      handleCopyText(`pw-${secretId}`, decrypted, "password");
    }
  };

  return (
    <Card className="p-4 sm:p-6">
      {/* Security Info Banner */}
      <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-emerald-200/80 bg-emerald-50/60 px-4 py-3 text-[12.5px] text-emerald-900">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
        <p>
          <span className="font-semibold">Encrypted Vault (AES-256-GCM):</span>{" "}
          Passwords auto-hide after 10 seconds and are decrypted only on click.
          Ensure{" "}
          <code className="rounded bg-emerald-100 px-1 py-0.5 font-mono text-[11px]">
            VAULT_SECRET
          </code>{" "}
          is set in Vercel Env Vars.
        </p>
      </div>

      {/* Add Credential Form */}
      <form onSubmit={handleSubmit} className="space-y-3">
        <div
          className={`grid grid-cols-1 gap-2.5 ${
            fixedCollectionId
              ? "sm:grid-cols-2"
              : "sm:grid-cols-[170px_1fr_1fr]"
          }`}
        >
          {!fixedCollectionId && (
            <select
              value={activeColId}
              onChange={(e) => setTargetCol(e.target.value)}
              className="min-h-[44px] rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-[13.5px] font-medium text-zinc-900 focus:border-zinc-500 focus:bg-white focus:outline-none"
            >
              {collections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
          <input
            type="text"
            required
            value={service}
            onChange={(e) => setService(e.target.value)}
            placeholder="Service (e.g. AWS, Cashfree, Delhivery One)"
            className="min-h-[44px] rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-[13.5px] text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:bg-white focus:outline-none"
          />
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Username / Email / Phone"
            className="min-h-[44px] rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-[13.5px] text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_1fr_auto]">
          <div>
            <div className="relative">
              <input
                type={showInputPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password / API key / Secret"
                className="min-h-[44px] w-full rounded-xl border border-zinc-200 bg-zinc-50 py-2.5 pr-20 pl-3.5 font-mono text-[13.5px] text-zinc-900 placeholder:font-sans placeholder:text-zinc-400 focus:border-zinc-500 focus:bg-white focus:outline-none"
              />
              <div className="absolute top-1/2 right-1.5 flex -translate-y-1/2 items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => {
                    const generated = generateStrongPassword(16);
                    setPassword(generated);
                    setShowInputPassword(true);
                    onShowToast("Generated strong password");
                  }}
                  className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-900"
                  title="Generate strong password"
                  aria-label="Generate strong password"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowInputPassword((prev) => !prev)}
                  className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-200/70 hover:text-zinc-900"
                  aria-label="Toggle password visibility"
                >
                  {showInputPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
            {password ? (
              <div className="mt-1.5 flex items-center gap-2">
                <div className="h-1 flex-1 overflow-hidden rounded-full bg-zinc-200">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${strength.color}`}
                    style={{ width: `${strength.score}%` }}
                  />
                </div>
                <span className="font-mono text-[10.5px] font-semibold text-zinc-500">
                  {strength.label}
                </span>
              </div>
            ) : null}
          </div>

          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Login URL (optional, e.g. https://...)"
            className="min-h-[44px] rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-[13.5px] text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:bg-white focus:outline-none"
          />

          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-zinc-950 px-5 py-2.5 text-[13.5px] font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            {saving ? "Encrypting..." : "Save"}
          </button>
        </div>

        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Notes (optional — e.g. 2FA phone number, role, owner)"
          className="min-h-[44px] w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-[13px] text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-500 focus:bg-white focus:outline-none"
        />
      </form>

      {/* Search Vault */}
      {items.length > 0 && (
        <div className="mt-5 flex items-center justify-between gap-3 border-t border-zinc-100 pt-4">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search service or login..."
              className="w-full rounded-full border border-zinc-200 bg-zinc-50 py-2 pr-4 pl-10 text-[13px] text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:bg-white focus:outline-none"
            />
          </div>
          <span className="font-mono text-[11.5px] text-zinc-500">
            {filteredItems.length} saved
          </span>
        </div>
      )}

      {/* Vault List */}
      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        {filteredItems.map((item) => {
          const revealed = revealedMap[item.id];
          const isLoading = loadingId === item.id;
          return (
            <div
              key={item.id}
              className="flex flex-col justify-between rounded-xl border border-zinc-200/80 bg-zinc-50/70 p-4 transition-all hover:border-zinc-300 hover:bg-white hover:shadow-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Lock className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                    <span className="truncate text-[14.5px] font-bold text-zinc-950">
                      {item.service}
                    </span>
                    {!fixedCollectionId && item.collectionName && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-2 py-0.5 font-mono text-[10.5px] font-medium text-zinc-600">
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{
                            backgroundColor: item.collectionColor ?? "#09090B",
                          }}
                        />
                        {item.collectionName}
                      </span>
                    )}
                  </div>
                  {item.url ? (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-1 inline-flex items-center gap-1 truncate font-mono text-[11.5px] text-blue-600 hover:underline"
                    >
                      <ExternalLink className="h-3 w-3 shrink-0" />
                      <span className="truncate">{item.url}</span>
                    </a>
                  ) : null}
                </div>

                <button
                  type="button"
                  onClick={() => onDeleteSecret(item.collectionId, item.id)}
                  className="shrink-0 rounded-lg p-2 text-zinc-400 hover:bg-rose-50 hover:text-rose-600"
                  aria-label="Delete vault entry"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="mt-3.5 space-y-2 border-t border-zinc-200/70 pt-3">
                {item.username ? (
                  <div className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 ring-1 ring-zinc-200/70">
                    <div className="min-w-0">
                      <div className="font-mono text-[10px] font-semibold text-zinc-400 uppercase">
                        Login
                      </div>
                      <div className="truncate font-mono text-[12.5px] text-zinc-800">
                        {item.username}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText(
                          `user-${item.id}`,
                          item.username,
                          "username"
                        )
                      }
                      className="shrink-0 rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950"
                      title="Copy username"
                    >
                      {copiedKey === `user-${item.id}` ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                ) : null}

                <div className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 ring-1 ring-zinc-200/70">
                  <div className="min-w-0">
                    <div className="font-mono text-[10px] font-semibold text-zinc-400 uppercase">
                      Password {revealed ? "· auto-hides" : ""}
                    </div>
                    <div className="truncate font-mono text-[12.5px] text-zinc-900">
                      {isLoading
                        ? "Decrypting..."
                        : revealed ?? "••••••••••••"}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => handleToggleReveal(item.id)}
                      className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950"
                      title={revealed ? "Hide password" : "Reveal password"}
                    >
                      {revealed ? (
                        <EyeOff className="h-3.5 w-3.5" />
                      ) : (
                        <Eye className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyPassword(item.id)}
                      className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-950"
                      title="Copy password"
                    >
                      {copiedKey === `pw-${item.id}` ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                {item.notes ? (
                  <p className="pt-0.5 text-[12px] text-zinc-500">
                    {item.notes}
                  </p>
                ) : null}
              </div>
            </div>
          );
        })}

        {filteredItems.length === 0 && (
          <p className="col-span-full py-8 text-center text-[13.5px] text-zinc-500">
            {search
              ? "No vault entries match your search."
              : `No vault credentials saved yet${fixedCollectionName ? ` for ${fixedCollectionName}` : ""}.`}
          </p>
        )}
      </div>
    </Card>
  );
}
