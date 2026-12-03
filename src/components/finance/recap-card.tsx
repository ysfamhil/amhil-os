"use client";

import { useSyncExternalStore } from "react";
import { Lightbulb, PartyPopper, X } from "lucide-react";
import type { Recap } from "@/lib/finance-insights";
import { money, monthLong, percent } from "./finance-format";
import { order, financeMotion as styles } from "./finance-visuals";

const KEY = "amhil-finance-recap-seen";
const EVENT = "amhil-finance-recap";

function read(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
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

/** Last month in one card, shown in the first week of a month until it is closed (remembered in this browser). */
export function RecapCard({ recap }: { recap: Recap }) {
  const seen = useSyncExternalStore(subscribe, read, () => recap.month);
  if (seen === recap.month) return null;

  function close() {
    try {
      localStorage.setItem(KEY, recap.month);
    } catch {
      /* private mode: it simply shows again next time */
    }
    window.dispatchEvent(new Event(EVENT));
  }

  const stats = [
    { label: "Earned", value: `+${money(recap.earned)}`, tone: "text-green" },
    { label: "Spent", value: `−${money(recap.spent)}`, tone: "text-red" },
    { label: recap.saved >= 0 ? "Kept" : "Overspent", value: money(Math.abs(recap.saved)), tone: recap.saved >= 0 ? "text-foreground" : "text-red" },
  ];

  return (
    <section
      aria-label={`${monthLong(recap.month)} recap`}
      className={`${styles.rise} relative overflow-hidden rounded-[18px] border border-line bg-surface p-4 shadow-card sm:p-5`}
      style={{ ...order(0), backgroundImage: "radial-gradient(90% 120% at 100% 0%, var(--a16), transparent 60%)" }}
    >
      <button type="button" onClick={close} aria-label="Close the recap" className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full text-t5 transition-colors hover:bg-surface2 hover:text-foreground">
        <X size={16} />
      </button>
      <p className="flex items-center gap-2 text-[12.5px] font-semibold uppercase tracking-[0.08em] text-t5">
        <PartyPopper size={15} aria-hidden="true" className="text-[var(--accent-ink)]" /> Your {monthLong(recap.month)} in money
      </p>
      <div className="mt-3 grid gap-4 @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] @3xl:items-center">
        <dl className="grid grid-cols-3 gap-3">
          {stats.map((s) => (
            <div key={s.label}>
              <dt className="text-[12px] text-t5">{s.label}</dt>
              <dd className={`text-[22px] font-semibold tracking-[-0.03em] tabular-nums ${s.tone}`}>{s.value}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-col gap-1.5 text-[13px] text-t3">
          <p>
            {recap.entries} entries logged
            {recap.topTag && (
              <>
                {" "}· most went to <b className="font-semibold text-foreground">{recap.topTag.tag}</b> ({percent(recap.topTag.share)})
              </>
            )}
            {recap.biggest && (
              <>
                {" "}· biggest: <b className="font-semibold text-foreground">{money(recap.biggest.amount)} MAD</b>
                {recap.biggest.description ? ` on ${recap.biggest.description}` : ""}
              </>
            )}
            .
          </p>
          <p className="flex items-start gap-1.5 text-t4">
            <Lightbulb size={14} aria-hidden="true" className="mt-0.5 shrink-0 text-amber" /> {recap.tip}
          </p>
        </div>
      </div>
    </section>
  );
}
