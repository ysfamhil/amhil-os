import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import clsx from "clsx";
import { Info, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { DEFAULT_TIME_ZONE } from "@/lib/dates";
import { initials, relativeTime, type AdminRole, type AdminStatus, type WeekBucket } from "@/lib/admin-metrics";
import { CountUp } from "./count-up";
import styles from "./admin.module.css";

/** Order for staggered entrances (see admin.module.css). */
export const order = (i: number) => ({ "--i": i }) as CSSProperties;

/** The root of every Admin page: on desktop it is at least as tall as the screen, so rows can fill it. */
export function AdminPage({ children }: { children: ReactNode }) {
  return <div className="@container flex min-h-full flex-col">{children}</div>;
}

/* Building blocks shared by the Admin pages. They use the app's own tokens (.os scope), so both themes work. */

export function AdminHeader({ icon: Icon, title, description, actions }: { icon: LucideIcon; title: string; description: string; actions?: ReactNode }) {
  return (
    <div className="-mx-4 -mt-5 border-b border-line bg-surface px-4 py-4 md:-mx-6 md:px-6">
      <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="min-w-0">
          <h1 className="flex items-center gap-2 text-[19px] font-bold tracking-[-0.02em]">
            <Icon size={18} aria-hidden="true" /> {title}
          </h1>
          <p className="mt-0.5 text-[13.5px] text-t5">{description}</p>
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  );
}

/** The content column under an AdminHeader. */
export function AdminBody({ children }: { children: ReactNode }) {
  return <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-3 pt-4 @3xl:gap-4 md:pt-5">{children}</div>;
}

/**
 * A row of cards. From the container's 4xl width they sit side by side at one shared height; `fill` rows also
 * take a share of the height left on the screen, so a desktop page has no empty band under its cards.
 */
export function AdminRow({ children, columns = "@4xl:grid-cols-2", fill = false }: { children: ReactNode; columns?: string; fill?: boolean }) {
  return (
    <div className={clsx("flex flex-col gap-3 @3xl:gap-4 @4xl:grid @4xl:items-stretch @4xl:[grid-template-rows:minmax(0,1fr)]", columns, fill && "lg:flex-1")}>
      {children}
    </div>
  );
}

/** Class for a Panel inside an AdminRow: full height, with its body free to stretch. */
export const fillPanel = "flex h-full flex-col";

export function StatTile({ label, value, note, href, tone = "neutral", help, index = 0, live = false }: {
  label: string;
  value: number | string;
  note?: ReactNode;
  href?: string;
  tone?: "neutral" | "warning" | "danger" | "good";
  help?: string;
  /** Position, for the staggered entrance. */
  index?: number;
  /** A pulsing dot: this figure is measured live. */
  live?: boolean;
}) {
  const body = (
    <>
      <span className="flex items-center gap-1.5 text-[12.5px] text-t4" title={help}>
        {live && <span aria-hidden="true" className={clsx(styles.live, "h-1.5 w-1.5 rounded-full bg-green")} />}
        {label}
        {help && <Info size={13} className="shrink-0 text-t7" aria-label={help} />}
      </span>
      <span
        className={clsx(
          "mt-1 block text-[26px] font-semibold leading-tight tracking-[-0.03em] tabular-nums",
          tone === "warning" && "text-amber",
          tone === "danger" && "text-red",
          tone === "good" && "text-green"
        )}
      >
        {typeof value === "number" ? <CountUp value={value} /> : value}
      </span>
      {note && <span className="mt-1 block text-[12px] text-t5">{note}</span>}
    </>
  );
  const box = clsx(styles.rise, "os-dots block min-w-0 rounded-[16px] border border-line bg-surface p-3 shadow-card @3xl:p-4");
  return href ? (
    <Link href={href} style={order(index)} className={clsx(box, "transition-[border-color,transform] hover:-translate-y-0.5 hover:border-line4")}>
      {body}
    </Link>
  ) : (
    <div style={order(index)} className={box}>
      {body}
    </div>
  );
}

/** A note in place of a figure the database cannot provide (yet). */
export function Unavailable({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 rounded-[12px] border border-dashed border-line3 px-3.5 py-3 text-[12.5px] leading-snug text-t5">
      <Info size={15} className="mt-px shrink-0 text-t6" aria-hidden="true" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

const weekLabel = (week: string) =>
  new Date(`${week}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

/**
 * Weekly bars with the value over each bar; zero weeks keep their slot without a bar. The chart takes the
 * height its card gives it (at least 170px), and the bars grow in from the axis; the current week glows.
 */
export function WeekBars({ data, label, unit }: { data: WeekBucket[]; label: string; unit: string }) {
  const top = Math.max(1, ...data.map((d) => d.value));
  const columns = { gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` };
  return (
    <figure aria-label={`${label}: ${data.map((d) => `week of ${weekLabel(d.week)}, ${d.value} ${unit}`).join("; ")}`} className="flex min-h-[170px] flex-1 flex-col">
      <div aria-hidden="true" className="grid flex-1 gap-1.5 border-b border-line3 [grid-template-rows:minmax(0,1fr)]" style={columns}>
        {data.map((d, i) => {
          const current = i === data.length - 1;
          return (
            <div key={d.week} className="flex min-w-0 flex-col items-center justify-end">
              <span className={clsx(styles.barLabel, "mb-1 text-[10.5px] font-semibold tabular-nums", d.value ? "text-t3" : "text-t8")} style={order(i)}>
                {d.value}
              </span>
              {d.value > 0 && (
                <span
                  className={clsx(current ? styles.now : styles.bar, "w-full max-w-[30px] rounded-t-[7px]", !current && "os-hatch")}
                  style={{
                    ...order(i),
                    height: `calc((100% - 20px) * ${d.value / top})`,
                    minHeight: 4,
                    backgroundColor: current ? "var(--accent-solid)" : "color-mix(in srgb, var(--accent-solid) 30%, transparent)",
                  }}
                />
              )}
            </div>
          );
        })}
      </div>
      <div aria-hidden="true" className="mt-1.5 grid gap-1.5" style={columns}>
        {data.map((d, i) => (
          <span key={d.week} className={clsx("truncate text-center text-[10.5px] text-t6", i % 2 === 1 && data.length > 8 && "max-sm:invisible")}>
            {weekLabel(d.week)}
          </span>
        ))}
      </div>
    </figure>
  );
}

/** A horizontal share bar: each part fills in from the left after the previous one. */
export function ShareBar({ parts, label }: { parts: { key: string; value: number; color: string }[]; label: string }) {
  return (
    <div role="img" aria-label={label} className="flex h-3 gap-1 overflow-hidden rounded-full bg-track">
      {parts.filter((p) => p.value > 0).map((p, i) => (
        <span key={p.key} className={clsx(styles.fill, "min-w-0 rounded-full")} style={{ ...order(i), flexGrow: p.value, flexBasis: 0, backgroundColor: p.color }} />
      ))}
    </div>
  );
}

export { CountUp };

export const STATUS_TONE: Record<AdminStatus, "warning" | "success" | "danger"> = { pending: "warning", approved: "success", suspended: "danger" };

export function StatusBadge({ status }: { status: AdminStatus }) {
  return <Badge tone={STATUS_TONE[status]}>{status}</Badge>;
}

export function RoleBadge({ role }: { role: AdminRole }) {
  return <Badge tone={role === "admin" ? "accent" : "neutral"}>{role}</Badge>;
}

export function UserAvatar({ name, email, avatarUrl, size = 32 }: { name: string | null; email: string | null; avatarUrl: string | null; size?: number }) {
  if (avatarUrl) {
    // eslint-disable-next-line @next/next/no-img-element -- the user's own avatar URL, as stored on their profile
    return <img src={avatarUrl} alt="" width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
  }
  return (
    <span
      aria-hidden="true"
      className="flex shrink-0 items-center justify-center rounded-full bg-surface3 font-semibold text-t3"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}
    >
      {initials(name, email)}
    </span>
  );
}

/** "2 Dec 2026, 09:24" in the app's time zone. */
export function formatDateTime(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-GB", {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: DEFAULT_TIME_ZONE,
  });
}

export function formatDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: DEFAULT_TIME_ZONE });
}

/** Relative for the last 30 days, the date after that; the exact time on hover. */
export function When({ iso, empty = "Never" }: { iso: string | null; empty?: string }) {
  if (!iso) return <span className="text-t7">{empty}</span>;
  return (
    <time dateTime={iso} title={formatDateTime(iso)} suppressHydrationWarning>
      {relativeTime(iso) ?? formatDate(iso)}
    </time>
  );
}

export const EVENT_LABEL: Record<string, string> = {
  admin_new_registration: "Registered",
  account_approved: "Approved",
  account_declined: "Declined",
  account_suspended: "Suspended",
  account_restored: "Reinstated",
};

export const EVENT_TONE: Record<string, "neutral" | "success" | "danger" | "warning" | "info"> = {
  admin_new_registration: "info",
  account_approved: "success",
  account_declined: "danger",
  account_suspended: "danger",
  account_restored: "success",
};
