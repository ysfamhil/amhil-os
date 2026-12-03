/* CRM insights: pure functions over the lead list, no imports, so they run in the browser, on the server and in tests. */

export type Stage = "New" | "Contacted" | "Replied" | "Mockup sent" | "Won" | "Lost";

export interface LeadLite {
  id: string;
  status: Stage;
  /** The day the lead was added. */
  date: string;
  /** The day the lead entered its current stage. */
  status_changed_at: string;
  follow_up_count: number;
  last_followed_up: string | null;
}

export const STAGES: Stage[] = ["New", "Contacted", "Replied", "Mockup sent", "Won", "Lost"];
/** The road a lead travels; Lost can happen at any point after contact. */
export const PIPELINE: Stage[] = ["New", "Contacted", "Replied", "Mockup sent", "Won"];
/** A lead counts as going stale after this many days in one active stage. */
export const STALE_AFTER = 7;
/** How many follow-ups each waiting stage gets before it drops off the follow-up list (same rules as the Needs follow-up view). */
export const MAX_FOLLOW_UPS: Partial<Record<Stage, number>> = { Contacted: 1, "Mockup sent": 2 };

const DAY = 86_400_000;
const toTime = (iso: string) => Date.parse(`${iso.slice(0, 10)}T00:00:00Z`);
const fromTime = (t: number) => new Date(t).toISOString().slice(0, 10);

export const addDays = (iso: string, days: number) => fromTime(toTime(iso) + days * DAY);
export const daysBetween = (a: string, b: string) => Math.round((toTime(b) - toTime(a)) / DAY);
/** Monday of the week holding `iso`. */
export function weekStart(iso: string): string {
  const weekday = new Date(toTime(iso)).getUTCDay();
  return addDays(iso, -((weekday + 6) % 7));
}
const monthOf = (iso: string) => iso.slice(0, 7);
function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

export const isActive = (s: Stage) => s !== "Won" && s !== "Lost";

/** The stage after this one on the road to Won, or null at the end. */
export function nextStage(s: Stage): Stage | null {
  const i = PIPELINE.indexOf(s);
  return i >= 0 && i < PIPELINE.length - 1 ? PIPELINE[i + 1] : null;
}

export const daysInStage = (lead: LeadLite, today: string) => Math.max(0, daysBetween(lead.status_changed_at, today));
export const isStale = (lead: LeadLite, today: string) => isActive(lead.status) && daysInStage(lead, today) >= STALE_AFTER;

/** Leads you moved forward or followed up today (each lead once). */
export function doneToday(leads: LeadLite[], today: string): number {
  return leads.filter((l) => (l.status !== "New" && l.status_changed_at === today) || l.last_followed_up === today).length;
}

/** Leads that left New, or moved on, since `since` (going by the day they entered their current stage). */
export function movedSince(leads: LeadLite[], since: string, until = "9999-12-31"): number {
  return leads.filter((l) => l.status !== "New" && l.status_changed_at >= since && l.status_changed_at <= until).length;
}

/**
 * How many leads reached each stage, judged by where they are now: a lead at Mockup sent has also been
 * Contacted and Replied. Lost leads count as contacted only, since the stage they were lost at isn't stored.
 * `rate` is the share of the previous stage that made it here.
 */
export function funnel(leads: LeadLite[]): { stage: Stage; count: number; rate: number | null }[] {
  const reached = (stage: Stage) => {
    const at = PIPELINE.indexOf(stage);
    return leads.filter((l) => (l.status === "Lost" ? at <= 1 : PIPELINE.indexOf(l.status) >= at)).length;
  };
  return PIPELINE.map((stage, i) => {
    const count = reached(stage);
    const before = i === 0 ? null : reached(PIPELINE[i - 1]);
    return { stage, count, rate: before ? count / before : null };
  });
}

/** Share of contacted leads that replied (or went further). Null until someone has been contacted. */
export function replyRate(leads: LeadLite[]): number | null {
  const contacted = leads.filter((l) => l.status !== "New").length;
  if (!contacted) return null;
  return leads.filter((l) => l.status === "Replied" || l.status === "Mockup sent" || l.status === "Won").length / contacted;
}

/** Counts per week for the last `weeks` weeks (oldest first), bucketed by the day `pick` returns. */
export function weekly(leads: LeadLite[], today: string, weeks: number, pick: (l: LeadLite) => string | null): number[] {
  const start = weekStart(today);
  const out = Array.from({ length: weeks }, () => 0);
  for (const l of leads) {
    const day = pick(l);
    if (!day) continue;
    const i = weeks - 1 - Math.floor(daysBetween(weekStart(day), start) / 7);
    if (i >= 0 && i < weeks) out[i]++;
  }
  return out;
}

/** Wins per month for the last `months` months (oldest first). */
export function monthlyWins(leads: LeadLite[], today: string, months: number): number[] {
  const now = monthOf(today);
  return Array.from({ length: months }, (_, i) => addMonths(now, i - (months - 1))).map((m) => leads.filter((l) => l.status === "Won" && monthOf(l.status_changed_at) === m).length);
}

/** Leads still in New, oldest first: the next people to reach out to. */
export function toContact(leads: LeadLite[]): LeadLite[] {
  return leads.filter((l) => l.status === "New").sort((a, b) => a.date.localeCompare(b.date));
}

/** A readable host for a website field ("https://www.Shop.ma/x" → "shop.ma"). */
export function host(url: string | null): string | null {
  if (!url) return null;
  const clean = url.trim().replace(/^https?:\/\//i, "").replace(/^www\./i, "");
  return clean.split(/[/?#]/)[0].toLowerCase() || null;
}

/** A safe link for a website field, or null when it doesn't look like a web address. */
export function siteHref(url: string | null): string | null {
  const h = host(url);
  if (!h || !/^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?$/.test(h)) return null;
  const raw = url!.trim();
  return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
}
