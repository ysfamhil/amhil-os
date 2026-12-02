"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Loader2, Trash2 } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { outlineButton } from "@/components/dashboard/panel";
import { resetAllData } from "@/lib/actions/reset";
import { tableLabel } from "@/lib/workspace-tables";
import { dangerButton, settingsInput } from "./settings-ui";

const PHRASE = "DELETE";

/**
 * Reset the workspace. The reset itself is unchanged: resetAllData() → requireApprovedSession() →
 * reset_workspace_data() in the database, with all its checks. The dialog now also asks for DELETE to be typed.
 */
export function DangerZone({ total, partial }: { total: number; partial: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [removed, setRemoved] = useState<Record<string, number> | null>(null);
  const ready = typed === PHRASE && !pending;

  function close() {
    if (pending) return;
    setOpen(false);
    setTyped("");
    setError(null);
  }

  async function reset() {
    if (!ready) return;
    setError(null);
    setRemoved(null);
    setPending(true);
    try {
      const result = await resetAllData();
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setRemoved(result.removed);
      setOpen(false);
      setTyped("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The reset request failed. Check the workspace before retrying.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-1 flex-col gap-3">
      <div className="flex items-start gap-3 rounded-[14px] border border-[color-mix(in_srgb,var(--red)_30%,transparent)] bg-r13 p-3.5">
        <AlertTriangle size={18} className="mt-0.5 shrink-0 text-red" aria-hidden="true" />
        <div className="min-w-0 text-[13px] leading-relaxed text-t3">
          <p className="font-semibold text-foreground">Reset all workspace data</p>
          <p>
            Permanently deletes {partial ? "at least " : ""}<b className="font-semibold text-foreground">{total} records</b> in all 24 workspace tables: planning,
            habits, time, learning, notes, journal, money, clients, CRM and activity. Your sign-in and profile stay.
            It can&apos;t be undone. <a href="#full-backup" className="font-semibold text-foreground underline underline-offset-2">Download a full backup first</a>.
          </p>
        </div>
      </div>

      <div className="mt-auto">
        <button type="button" onClick={() => setOpen(true)} disabled={total === 0 && !partial} className={dangerButton}>
          <Trash2 size={15} /> Reset all data
        </button>
        {total === 0 && !partial && <span className="ml-3 text-[12.5px] text-t6">Your workspace is already empty.</span>}
      </div>

      {removed && (
        <div className="text-[13px] text-t4">
          <p role="status">Deleted {Object.values(removed).reduce((t, n) => t + n, 0)} workspace records.</p>
          <details className="mt-1">
            <summary className="cursor-pointer">What was deleted</summary>
            <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-3">
              {Object.entries(removed).map(([table, count]) => (
                <li key={table}>{count} {tableLabel(table).toLowerCase()}</li>
              ))}
            </ul>
          </details>
        </div>
      )}

      <Modal open={open} onClose={close} title="Delete everything?" size="sm">
        <div className="flex flex-col gap-3 text-[13.5px] text-t3">
          <p>
            This permanently clears all 24 workspace tables for your account ({partial ? "at least " : ""}{total} records), including journal history, CRM leads and
            funds. Your login and profile stay intact.
          </p>
          <label htmlFor="reset-confirm" className="text-[13px] font-medium text-foreground">
            Type <span className="rounded-[6px] bg-surface3 px-1.5 py-0.5 font-mono text-[12px]">{PHRASE}</span> to confirm
          </label>
          <input
            id="reset-confirm"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            onKeyDown={(e) => e.key === "Enter" && void reset()}
            className={settingsInput}
          />
          {error && <p role="alert" className="text-[13px] text-red">{error}</p>}
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={close} disabled={pending} className={outlineButton}>Cancel</button>
          <button type="button" onClick={() => void reset()} disabled={!ready} className={dangerButton}>
            {pending ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />} Delete everything
          </button>
        </div>
      </Modal>
    </div>
  );
}
