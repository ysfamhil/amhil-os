"use client";

import { useSyncExternalStore, type CSSProperties } from "react";
import { PartyPopper } from "lucide-react";
import { milestonesReached } from "@/lib/finance-insights";
import { financeMotion as styles } from "./finance-visuals";

const KEY = "amhil-fund-milestones";
const EVENT = "amhil-fund-milestones";
const COLORS = ["var(--accent-solid)", "var(--domain-savings)", "var(--domain-goals)", "var(--domain-crm)", "var(--domain-tasks)"];

function read(): string {
  try {
    return localStorage.getItem(KEY) ?? "{}";
  } catch {
    return "{}";
  }
}
function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

/** Confetti bits flying out once (positions are fixed, so server and browser render the same). */
export function Confetti({ count = 26 }: { count?: number }) {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-visible">
      {Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2 + (i % 3) * 0.3;
        const dist = 70 + ((i * 37) % 60);
        return (
          <span
            key={i}
            className={styles.burst}
            style={{ "--i": i, "--x": `${Math.cos(angle) * dist}px`, "--y": `${Math.sin(angle) * dist}px`, "--r": `${(i * 47) % 360}deg`, backgroundColor: COLORS[i % COLORS.length] } as CSSProperties}
          />
        );
      })}
    </span>
  );
}

/**
 * The first time a fund is seen past 25/50/75/100% of its target, a short celebration plays and a note says so.
 * What was already celebrated is remembered in this browser.
 */
export function useMilestone(fundId: string, balance: number, target: number): { milestone: number | null; dismiss: () => void } {
  // "server" while rendering on the server and hydrating, so both render the same; the browser value follows.
  const raw = useSyncExternalStore(subscribe, read, () => "server");
  let seen: Record<string, number> = {};
  try {
    seen = raw === "server" ? {} : (JSON.parse(raw) as Record<string, number>);
  } catch {
    seen = {};
  }
  const top = milestonesReached(balance, target).at(-1) ?? 0;
  const milestone = raw !== "server" && top > (seen[fundId] ?? 0) ? top : null;
  return {
    milestone,
    dismiss: () => {
      try {
        localStorage.setItem(KEY, JSON.stringify({ ...seen, [fundId]: top }));
      } catch {
        /* private mode: it celebrates again next time, which is harmless */
      }
      window.dispatchEvent(new Event(EVENT));
    },
  };
}

export function MilestoneNote({ name, milestone, onDismiss }: { name: string; milestone: number; onDismiss: () => void }) {
  return (
    <div role="status" className="relative flex items-center gap-2 rounded-[12px] bg-[color-mix(in_srgb,var(--domain-savings)_16%,transparent)] px-3 py-2 text-[12.5px] font-medium">
      <Confetti />
      <PartyPopper size={15} aria-hidden="true" className="shrink-0 text-[var(--domain-savings)]" />
      <span className="min-w-0 flex-1">{milestone === 100 ? `${name} is fully funded. Goal reached!` : `${name} just passed ${milestone}%. Keep going!`}</span>
      <button type="button" onClick={onDismiss} className="shrink-0 rounded-full bg-surface px-2 py-0.5 text-[11.5px] font-semibold hover:bg-surface2">
        Nice!
      </button>
    </div>
  );
}
