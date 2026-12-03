"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import clsx from "clsx";
import { ArrowRight, BellRing, ExternalLink, Pencil, Trash2, X } from "lucide-react";
import { MAX_FOLLOW_UPS, STAGES, STALE_AFTER, daysBetween, daysInStage, host, isActive, nextStage, siteHref } from "@/lib/crm-insights";
import { dayLabel } from "@/components/finance/finance-format";
import type { CrmLead, CrmLeadStatus } from "@/types/database";
import { CopyButton, FollowDots, LeadAvatar, NEXT_LABEL, STAGE_COLOR, days } from "./crm-bits";

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-line2 py-2.5 text-[13px] last:border-b-0">
      <dt className="shrink-0 text-t5">{label}</dt>
      <dd className="min-w-0 text-right font-medium [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

/** One lead, in a panel from the right: where it stands, the next step, and its notes. */
export function CrmLeadPanel({
  lead,
  today,
  onClose,
  onStatus,
  onFollowedUp,
  onEdit,
  onDelete,
}: {
  lead: CrmLead;
  today: string;
  onClose: () => void;
  onStatus: (lead: CrmLead, status: CrmLeadStatus) => Promise<void>;
  onFollowedUp: (lead: CrmLead) => Promise<void>;
  onEdit: (lead: CrmLead) => void;
  onDelete: (lead: CrmLead) => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);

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

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    try {
      await fn();
    } finally {
      setBusy(false);
    }
  }

  const inStage = daysInStage(lead, today);
  const next = nextStage(lead.status);
  const maxFollow = MAX_FOLLOW_UPS[lead.status];
  const canFollow = maxFollow !== undefined && lead.follow_up_count < maxFollow;
  const href = siteHref(lead.website_url);
  const site = host(lead.website_url);

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-labelledby="lead-panel-title">
      <button type="button" aria-label="Close lead" onClick={onClose} className="absolute inset-0 bg-overlay" />
      <aside className="relative flex h-full w-full max-w-[440px] flex-col border-l border-line bg-surface shadow-modal">
        <header className="flex items-start gap-3 border-b border-line p-4">
          <LeadAvatar name={lead.name} stage={lead.status} size={44} />
          <div className="min-w-0 flex-1">
            <h2 id="lead-panel-title" className="truncate text-[16.5px] font-semibold tracking-[-0.01em]">
              {lead.name}
            </h2>
            {href ? (
              <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1 text-[13px] text-t4 hover:text-foreground hover:underline">
                <span className="truncate">{site}</span> <ExternalLink size={12} aria-hidden="true" className="shrink-0" />
              </a>
            ) : (
              <p className="truncate text-[13px] text-t5">{lead.website_url || "No website"}</p>
            )}
          </div>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="Close" className="rounded-[9px] p-1.5 text-t5 hover:bg-surface2 hover:text-foreground">
            <X size={17} />
          </button>
        </header>

        <div className="flex flex-1 flex-col gap-5 overflow-y-auto p-4">
          <section>
            <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-t6">Stage</p>
            <div role="radiogroup" aria-label="Stage" className="flex flex-wrap gap-1.5">
              {STAGES.map((s) => {
                const on = lead.status === s;
                return (
                  <button
                    key={s}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    disabled={busy}
                    onClick={() => !on && run(() => onStatus(lead, s))}
                    className={clsx("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-semibold transition-colors disabled:opacity-60", on ? "border-transparent text-foreground" : "border-line3 text-t4 hover:bg-surface2")}
                    style={on ? { backgroundColor: `color-mix(in srgb, ${STAGE_COLOR[s]} 22%, transparent)` } : undefined}
                  >
                    <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: STAGE_COLOR[s] }} />
                    {s}
                  </button>
                );
              })}
            </div>
          </section>

          {(next || canFollow) && (
            <section className="flex flex-col gap-2 rounded-[14px] border border-line bg-surface2 p-3">
              <p className="text-[12.5px] text-t4">
                {lead.status === "New"
                  ? "Not contacted yet. Reach out, then mark it here."
                  : canFollow && inStage >= 3
                    ? `No answer for ${days(inStage)}. A short follow-up keeps you on their mind.`
                    : inStage === 0
                      ? `Moved to ${lead.status} today.`
                      : `In ${lead.status} for ${days(inStage)}.`}
              </p>
              <div className="flex flex-wrap gap-2">
                {next && (
                  <button type="button" disabled={busy} onClick={() => run(() => onStatus(lead, next))} className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[11px] bg-accent px-3 text-[13px] font-semibold text-on-accent hover:opacity-90 disabled:opacity-60">
                    {NEXT_LABEL[lead.status]} <ArrowRight size={14} aria-hidden="true" />
                  </button>
                )}
                {canFollow && (
                  <button type="button" disabled={busy} onClick={() => run(() => onFollowedUp(lead))} className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[11px] border border-line3 bg-surface px-3 text-[13px] font-semibold hover:bg-surface3 disabled:opacity-60">
                    <BellRing size={14} aria-hidden="true" /> Followed up
                  </button>
                )}
              </div>
            </section>
          )}

          <dl>
            <Fact label="Contact">
              {lead.contact ? (
                <span className="inline-flex items-center gap-1">
                  {lead.contact} <CopyButton text={lead.contact} label="Copy contact" />
                </span>
              ) : (
                <span className="text-t6">None yet</span>
              )}
            </Fact>
            <Fact label="Added">
              {dayLabel(lead.date, true)} <span className="font-normal text-t6">· {lead.date === today ? "today" : `${days(daysBetween(lead.date, today))} ago`}</span>
            </Fact>
            <Fact label={`In ${lead.status}`}>
              <span className={clsx(isActive(lead.status) && inStage >= STALE_AFTER && "text-amber")}>{inStage === 0 ? "Since today" : `${days(inStage)}, since ${dayLabel(lead.status_changed_at)}`}</span>
            </Fact>
            <Fact label="Follow-ups">
              <span className="inline-flex items-center gap-2">
                <FollowDots lead={lead} />
                {lead.follow_up_count}
                {maxFollow !== undefined && ` of ${maxFollow}`}
                {lead.last_followed_up && <span className="font-normal text-t6">· last {dayLabel(lead.last_followed_up)}</span>}
              </span>
            </Fact>
          </dl>

          <section>
            <p className="mb-1.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-t6">Notes</p>
            {lead.notes ? <p className="whitespace-pre-wrap rounded-[12px] bg-surface2 p-3 text-[13px] leading-relaxed text-t2">{lead.notes}</p> : <p className="text-[13px] text-t6">No notes. Use Edit to add what you know about them.</p>}
          </section>
        </div>

        <footer className="flex gap-2 border-t border-line p-4">
          <button type="button" onClick={() => onEdit(lead)} className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[11px] border border-line3 text-[13px] font-semibold hover:bg-surface2">
            <Pencil size={14} aria-hidden="true" /> Edit
          </button>
          <button type="button" onClick={() => onDelete(lead)} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[11px] border border-line3 px-3 text-[13px] font-semibold text-red hover:bg-r13">
            <Trash2 size={14} aria-hidden="true" /> Delete
          </button>
        </footer>
      </aside>
    </div>
  );
}
