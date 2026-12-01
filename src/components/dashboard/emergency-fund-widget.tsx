import { Panel, PanelLink, money } from "./panel";
import type { DashboardData } from "@/lib/dashboard";

export function EmergencyFundWidget({ data, className }: { data: DashboardData; className?: string }) {
  const { targetAmount, balance } = data.emergencyFund;
  const progress = targetAmount > 0 ? Math.min(100, (balance / targetAmount) * 100) : 0;
  const goalReached = targetAmount > 0 && balance >= targetAmount;
  const remaining = Math.max(0, targetAmount - balance);

  return (
    <Panel id="fund" title="Emergency fund" className={className} actions={<PanelLink href="/app/finance?tab=funds">Manage</PanelLink>}>
      {targetAmount === 0 && balance === 0 ? (
        <p className="rounded-[12px] bg-surface2 p-4 text-[13.5px] text-t5">No emergency fund yet. Set a target under Manage.</p>
      ) : (
        <>
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-[26px] font-semibold tabular-nums tracking-[-0.02em]">{money(balance)} MAD</span>
            <span className="text-[13px] text-t5">of {money(targetAmount)} MAD</span>
          </p>
          <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-track">
            <div className="h-full rounded-full" style={{ width: `${progress}%`, backgroundColor: "var(--accent-solid)" }} />
          </div>
          <p className="mt-2 text-[12.5px] text-t5">
            {targetAmount === 0 ? "No target set." : goalReached ? "Goal reached." : `${Math.round(progress)}% funded · ${money(remaining)} MAD to go`}
          </p>
          <p className="mt-2 text-[12.5px] text-t6">Don&apos;t touch it unless it&apos;s genuinely an emergency.</p>
        </>
      )}
    </Panel>
  );
}
