import type { AdminStatus } from "@/lib/admin-metrics";

export type AccountAction = "approve" | "reject" | "suspend" | "reinstate";

/** The actions an account's status allows: the same four workflows the Accounts table always had. */
export function actionsFor(status: AdminStatus): AccountAction[] {
  return status === "pending" ? ["approve", "reject"] : status === "approved" ? ["suspend"] : ["reinstate"];
}

export const ACTION_LABEL: Record<AccountAction, string> = { approve: "Approve", reject: "Reject", suspend: "Suspend", reinstate: "Reinstate" };
