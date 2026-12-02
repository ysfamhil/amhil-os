"use client";

import { useEffect, useSyncExternalStore } from "react";
import clsx from "clsx";
import { Check, Monitor, Moon, Sun } from "lucide-react";

/*
 * Light, Dark or System, on the app's existing theme setting: localStorage "amhil-theme" holds "light" or
 * "dark"; no value means "follow the system", which is exactly what the pre-paint theme script already does.
 */

type Choice = "light" | "dark" | "system";
const KEY = "amhil-theme";
const EVENT = "amhil-theme-change";

function readChoice(): Choice {
  try {
    const stored = localStorage.getItem(KEY);
    return stored === "light" || stored === "dark" ? stored : "system";
  } catch {
    return "system";
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

const systemDark = () => window.matchMedia("(prefers-color-scheme: dark)").matches;

function apply(choice: Choice) {
  try {
    if (choice === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, choice);
  } catch {
    /* private mode: the choice still applies to this page */
  }
  document.documentElement.classList.toggle("dark", choice === "dark" || (choice === "system" && systemDark()));
  window.dispatchEvent(new Event(EVENT));
}

const OPTIONS: { key: Choice; label: string; note: string; icon: typeof Sun }[] = [
  { key: "light", label: "Light", note: "Warm paper, dark text", icon: Sun },
  { key: "dark", label: "Dark", note: "Ink surfaces, light text", icon: Moon },
  { key: "system", label: "System", note: "Follows this device", icon: Monitor },
];

/** A small drawing of the app in a theme: the rail, a header bar and two cards. */
function Swatch({ dark }: { dark: boolean }) {
  return (
    <span aria-hidden="true" className={clsx("flex h-full w-full gap-1 p-1.5", dark ? "bg-[#101113]" : "bg-[#fbfbf8]")}>
      <span className={clsx("w-2.5 rounded-[4px]", dark ? "bg-[#0c0d0e]" : "bg-[#f0f0ea]")} />
      <span className="flex flex-1 flex-col gap-1">
        <span className={clsx("h-2 rounded-[3px]", dark ? "bg-[#16171a]" : "bg-white")} />
        <span className="flex flex-1 gap-1">
          <span className={clsx("flex-1 rounded-[4px]", dark ? "bg-[#16171a]" : "bg-white ring-1 ring-[#e8e8e1]")}>
            <span className="m-1 block h-1 w-1/2 rounded-full bg-[#e1fc66]" />
          </span>
          <span className={clsx("flex-1 rounded-[4px]", dark ? "bg-[#16171a]" : "bg-white ring-1 ring-[#e8e8e1]")} />
        </span>
      </span>
    </span>
  );
}

export function AppearancePicker() {
  const choice = useSyncExternalStore(subscribe, readChoice, () => null);

  // While following the system, follow it live when the device switches.
  useEffect(() => {
    if (choice !== "system") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const follow = () => document.documentElement.classList.toggle("dark", media.matches);
    media.addEventListener("change", follow);
    return () => media.removeEventListener("change", follow);
  }, [choice]);

  return (
    <div role="radiogroup" aria-label="Theme" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {OPTIONS.map(({ key, label, note, icon: Icon }) => {
        const selected = choice === key;
        return (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => apply(key)}
            className={clsx(
              "group flex flex-col overflow-hidden rounded-[16px] border text-left transition-[border-color,box-shadow,transform] hover:-translate-y-0.5",
              selected ? "border-[var(--accent-ink)] ring-4 ring-[var(--a16)]" : "border-line hover:border-line4"
            )}
          >
            <span className="relative block h-24 border-b border-line">
              {key === "system" ? (
                <span className="flex h-full">
                  <span className="w-1/2 overflow-hidden"><Swatch dark={false} /></span>
                  <span className="w-1/2 overflow-hidden"><Swatch dark /></span>
                </span>
              ) : (
                <Swatch dark={key === "dark"} />
              )}
              {selected && (
                <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-accent text-on-accent shadow-card">
                  <Check size={14} strokeWidth={3} aria-hidden="true" />
                </span>
              )}
            </span>
            <span className="flex items-center gap-2.5 px-3.5 py-3">
              <Icon size={16} className="shrink-0 text-t4" aria-hidden="true" />
              <span className="min-w-0">
                <span className="block text-[13.5px] font-semibold">{label}</span>
                <span className="block text-[12px] text-t5">{note}</span>
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
