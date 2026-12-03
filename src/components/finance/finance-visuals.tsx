import type { CSSProperties, ReactNode } from "react";
import clsx from "clsx";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import type { MonthPoint } from "@/lib/finance-insights";
import { dayLabel, money, monthName, percent } from "./finance-format";
import styles from "./finance.module.css";

/* Visual building blocks of the Finance pages. Server components: SVG and CSS only, animated by finance.module.css. */

export const order = (i: number) => ({ "--i": i }) as CSSProperties;
export { styles as financeMotion };

/** "+12% vs last period", coloured by whether the change is good (spending going down is good). */
export function Delta({ ratio, goodWhenUp = true, label = "vs before" }: { ratio: number | null; goodWhenUp?: boolean; label?: string }) {
  if (ratio === null) return <span className="text-[12px] text-t6">No entries last period to compare</span>;
  const flat = Math.abs(ratio) < 0.005;
  const good = flat ? null : ratio > 0 === goodWhenUp;
  const Icon = flat ? Minus : ratio > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className="inline-flex flex-wrap items-center gap-1 text-[12px] text-t5">
      <span
        className={clsx(
          "inline-flex items-center gap-0.5 rounded-full px-1.5 py-px font-semibold tabular-nums",
          good === null ? "bg-surface3 text-t4" : good ? "bg-[var(--g12)] text-green" : "bg-r13 text-red"
        )}
      >
        <Icon size={12} aria-hidden="true" />
        {flat ? "0%" : `${ratio > 0 ? "+" : "−"}${percent(Math.min(Math.abs(ratio), 9.99))}${Math.abs(ratio) > 9.99 ? "+" : ""}`}
      </span>
      {label}
    </span>
  );
}

/** A small trend line that draws itself; the last point is marked. */
export function Sparkline({ values, color, className }: { values: number[]; color: string; className?: string }) {
  if (values.length < 2 || values.every((v) => v === 0)) return <div className={clsx("h-9", className)} />;
  const w = 120;
  const h = 36;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * w, h - 4 - ((v - lo) / span) * (h - 8)] as const);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const [, ly] = pts[pts.length - 1];
  return (
    <div className={clsx("relative h-9 w-full", className)}>
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true" className={clsx(styles.reveal, "h-full w-full overflow-visible")}>
        <path d={`${d} L${w},${h} L0,${h} Z`} fill={color} opacity={0.08} />
        <path d={d} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <span aria-hidden="true" className={clsx(styles.pop, "absolute right-0 h-1.5 w-1.5 -translate-y-1/2 translate-x-1/2 rounded-full")} style={{ ...order(40), top: `${(ly / h) * 100}%`, backgroundColor: color }} />
    </div>
  );
}

/** A headline number card: dot + label, a big value, a note or delta, and a six-month sparkline. Used on the Overview, Income and Expenses tabs. */
export function Tile({ index, label, children, note, spark, color }: { index: number; label: string; children: ReactNode; note: ReactNode; spark: number[]; color: string }) {
  return (
    <div style={order(index)} className={clsx(styles.rise, "os-dots flex min-w-0 flex-col rounded-[16px] border border-line bg-surface p-3.5 shadow-card transition-[transform,border-color] hover:-translate-y-0.5 hover:border-line4 @3xl:p-4")}>
      <span className="flex items-center gap-1.5 text-[12.5px] text-t4">
        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
        {label}
      </span>
      <span className="mt-1 block text-[25px] font-semibold leading-tight tracking-[-0.03em] tabular-nums @3xl:text-[27px]">{children}</span>
      <span className="mt-1 text-[12px] text-t6">{note}</span>
      <Sparkline values={spark} color={color} className="mt-auto pt-2" />
    </div>
  );
}

/** A ring split into coloured parts that sweep in one after another; `children` sits in the middle. */
export function Ring({ parts, size = 168, stroke = 16, label, children }: { parts: { key: string; value: number; color: string }[]; size?: number; stroke?: number; label: string; children?: ReactNode }) {
  const total = parts.reduce((t, p) => t + p.value, 0);
  const r = (size - stroke) / 2;
  const gap = parts.filter((p) => p.value > 0).length > 1 ? 1.2 : 0;
  let start = 0;
  return (
    <div role="img" aria-label={label} className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={stroke} />
        {total > 0 &&
          parts.map((p, i) => {
            if (p.value <= 0) return null;
            const length = Math.max(0, (p.value / total) * 100 - gap);
            const offset = -start;
            start += (p.value / total) * 100;
            return (
              <circle
                key={p.key}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={p.color}
                strokeWidth={stroke}
                strokeLinecap={length > 3 ? "round" : "butt"}
                pathLength={100}
                strokeDashoffset={offset}
                className={styles.sweep}
                style={{ ...order(i), "--dash": length, "--gap": 100 - length } as CSSProperties}
              />
            );
          })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

/** A labelled horizontal bar that fills from the left. */
export function BarRow({ label, value, max, color, note, index = 0, href }: { label: ReactNode; value: number; max: number; color: string; note?: ReactNode; index?: number; href?: string }) {
  const inner = (
    <>
      <span className="flex items-baseline justify-between gap-3 text-[13px]">
        <span className="flex min-w-0 items-center gap-2 truncate font-medium">
          <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
          {label}
        </span>
        <span className="shrink-0 tabular-nums text-t3">
          {money(value)} <span className="text-t6">MAD</span>
        </span>
      </span>
      <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-track">
        <span className={clsx(styles.growX, "block h-full rounded-full")} style={{ ...order(index), width: `${max > 0 ? Math.max(2, (value / max) * 100) : 0}%`, backgroundColor: color }} />
      </span>
      {note && <span className="mt-1 block text-[11.5px] text-t6">{note}</span>}
    </>
  );
  return href ? (
    <a href={href} className="-mx-2 block rounded-[10px] px-2 py-1.5 transition-colors hover:bg-surface2">
      {inner}
    </a>
  ) : (
    <div className="py-1.5">{inner}</div>
  );
}

/**
 * Earned and spent side by side per month, bars growing from the axis, with the month's net under it.
 * Hovering (or focusing) a month shows its figures. The current month glows.
 */
export function CashFlowChart({ data, current }: { data: MonthPoint[]; current: string }) {
  const top = Math.max(1, ...data.flatMap((d) => [d.earned, d.spent]));
  const columns = { gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` };
  return (
    <figure aria-label={`Earned and spent per month: ${data.map((d) => `${monthName(d.month, true)}, earned ${money(d.earned)}, spent ${money(d.spent)} MAD`).join("; ")}`} className="flex min-h-[220px] flex-1 flex-col">
      <div className="relative grid flex-1 gap-1 border-b border-line3 [grid-template-rows:minmax(0,1fr)] sm:gap-2" style={columns}>
        {[0.25, 0.5, 0.75].map((f) => (
          <span key={f} aria-hidden="true" className="pointer-events-none absolute inset-x-0 border-t border-dashed border-line2" style={{ bottom: `calc((100% - 8px) * ${f})` }} />
        ))}
        {data.map((d, i) => {
          const now = d.month === current;
          return (
            <div key={d.month} tabIndex={0} className="group relative flex min-w-0 items-end justify-center gap-[3px] outline-none sm:gap-1">
              {(["earned", "spent"] as const).map((k) => (
                <span
                  key={k}
                  aria-hidden="true"
                  className={clsx(styles.growY, "w-full max-w-[22px] rounded-t-[6px] transition-opacity group-hover:opacity-100", now ? "opacity-100" : "opacity-80", now && k === "earned" && styles.breathe)}
                  style={{
                    ...order(i * 2 + (k === "spent" ? 1 : 0)),
                    height: d[k] > 0 ? `calc((100% - 8px) * ${d[k] / top})` : 0,
                    minHeight: d[k] > 0 ? 3 : 0,
                    backgroundColor: k === "earned" ? "var(--green)" : "var(--red)",
                  }}
                />
              ))}
              <span
                role="tooltip"
                className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 w-max -translate-x-1/2 rounded-[10px] border border-line3 bg-surface px-2.5 py-2 text-[12px] opacity-0 shadow-card transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
              >
                <span className="block font-semibold">{monthName(d.month, true)}</span>
                <span className="block text-green">+{money(d.earned)} earned</span>
                <span className="block text-red">−{money(d.spent)} spent</span>
                <span className={clsx("block font-semibold", d.net >= 0 ? "text-foreground" : "text-red")}>{d.net >= 0 ? "+" : "−"}{money(Math.abs(d.net))} net</span>
              </span>
            </div>
          );
        })}
      </div>
      <div aria-hidden="true" className="mt-2 grid gap-1 sm:gap-2" style={columns}>
        {data.map((d, i) => (
          <span key={d.month} className={clsx("flex min-w-0 flex-col items-center text-center", i % 2 === 1 && data.length > 8 && "max-sm:invisible")}>
            <span className={clsx("truncate text-[11px]", d.month === current ? "font-semibold text-foreground" : "text-t6")}>{monthName(d.month)}</span>
            <span className={clsx("truncate text-[10.5px] font-semibold tabular-nums", d.net > 0 ? "text-green" : d.net < 0 ? "text-red" : "text-t8")}>
              {d.net === 0 ? "·" : `${d.net > 0 ? "+" : "−"}${compact(Math.abs(d.net))}`}
            </span>
          </span>
        ))}
      </div>
    </figure>
  );
}

const compactFormat = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
export const compact = (n: number) => compactFormat.format(Math.round(n));

/**
 * A month as a calendar: each day tinted by how much was spent, no-spend days marked with a dot, today ringed.
 * Days after today stay blank.
 */
export function SpendCalendar({ month, days, today }: { month: string; days: number[]; today: string }) {
  const first = new Date(`${month}-01T00:00:00Z`).getUTCDay(); // 0 = Sunday
  const lead = (first + 6) % 7; // weeks start on Monday
  const top = Math.max(1, ...days);
  const todayIndex = today.startsWith(month) ? Number(today.slice(8, 10)) - 1 : today > month ? days.length - 1 : -1;
  return (
    <div>
      <div aria-hidden="true" className="mb-1.5 grid grid-cols-7 gap-1.5 text-center text-[10.5px] text-t7">
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>
      <ol className="grid grid-cols-7 gap-1.5">
        {Array.from({ length: lead }, (_, i) => (
          <li key={`lead${i}`} aria-hidden="true" />
        ))}
        {days.map((v, i) => {
          const date = `${month}-${String(i + 1).padStart(2, "0")}`;
          const future = i > todayIndex;
          const isToday = date === today;
          const strength = v > 0 ? 0.18 + 0.72 * Math.sqrt(v / top) : 0;
          return (
            <li
              key={date}
              title={future ? dayLabel(date) : `${dayLabel(date)}: ${v > 0 ? `${money(v)} MAD spent` : "no spending"}`}
              className={clsx(
                styles.pop,
                "relative flex aspect-square min-h-7 items-center justify-center rounded-[8px] text-[11px] tabular-nums",
                future ? "border border-dashed border-line2 text-t8" : v > 0 ? "text-foreground" : "border border-line2 text-t5",
                isToday && clsx("ring-2 ring-[var(--accent-solid)]", styles.breathe)
              )}
              style={{ ...order(i), backgroundColor: v > 0 && !future ? `color-mix(in srgb, var(--red) ${Math.round(strength * 100)}%, transparent)` : undefined }}
            >
              <span className="sr-only">{future ? dayLabel(date) : `${dayLabel(date)}: ${v > 0 ? `${money(v)} MAD` : "no spending"}`}</span>
              <span aria-hidden="true">{i + 1}</span>
              {!future && v === 0 && <span aria-hidden="true" className="absolute bottom-1 h-1 w-1 rounded-full bg-green" />}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
