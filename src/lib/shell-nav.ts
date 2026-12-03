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

const PLAN_PAGES: ShellPage[] = [
  { label: "Tasks", href: "/app/tasks", icon: ListTodo },
  { label: "Goals", href: "/app/goals", icon: Target },
  { label: "Habits", href: "/app/habits", icon: Repeat },
  { label: "Timesheet", href: "/app/time", icon: Clock },
];
const WRITE_PAGES: ShellPage[] = [
  { label: "Notes", href: "/app/notes", icon: StickyNote },
  { label: "Journal", href: "/app/journal", icon: BookOpen },
];
const MONEY_PAGES: ShellPage[] = [
  { label: "Finance", href: "/app/finance", icon: Wallet },
  { label: "Income", href: "/app/finance?tab=income", icon: TrendingUp },
  { label: "Expenses", href: "/app/finance?tab=expenses", icon: Receipt },
  { label: "Funds", href: "/app/finance?tab=funds", icon: PiggyBank },
];

/** The main menu: the same list in the sidebar on Today, Plan, Write and Money, so it never shifts under you. */
export const MAIN_PAGES: ShellPage[] = [{ label: "Overview", href: "/app/dashboard", icon: LayoutDashboard }, ...PLAN_PAGES, ...WRITE_PAGES, ...MONEY_PAGES];
const MAIN_AREAS = new Set(["today", "plan", "write", "money"]);

/** What the sidebar lists for an area: the main menu for the everyday areas, the area's own pages otherwise. */
export const sidebarPages = (area: ShellArea): ShellPage[] => (MAIN_AREAS.has(area.key) ? MAIN_PAGES : area.pages);

/** The icon rail, and what the contextual sidebar shows for each entry. Routes are unchanged. */
export const SHELL_AREAS: ShellArea[] = [
  {
    key: "today", label: "Today", href: "/app/dashboard", icon: LayoutDashboard, color: "var(--domain-tasks)",
    match: ["/app/dashboard"],
    pages: [
      { label: "Overview", href: "/app/dashboard", icon: LayoutDashboard },
    ],
  },
  {
    key: "plan", label: "Plan", href: "/app/tasks", icon: ListTodo, color: "var(--domain-goals)",
    match: ["/app/tasks", "/app/goals", "/app/habits", "/app/time"],
    pages: PLAN_PAGES,
  },
  {
    key: "write", label: "Write", href: "/app/notes", icon: StickyNote, color: "var(--domain-notes)",
    match: ["/app/notes", "/app/journal"],
    pages: WRITE_PAGES,
  },
  {
    key: "money", label: "Money", href: "/app/finance", icon: Wallet, color: "var(--domain-finance)",
    match: ["/app/finance"],
    pages: MONEY_PAGES,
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

/** Screens whose sidebar entries are views chosen with ?tab=, the first entry being the default view. */
const TABBED_PATHS = new Set(["/app/finance"]);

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
  return (tab && tab !== "overview" ? tab : null) === wanted;
}
