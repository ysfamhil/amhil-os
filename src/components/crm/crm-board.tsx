"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { Plus, Handshake, Upload, Trash2, Columns3, List, BellRing } from "lucide-react";
import clsx from "clsx";
import { CrmKanban } from "@/components/crm/crm-kanban";
import { CrmList } from "@/components/crm/crm-list";
import { CrmLeadFormModal } from "@/components/crm/crm-lead-form-modal";
import { CrmLeadPanel } from "@/components/crm/crm-lead-panel";
import { CrmOverview } from "@/components/crm/crm-overview";
import { ImportLeadsModal } from "@/components/crm/import-leads-modal";
import { CrmFollowUp } from "@/components/crm/crm-follow-up";
import { fromCSV } from "@/lib/csv";
import { getFollowUpGroups } from "@/lib/crm-follow-up";
import { nextStage } from "@/lib/crm-insights";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { deleteCrmLead, deleteCrmLeads, markCrmLeadFollowedUp, setCrmLeadStatus } from "@/lib/actions/crm-leads";
import type { CrmLead, CrmLeadStatus } from "@/types/database";

const primaryButton = "inline-flex h-9 items-center gap-1.5 rounded-[11px] bg-accent px-3 text-[13px] font-semibold text-on-accent shadow-card transition-opacity hover:opacity-90";
const secondaryButton = "inline-flex h-9 items-center gap-1.5 rounded-[11px] border border-line3 bg-surface px-3 text-[13px] font-semibold transition-colors hover:bg-surface2";

export function CrmBoard({ leads, today }: { leads: CrmLead[]; today: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const viewParam = searchParams.get("view");
  const view = viewParam === "table" || viewParam === "followup" ? viewParam : "kanban";
  const statusFilter = searchParams.get("status") ?? "all";

  const [modalOpen, setModalOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<CrmLead | null>(null);
  const [deletingLead, setDeletingLead] = useState<CrmLead | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importRows, setImportRows] = useState<Record<string, string>[]>([]);
  const [importOpen, setImportOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleImportFile(file: File) {
    const text = await file.text();
    setImportRows(fromCSV(text));
    setImportOpen(true);
  }

  function updateParams(patch: Record<string, string | null>) {
    const params = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(patch)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    const qs = params.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  function openNew() {
    setEditingLead(null);
    setModalOpen(true);
  }

  async function guarded(fn: () => Promise<void>) {
    setError(null);
    try {
      await fn();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save that change.");
    }
  }

  const changeStatus = (lead: CrmLead, status: CrmLeadStatus) => guarded(() => setCrmLeadStatus(lead.id, status));
  const followedUp = (lead: CrmLead) => guarded(() => markCrmLeadFollowedUp(lead.id));
  const advance = async (lead: CrmLead) => {
    const next = nextStage(lead.status);
    if (next) await changeStatus(lead, next);
  };
  const closePanel = useCallback(() => setOpenId(null), []);

  const followUpGroups = getFollowUpGroups(leads, today);
  const followUpCount = followUpGroups.cold.length + followUpGroups.warm.length;
  const selectedLeadIds = leads.filter((l) => selectedIds.has(l.id)).map((l) => l.id);
  const openLead = openId ? leads.find((l) => l.id === openId) ?? null : null;

  function setSelected(ids: string[], on: boolean) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const id of ids) {
        if (on) next.add(id);
        else next.delete(id);
      }
      return next;
    });
  }

  return (
    <>
      {leads.length > 0 && (
        <CrmOverview
          leads={leads}
          today={today}
          followUpsDue={followUpCount}
          onOpenFollowUps={() => updateParams({ view: "followup", status: null })}
          onOpenLead={(l) => setOpenId(l.id)}
          onAdvance={advance}
          onShowQuiet={() => updateParams({ view: "table", status: "quiet" })}
          onPick={(stage) => updateParams({ view: "table", status: stage })}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="View" className="flex rounded-[12px] border border-line3 bg-surface p-[3px]">
          {(
            [
              { key: "kanban", label: "Board", icon: Columns3 },
              { key: "table", label: "List", icon: List },
              { key: "followup", label: "Follow-ups", icon: BellRing },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={view === tab.key}
              onClick={() => updateParams({ view: tab.key === "kanban" ? null : tab.key })}
              className={clsx("inline-flex items-center gap-1.5 rounded-[9px] px-3 py-1.5 text-[13px] font-semibold transition-colors", view === tab.key ? "bg-foreground text-background" : "text-t4 hover:text-foreground")}
            >
              <tab.icon size={14} aria-hidden="true" />
              {tab.label}
              {tab.key === "followup" && followUpCount > 0 && <span className={clsx("rounded-full px-1.5 text-[11px] tabular-nums", view === tab.key ? "bg-background/20" : "bg-[color-mix(in_srgb,var(--amber)_18%,transparent)] text-amber")}>{followUpCount}</span>}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => fileInputRef.current?.click()} className={secondaryButton}>
            <Upload size={15} aria-hidden="true" /> Import
          </button>
          <button type="button" onClick={openNew} className={primaryButton}>
            <Plus size={15} aria-hidden="true" /> Add lead
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleImportFile(file);
              e.target.value = "";
            }}
          />
        </div>
      </div>

      {error && (
        <p role="alert" className="text-[13px] text-red">
          {error}
        </p>
      )}

      {view !== "followup" && selectedLeadIds.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-[12px] border border-line3 bg-surface px-3 py-2 text-[13px] shadow-card">
          <span className="font-semibold">{selectedLeadIds.length} selected</span>
          <button type="button" onClick={() => setBulkDeleteOpen(true)} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-semibold text-red hover:bg-r13">
            <Trash2 size={14} />
            Delete selected
          </button>
          <button type="button" onClick={() => setSelectedIds(new Set())} className="text-t5 hover:text-t2">
            Clear
          </button>
        </div>
      )}

      {leads.length === 0 ? (
        <EmptyState
          icon={Handshake}
          title="No leads yet"
          description="Add a prospect, or import a CSV of businesses you want to reach. Your daily outreach plan appears here once you have some."
          action={
            <button type="button" onClick={openNew} className={primaryButton}>
              <Plus size={15} aria-hidden="true" /> Add lead
            </button>
          }
        />
      ) : view === "followup" ? (
        <CrmFollowUp groups={followUpGroups} onMarkFollowedUp={(id) => guarded(() => markCrmLeadFollowedUp(id))} onOpen={(l) => setOpenId(l.id)} />
      ) : view === "kanban" ? (
        <CrmKanban leads={leads} today={today} onOpen={(l) => setOpenId(l.id)} onStatusChange={changeStatus} onFollowedUp={followedUp} selectedIds={selectedIds} onToggleSelect={(id) => setSelected([id], !selectedIds.has(id))} />
      ) : (
        <CrmList
          leads={leads}
          today={today}
          filter={statusFilter}
          onFilter={(key) => updateParams({ status: key === "all" ? null : key })}
          onOpen={(l) => setOpenId(l.id)}
          onStatusChange={changeStatus}
          selectedIds={selectedIds}
          onSetSelected={setSelected}
        />
      )}

      {openLead && (
        <CrmLeadPanel
          lead={openLead}
          today={today}
          onClose={closePanel}
          onStatus={changeStatus}
          onFollowedUp={followedUp}
          onEdit={(l) => {
            setEditingLead(l);
            setModalOpen(true);
          }}
          onDelete={setDeletingLead}
        />
      )}

      <CrmLeadFormModal key={editingLead?.id ?? "new"} open={modalOpen} onClose={() => setModalOpen(false)} lead={editingLead} />

      <ImportLeadsModal open={importOpen} onClose={() => setImportOpen(false)} rows={importRows} />

      <ConfirmDialog
        open={bulkDeleteOpen}
        onClose={() => setBulkDeleteOpen(false)}
        title="Delete selected leads"
        description={`Delete ${selectedLeadIds.length} selected ${selectedLeadIds.length === 1 ? "lead" : "leads"}? This can't be undone.`}
        confirmLabel="Delete"
        onConfirm={async () => {
          await deleteCrmLeads(selectedLeadIds);
          setSelectedIds(new Set());
          router.refresh();
        }}
      />

      <ConfirmDialog
        open={Boolean(deletingLead)}
        onClose={() => setDeletingLead(null)}
        title="Delete lead"
        description={`Delete "${deletingLead?.name}"? This can't be undone.`}
        onConfirm={async () => {
          if (deletingLead) {
            await deleteCrmLead(deletingLead.id);
            setOpenId(null);
            router.refresh();
          }
        }}
      />
    </>
  );
}
