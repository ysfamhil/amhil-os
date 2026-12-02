"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { RefreshCw } from "lucide-react";
import { outlineButton } from "@/components/dashboard/panel";

/** Runs the page's server checks again. */
export function RefreshButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button type="button" onClick={() => start(() => router.refresh())} disabled={pending} className={clsx(outlineButton, "min-h-9 disabled:opacity-60")}>
      <RefreshCw size={14} className={clsx(pending && "animate-spin")} /> {pending ? "Checking…" : "Check again"}
    </button>
  );
}
