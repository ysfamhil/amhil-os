"use client";

import { useEffect, useRef, type ReactNode } from "react";
import clsx from "clsx";
import { Copy, ShieldOff, UserCheck, UserX, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { AdminUser } from "@/lib/admin-metrics";
import type { AdminAccountEvent } from "@/types/database";
import { EVENT_LABEL, EVENT_TONE, RoleBadge, StatusBadge, Unavailable, UserAvatar, When, formatDateTime } from "./admin-ui";
import { ACTION_LABEL, actionsFor, type AccountAction } from "./account-actions";
import { CountUp } from "./count-up";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-line2 py-2.5 text-[13px] last:border-b-0">
      <dt className="shrink-0 text-t5">{label}</dt>
      <dd className="min-w-0 text-right font-medium [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

const USAGE: { key: keyof NonNullable<AdminUser["insight"]>["counts"]; label: string }[] = [
  { key: "tasks", label: "Tasks" },
  { key: "notes", label: "Notes" },
  { key: "goals", label: "Goals" },
  { key: "habits", label: "Habits" },
  { key: "timeEntries", label: "Time entries" },
  { key: "crmLeads", label: "CRM leads" },
  { key: "journalEntries", label: "Journal entries" },
];

/**
 * One account, in a panel from the right. Counts and dates only: nothing from inside the person's workspace,
 * and no credentials or tokens (the database functions behind it don't return any).
 */
export function AdminUserDrawer({
  user,
  users,
  events,
  eventLog,
  isSelf,
  pending,
  onAction,
  onCopy,
  onClose,
}: {
  user: AdminUser;
  users: AdminUser[];
  events: AdminAccountEvent[];
  eventLog: boolean;
  isSelf: boolean;
  pending: boolean;
  onAction: (action: AccountAction) => void;
  onCopy: (text: string, what: string) => void;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  const insight = user.insight;
  const approver = user.approvedBy ? users.find((u) => u.id === user.approvedBy) : null;

  // The account's history: logged events, plus the registration and approval each profile records itself.
  const history: { key: string; label: string; tone: "neutral" | "success" | "danger" | "warning" | "info"; at: string; note?: string }[] = [
    ...events.map((e) => ({
      key: `${e.kind}-${e.created_at}`,
      label: EVENT_LABEL[e.kind] ?? e.kind,
      tone: EVENT_TONE[e.kind] ?? "neutral",
      at: e.created_at,
      note: e.failed ? "email failed" : e.sent ? "email sent" : "email waiting",
    })),
  ];
  if (!events.some((e) => e.kind === "admin_new_registration")) history.push({ key: "created", label: "Account created", tone: "info", at: user.createdAt, note: "profile record" });
  if (user.approvedAt && !events.some((e) => e.kind === "account_approved" || e.kind === "account_restored")) {
    history.push({ key: "approved", label: "Approved", tone: "success", at: user.approvedAt, note: "profile record" });
  }
  history.sort((a, b) => Date.parse(b.at) - Date.parse(a.at));

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-labelledby="user-drawer-title">
      <button type="button" aria-label="Close details" onClick={onClose} className="absolute inset-0 bg-overlay" />
      <aside className="relative flex h-full w-full max-w-[460px] flex-col border-l border-line bg-surface shadow-modal">
        <header className="flex items-start gap-3 border-b border-line p-4">
          <UserAvatar name={user.fullName} email={user.email} avatarUrl={user.avatarUrl} size={44} />
          <div className="min-w-0 flex-1">
            <h2 id="user-drawer-title" className="truncate text-[16.5px] font-semibold tracking-[-0.01em]">
              {user.fullName || "No name"} {isSelf && <span className="text-[13px] font-normal text-t6">(you)</span>}
            </h2>
            <p className="truncate text-[13px] text-t5">{user.email}</p>
            <p className="mt-2 flex flex-wrap gap-1.5">
              <RoleBadge role={user.role} />
              <StatusBadge status={user.status} />
            </p>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-t4 hover:bg-surface2 hover:text-foreground">
            <X size={18} />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-4">
          <section aria-labelledby="drawer-actions">
            <h3 id="drawer-actions" className="sr-only">Actions</h3>
            {isSelf ? (
              <p className="rounded-[12px] bg-surface2 px-3.5 py-2.5 text-[12.5px] text-t5">You can&apos;t change your own access.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {actionsFor(user.status).map((a) => {
                  const Icon = a === "approve" || a === "reinstate" ? UserCheck : a === "reject" ? UserX : ShieldOff;
                  const danger = a === "reject" || a === "suspend";
                  return (
                    <button
                      key={a}
                      type="button"
                      disabled={pending}
                      onClick={() => onAction(a)}
                      className={clsx(
                        "inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3.5 text-[13px] font-semibold transition-colors disabled:opacity-50",
                        danger ? "border border-[color-mix(in_srgb,var(--red)_35%,transparent)] text-red hover:bg-r13" : "bg-accent text-on-accent hover:bg-accent-hi"
                      )}
                    >
                      <Icon size={15} /> {pending ? "Working…" : ACTION_LABEL[a]}
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          <section className="mt-5" aria-labelledby="drawer-account">
            <h3 id="drawer-account" className="text-[11px] font-semibold uppercase tracking-[0.08em] text-t5">Account</h3>
            <dl className="mt-1">
              <Row label="User ID">
                <button type="button" onClick={() => onCopy(user.id, "User ID")} className="inline-flex items-center gap-1.5 font-mono text-[11.5px] hover:underline" title="Copy user ID">
                  {user.id} <Copy size={12} className="shrink-0 text-t6" />
                </button>
              </Row>
              <Row label="Registered">{formatDateTime(user.createdAt)}</Row>
              <Row label="Approved">
                {user.approvedAt ? (
                  <>
                    {formatDateTime(user.approvedAt)}
                    {approver && <span className="block text-[12px] font-normal text-t6">by {approver.fullName || approver.email}</span>}
                  </>
                ) : (
                  <span className="text-t6">Not approved</span>
                )}
              </Row>
              <Row label="Email">
                {insight ? (
                  insight.emailConfirmedAt ? <span className="text-green">Verified {formatDateTime(insight.emailConfirmedAt)}</span> : <span className="text-amber">Not verified</span>
                ) : (
                  <span className="text-t7">Unavailable</span>
                )}
              </Row>
              <Row label="Sign-in method">
                {insight ? (insight.provider === "email" ? "Email and password" : insight.provider.charAt(0).toUpperCase() + insight.provider.slice(1)) : <span className="text-t7">Unavailable</span>}
              </Row>
              <Row label="Last sign-in">{insight ? <When iso={insight.lastSignInAt} /> : <span className="text-t7">Unavailable</span>}</Row>
              <Row label="Last activity">{insight ? <When iso={insight.lastActivityAt} empty="Nothing created yet" /> : <span className="text-t7">Unavailable</span>}</Row>
            </dl>
          </section>

          <section className="mt-5" aria-labelledby="drawer-usage">
            <h3 id="drawer-usage" className="text-[11px] font-semibold uppercase tracking-[0.08em] text-t5">Usage</h3>
            {insight ? (
              <>
                <dl className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {USAGE.map(({ key, label }) => (
                    <div key={key} className="rounded-[12px] border border-line bg-surface2 px-3 py-2">
                      <dt className="text-[11.5px] text-t5">{label}</dt>
                      <dd className="text-[18px] font-semibold tabular-nums tracking-[-0.02em]"><CountUp value={insight.counts[key]} duration={700} /></dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-2 text-[12px] text-t6">Counts only; nothing inside the workspace is shown. AMHIL OS has no separate focus sessions; logged time is counted as time entries.</p>
              </>
            ) : (
              <div className="mt-2">
                <Unavailable>Usage counts need the admin insights migration.</Unavailable>
              </div>
            )}
          </section>

          <section className="mt-5" aria-labelledby="drawer-history">
            <h3 id="drawer-history" className="text-[11px] font-semibold uppercase tracking-[0.08em] text-t5">Recent account activity</h3>
            <ul className="mt-1">
              {history.map((h) => (
                <li key={h.key} className="flex items-center justify-between gap-3 border-b border-line2 py-2.5 text-[13px] last:border-b-0">
                  <span className="flex min-w-0 items-center gap-2">
                    <Badge tone={h.tone}>{h.label}</Badge>
                    {h.note && <span className="truncate text-[12px] text-t6">{h.note}</span>}
                  </span>
                  <span className="shrink-0 text-[12.5px] text-t4"><When iso={h.at} /></span>
                </li>
              ))}
            </ul>
            {!eventLog && <p className="mt-2 text-[12px] text-t6">Declines, suspensions and reinstatements are not recorded in this database, so only the registration and approval are listed.</p>}
          </section>
        </div>
      </aside>
    </div>
  );
}
