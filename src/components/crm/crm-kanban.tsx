"use client";

import { useState } from "react";
import clsx from "clsx";
import { ArrowRight, BellRing } from "lucide-react";
import { MAX_FOLLOW_UPS, STAGES, host, nextStage } from "@/lib/crm-insights";
import { financeMotion as styles, order } from "@/components/finance/finance-visuals";
import type { CrmLead, CrmLeadStatus } from "@/types/database";
import { CopyButton, FollowDots, LeadAvatar, NEXT_LABEL, STAGE_COLOR, StageAge } from "./crm-bits";

/** Lanes per stage. Drag a card to move it; the buttons on a card do the next step without opening it. */
export function CrmKanban({
  leads,
  today,
  onOpen,
  onStatusChange,
  onFollowedUp,
  selectedIds,
  onToggleSelect,
}: {
  leads: CrmLead[];
  today: string;
  onOpen: (lead: CrmLead) => void;
  onStatusChange: (lead: CrmLead, status: CrmLeadStatus) => Promise<void>;
  onFollowedUp: (lead: CrmLead) => Promise<void>;
  selectedIds: Set<string>;
  onToggleSelect: (id: string) => void;
}) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<CrmLeadStatus | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function run(id: string, fn: () => Promise<void>) {
    setBusy(id);
    try {
      await fn();
    } finally {
      setBusy(null);
    }
  }

  function handleDrop(e: React.DragEvent, column: CrmLeadStatus) {
    e.preventDefault();
    setDragOverColumn(null);
    const leadId = e.dataTransfer.getData("text/plain");
    const lead = leads.find((l) => l.id === leadId);
    if (lead && lead.status !== column) run(lead.id, () => onStatusChange(lead, column));
    setDraggingId(null);
  }

  let index = 0;
  return (
    <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-2">
      {STAGES.map((column) => {
        const columnLeads = leads.filter((l) => l.status === column).sort((a, b) => a.status_changed_at.localeCompare(b.status_changed_at));
        return (
          <section
            key={column}
            aria-label={column}
            className={clsx("flex w-[264px] shrink-0 flex-col rounded-[16px] border p-2 transition-colors", dragOverColumn === column ? "border-[var(--domain-crm)] bg-a05" : "border-line bg-surface2/60")}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOverColumn(column);
            }}
            onDragLeave={() => setDragOverColumn((c) => (c === column ? null : c))}
            onDrop={(e) => handleDrop(e, column)}
          >
            <h3 className="mb-2 flex items-center justify-between px-1.5 pt-1">
              <span className="flex items-center gap-1.5 text-[12.5px] font-semibold">
                <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ backgroundColor: STAGE_COLOR[column] }} />
                {column}
              </span>
              <span className="rounded-full bg-surface3 px-1.5 text-[11px] font-semibold tabular-nums text-t5">{columnLeads.length}</span>
            </h3>
            <div className="flex min-h-[64px] flex-col gap-2">
              {columnLeads.map((lead) => {
                const next = nextStage(lead.status);
                const max = MAX_FOLLOW_UPS[lead.status];
                const canFollow = max !== undefined && lead.follow_up_count < max;
                const site = host(lead.website_url);
                return (
                  <article
                    key={lead.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", lead.id);
                      setDraggingId(lead.id);
                    }}
                    onDragEnd={() => setDraggingId(null)}
                    style={order(index++)}
                    className={clsx(
                      styles.appear,
                      "group cursor-grab rounded-[13px] border bg-surface p-2.5 shadow-card transition-[border-color,opacity] active:cursor-grabbing",
                      draggingId === lead.id && "opacity-40",
                      busy === lead.id && "opacity-60",
                      selectedIds.has(lead.id) ? "border-[var(--domain-crm)]" : "border-line hover:border-line4"
                    )}
                  >
                    <div className="flex items-start gap-2.5">
                      <LeadAvatar name={lead.name} stage={lead.status} size={30} />
                      <button type="button" onClick={() => onOpen(lead)} className="min-w-0 flex-1 text-left">
                        <span className="block truncate text-[13.5px] font-semibold hover:underline">{lead.name}</span>
                        <span className="block truncate text-[11.5px] text-t5">{site ?? lead.contact ?? "No website"}</span>
                      </button>
                      <input
                        type="checkbox"
                        checked={selectedIds.has(lead.id)}
                        onChange={() => onToggleSelect(lead.id)}
                        aria-label={`Select ${lead.name}`}
                        className={clsx("mt-0.5 h-3.5 w-3.5 shrink-0 cursor-pointer accent-[var(--domain-crm)] transition-opacity", !selectedIds.has(lead.id) && "lg:opacity-0 lg:group-hover:opacity-100 lg:focus:opacity-100")}
                      />
                    </div>
                    <div className="mt-2 flex items-center gap-1.5">
                      <StageAge lead={lead} today={today} />
                      <FollowDots lead={lead} />
                      {lead.contact && site && <CopyButton text={lead.contact} label={`Copy ${lead.name}'s contact`} />}
                      <span className="ml-auto flex gap-1">
                        {canFollow && (
                          <button type="button" disabled={busy === lead.id} onClick={() => run(lead.id, () => onFollowedUp(lead))} title="Log a follow-up" aria-label={`Log a follow-up for ${lead.name}`} className="rounded-[8px] border border-line3 p-1 text-t4 hover:bg-surface2 hover:text-foreground">
                            <BellRing size={13} />
                          </button>
                        )}
                        {next && (
                          <button type="button" disabled={busy === lead.id} onClick={() => run(lead.id, () => onStatusChange(lead, next))} title={NEXT_LABEL[lead.status]} aria-label={`${NEXT_LABEL[lead.status]}: ${lead.name}`} className="inline-flex items-center gap-1 rounded-[8px] border border-line3 px-1.5 py-1 text-[11px] font-semibold text-t3 hover:bg-surface2 hover:text-foreground">
                            {next === "Won" ? "Won" : next === "Contacted" ? "Contacted" : next === "Replied" ? "Replied" : "Mockup"} <ArrowRight size={11} />
                          </button>
                        )}
                      </span>
                    </div>
                  </article>
                );
              })}
              {columnLeads.length === 0 && <p className="rounded-[12px] border border-dashed border-line3 py-5 text-center text-[11.5px] text-t6">Drop a lead here</p>}
            </div>
          </section>
        );
      })}
    </div>
  );
}
