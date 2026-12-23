"use client";

import { useState } from "react";
import { Copy, Download } from "lucide-react";

export function BackupCodes({
  codes,
  onDone,
}: {
  codes: string[];
  onDone: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(codes.join("\n"));
      setCopied(true);
    } catch {}
  };
  const download = () => {
    const url = URL.createObjectURL(
      new Blob([`SevenX Finance backup codes\n\n${codes.join("\n")}\n`], {
        type: "text/plain",
      })
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "sevenx-backup-codes.txt";
    a.click();
    URL.revokeObjectURL(url);
  };

  const small =
    "inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white text-[13px] font-medium text-zinc-700 hover:bg-zinc-50";
  return (
    <div>
      <h3 className="text-[16px] font-bold text-zinc-950">Authenticator enabled</h3>
      <p className="mt-1.5 text-[13px] text-zinc-500">
        Save these backup codes somewhere safe. Each works once if you lose your
        authenticator. They won&apos;t be shown again.
      </p>
      <ul className="my-4 grid grid-cols-2 gap-2 rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-center font-mono text-[14px] text-zinc-900">
        {codes.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>
      <div className="flex gap-2">
        <button type="button" onClick={copy} className={small}>
          <Copy className="h-3.5 w-3.5" /> {copied ? "Copied" : "Copy all"}
        </button>
        <button type="button" onClick={download} className={small}>
          <Download className="h-3.5 w-3.5" /> Download .txt
        </button>
      </div>
      <button
        type="button"
        onClick={onDone}
        className="mt-3 min-h-11 w-full rounded-xl bg-accent-600 text-[13.5px] font-semibold text-accent-contrast hover:bg-accent-700"
      >
        I&apos;ve saved these
      </button>
    </div>
  );
}
