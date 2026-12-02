"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, LogOut, MonitorSmartphone } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { createClient } from "@/lib/supabase/client";
import { dangerButton } from "./settings-ui";
import { outlineButton } from "@/components/dashboard/panel";

/**
 * Sign out here, or everywhere. "Everywhere" is Supabase's global sign-out (signOut({ scope: "global" })): it
 * ends every session of this account. This app checks the session with Supabase on each page load, so other
 * devices are signed out on their next load; an open, idle tab notices within an hour at most.
 */
export function SessionCard() {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState<"local" | "global" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function signOut(scope: "local" | "global") {
    setError(null);
    setPending(scope);
    const { error: err } = await createClient().auth.signOut({ scope });
    if (err) {
      setError(err.message);
      setPending(null);
      return;
    }
    router.push("/app/login");
    router.refresh();
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex items-start gap-3 rounded-[14px] border border-line bg-surface2 p-3.5">
        <LogOut size={18} className="mt-0.5 shrink-0 text-t4" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] font-semibold">This device</p>
          <p className="text-[12.5px] text-t5">Ends the session in this browser only.</p>
        </div>
        <button type="button" onClick={() => void signOut("local")} disabled={pending !== null} className={outlineButton}>
          {pending === "local" ? <Loader2 size={14} className="animate-spin" /> : <LogOut size={14} />} Sign out
        </button>
      </div>

      <div className="flex items-start gap-3 rounded-[14px] border border-[color-mix(in_srgb,var(--red)_25%,transparent)] bg-r13/40 p-3.5">
        <MonitorSmartphone size={18} className="mt-0.5 shrink-0 text-red" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] font-semibold">All devices</p>
          <p className="text-[12.5px] text-t5">Phones, other browsers and this one. Use it if you lost a device or signed in somewhere shared.</p>
        </div>
      </div>
      <div className="mt-auto">
        <button type="button" onClick={() => setConfirming(true)} disabled={pending !== null} className={dangerButton}>
          <MonitorSmartphone size={15} /> Sign out of all devices
        </button>
      </div>
      {error && <p role="alert" className="text-[13px] text-red">{error}</p>}

      <Modal open={confirming} onClose={() => setConfirming(false)} title="Sign out of all devices?" size="sm">
        <div className="flex flex-col gap-3 text-[13.5px] text-t3">
          <p>This ends every session of your account:</p>
          <ul className="flex list-disc flex-col gap-1 pl-5">
            <li>You are signed out here right away and taken to the sign-in screen.</li>
            <li>Other phones and browsers are signed out the next time they open a page (an idle open tab within an hour at most).</li>
            <li>Nothing in your workspace changes. Sign in again with your password to continue.</li>
          </ul>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={() => setConfirming(false)} className={outlineButton}>Cancel</button>
          <button type="button" onClick={() => void signOut("global")} disabled={pending !== null} className={dangerButton}>
            {pending === "global" && <Loader2 size={15} className="animate-spin" />} Sign out everywhere
          </button>
        </div>
      </Modal>
    </div>
  );
}
