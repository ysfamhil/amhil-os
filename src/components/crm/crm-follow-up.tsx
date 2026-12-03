"use client";

import { useState } from "react";
import { BellRing } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { host } from "@/lib/crm-insights";
import type { CrmLead } from "@/types/database";
import { FollowDots, LeadAvatar } from "./crm-bits";
import { COLD_MAX_FOLLOW_UPS, WARM_MAX_FOLLOW_UPS, type FollowUpGroups, type FollowUpLead } from "@/lib/crm-follow-up";

function Group({
  title,
  subtitle,
  items,
  maxFollowUps,
  pendingId,
  onMarkFollowedUp,
  onOpen,
}: {
  title: string;
  subtitle: string;
  items: FollowUpLead[];
  maxFollowUps: number;
  pendingId: string | null;
  onMarkFollowedUp: (id: string) => void;
  onOpen: (lead: CrmLead) => void;
}) {
  return (
    <section className="overflow-hidden rounded-[18px] border border-line bg-surface shadow-card">
      <header className="flex items-start justify-between gap-3 border-b border-line bg-surface2 px-4 py-3">
        <div>
          <h3 className="text-[13.5px] font-semibold">{title}</h3>
          <p className="text-[12px] text-t5">{subtitle}</p>
        </div>
        <span className="rounded-full bg-surface3 px-2 py-0.5 text-[12px] font-semibold tabular-nums text-t4">{items.length}</span>
      </header>
      {items.length === 0 ? (
        <p className="px-4 py-8 text-center text-[13px] text-t6">Nothing to follow up here.</p>
      ) : (
        <ul className="px-3 sm:px-4">
          {items.map(({ lead, daysWaiting }) => (
            <li key={lead.id} className="flex items-center gap-3 border-b border-line2 py-2.5 last:border-b-0">
              <LeadAvatar name={lead.name} stage={lead.status} />
              <button type="button" onClick={() => onOpen(lead)} className="min-w-0 flex-1 text-left">
                <span className="block truncate text-[13.5px] font-medium hover:underline">{lead.name}</span>
                <span className="block truncate text-[12px] text-t5">{[host(lead.website_url), lead.contact].filter(Boolean).join(" · ") || "No contact details"}</span>
                <span className="flex items-center gap-2 text-[11.5px] text-t6">
                  <span className={daysWaiting >= 7 ? "font-semibold text-amber" : undefined}>Waiting {daysWaiting} days</span>
                  <FollowDots lead={lead} /> follow-up {lead.follow_up_count + 1} of {maxFollowUps}
                </span>
              </button>
              <button
                type="button"
                disabled={pendingId === lead.id}
                onClick={() => onMarkFollowedUp(lead.id)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-[10px] border border-line3 px-2.5 py-1.5 text-[12.5px] font-semibold transition-colors hover:bg-surface2 disabled:opacity-50"
              >
                <BellRing size={13} aria-hidden="true" /> Followed up
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function CrmFollowUp({
  groups,
  onMarkFollowedUp,
  onOpen,
}: {
  groups: FollowUpGroups;
  onMarkFollowedUp: (id: string) => Promise<void>;
  onOpen: (lead: CrmLead) => void;
}) {
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handle(id: string) {
    setPendingId(id);
    setError(null);
    try {
      await onMarkFollowedUp(id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setPendingId(null);
    }
  }

  if (groups.cold.length === 0 && groups.warm.length === 0) {
    return (
      <EmptyState
        icon={BellRing}
        title="Nothing needs a follow-up"
        description="Contacted and Mockup sent leads show up here 3 days after entering that status; Mockup sent leads again a week after the first follow-up."
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {error && <p role="alert" className="text-[13px] text-red">{error}</p>}
      <div className="grid grid-cols-1 gap-3 @3xl:gap-4 @4xl:grid-cols-2">
        <Group
          title="Contacted: one follow-up"
          subtitle="No answer 3+ days after you reached out"
          items={groups.cold}
          maxFollowUps={COLD_MAX_FOLLOW_UPS}
          pendingId={pendingId}
          onMarkFollowedUp={handle}
          onOpen={onOpen}
        />
        <Group
          title="Mockup sent: up to two follow-ups"
          subtitle="3+ days after the mockup, then 7+ days after the first nudge"
          items={groups.warm}
          maxFollowUps={WARM_MAX_FOLLOW_UPS}
          pendingId={pendingId}
          onMarkFollowedUp={handle}
          onOpen={onOpen}
        />
      </div>
    </div>
  );
}
