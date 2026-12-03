import {
  Activity, BarChart3, BookOpen, Clock, Lock, Megaphone, ScrollText, SlidersHorizontal, Users, DatabaseBackup, Handshake, LayoutDashboard, ListTodo, PiggyBank, Receipt, Repeat,
  Settings, ShieldCheck, StickyNote, Target, TrendingUp, Wallet, Wrench, type LucideIcon,
} from "lucide-react";

export interface ShellPage {
  label: string;
  href: string;
  icon: LucideIcon;
  /** A view of the screen that is already open: switch it in place instead of loading the page again. */
  inPage?: boolean;
}

export interface ShellArea {
  key: string;
  label: string;
  href: string;
  icon: LucideIcon;
  /** Colour of the icon on the rail. */
  color: string;
  /** Path prefixes that belong to this area. */
  match: string[];
  pages: ShellPage[];
  adminOnly?: boolean;
}

/** The icon rail, and what the contextual sidebar shows for each entry. Routes are unchanged. */
export const SHELL_AREAS: ShellArea[] = [
  {
    key: "today", label: "Today", href: "/app/dashboard", icon: LayoutDashboard, color: "var(--domain-tasks)",
    match: ["/app/dashboard"],
    pages: [
      // The same four views as the tabs on the Today screen, kept in the address as ?tab=.
      { label: "Overview", href: "/app/dashboard", icon: LayoutDashboard, inPage: true },
      { label: "Tasks & habits", href: "/app/dashboard?tab=tasks", icon: ListTodo, inPage: true },
      { label: "Progress", href: "/app/dashboard?tab=progress", icon: TrendingUp, inPage: true },
      { label: "Money", href: "/app/dashboard?tab=money", icon: Wallet, inPage: true },
    ],
  },
  {
    key: "plan", label: "Plan", href: "/app/tasks", icon: ListTodo, color: "var(--domain-goals)",
    match: ["/app/tasks", "/app/goals", "/app/habits"],
    pages: [
      { label: "Tasks", href: "/app/tasks", icon: ListTodo },
      { label: "Goals", href: "/app/goals", icon: Target },
      { label: "Habits", href: "/app/habits", icon: Repeat },
    ],
  },
  {
    key: "time", label: "Time", href: "/app/time", icon: Clock, color: "var(--domain-time)",
    match: ["/app/time"],
    pages: [{ label: "Timesheet", href: "/app/time", icon: Clock }],
  },
  {
    key: "write", label: "Write", href: "/app/notes", icon: StickyNote, color: "var(--domain-notes)",
    match: ["/app/notes", "/app/journal"],
    pages: [
      { label: "Notes", href: "/app/notes", icon: StickyNote },
      { label: "Journal", href: "/app/journal", icon: BookOpen },
    ],
  },
  {
    key: "money", label: "Money", href: "/app/finance", icon: Wallet, color: "var(--domain-finance)",
    match: ["/app/finance"],
    pages: [
      { label: "Finance", href: "/app/finance", icon: Wallet },
      { label: "Income", href: "/app/finance?tab=income", icon: TrendingUp },
      { label: "Expenses", href: "/app/finance?tab=expenses", icon: Receipt },
      { label: "Funds", href: "/app/finance?tab=funds", icon: PiggyBank },
    ],
  },
  {
    key: "tools", label: "Tools", href: "/app/crm", icon: Wrench, color: "var(--domain-crm)",
    match: ["/app/crm"],
    pages: [{ label: "CRM", href: "/app/crm", icon: Handshake }],
  },
  {
    key: "settings", label: "Settings", href: "/app/settings", icon: Settings, color: "var(--muted)",
    match: ["/app/settings"],
    pages: [
      { label: "Settings", href: "/app/settings", icon: Settings },
      { label: "Data & Backup", href: "/app/settings/data", icon: DatabaseBackup },
    ],
  },
  {
    key: "admin", label: "Admin", href: "/app/admin", icon: ShieldCheck, color: "var(--domain-savings)",
    match: ["/app/admin"], adminOnly: true,
    pages: [
      { label: "Overview", href: "/app/admin", icon: LayoutDashboard },
      { label: "Users", href: "/app/admin/users", icon: Users },
      { label: "Analytics", href: "/app/admin/analytics", icon: BarChart3 },
      { label: "Activity Logs", href: "/app/admin/activity", icon: ScrollText },
      { label: "Security", href: "/app/admin/security", icon: Lock },
      { label: "Announcements", href: "/app/admin/announcements", icon: Megaphone },
      { label: "System Health", href: "/app/admin/health", icon: Activity },
      { label: "Settings", href: "/app/admin/settings", icon: SlidersHorizontal },
    ],
  },
];

const covers = (prefix: string, pathname: string) => pathname === prefix || pathname.startsWith(`${prefix}/`);

export const TODAY_VIEWS = ["overview", "tasks", "progress", "money"] as const;
export type TodayView = (typeof TODAY_VIEWS)[number];

/** The Today view named by ?tab=; anything unknown means the overview. */
export function todayView(tab: string | null): TodayView {
  return (TODAY_VIEWS as readonly string[]).includes(tab ?? "") ? (tab as TodayView) : "overview";
}

/** Screens whose sidebar entries are views chosen with ?tab=, the first entry being the default view. */
const TABBED_PATHS = new Set(["/app/dashboard", "/app/finance"]);

export function areaFor(pathname: string): ShellArea {
  return SHELL_AREAS.find((area) => area.match.some((prefix) => covers(prefix, pathname))) ?? SHELL_AREAS[0];
}

/** The sidebar entry for the current address; `tab` is the address's ?tab= value. */
export function isCurrentPage(page: ShellPage, pathname: string, tab: string | null): boolean {
  const [path, query] = page.href.split("?");
  if (!covers(path, pathname)) return false;
  // Section home pages whose other pages live under them: highlight the home page only on itself.
  if (path === "/app/settings" || path === "/app/admin") return pathname === path;
  if (!TABBED_PATHS.has(path)) return true;
  const wanted = query ? new URLSearchParams(query).get("tab") : null;
  const open = path === "/app/dashboard" ? todayView(tab) : tab;
  return (open && open !== "overview" ? open : null) === wanted;
}
