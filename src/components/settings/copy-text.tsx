"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

/** A value with a copy button, e.g. the user ID. */
export function CopyText({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1500);
        } catch {
          /* clipboard not allowed; the value stays selectable */
        }
      }}
      title={`Copy ${label}`}
      className="inline-flex max-w-full items-center gap-1.5 rounded-[8px] font-mono text-[11.5px] hover:text-foreground"
    >
      <span className="truncate select-all">{value}</span>
      {copied ? <Check size={13} className="shrink-0 text-green" aria-label="Copied" /> : <Copy size={13} className="shrink-0 text-t6" aria-hidden="true" />}
    </button>
  );
}
