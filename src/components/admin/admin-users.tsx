"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Copy, Download, Eye, MoreHorizontal, Search, ShieldOff, UserCheck, UserX, Users } from "lucide-react";
import { Menu, MenuDivider, MenuItem } from "@/components/ui/menu";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { outlineButton } from "@/components/dashboard/panel";
import { approveUser, reinstateUser, rejectUser, suspendUser } from "@/lib/actions/admin";
import { filterUsers, sortUsers, usersCsv, type AdminRole, type AdminStatus, type AdminUser, type SortKey } from "@/lib/admin-metrics";
import type { AdminAccountEvent } from "@/types/database";
import { RoleBadge, StatusBadge, Unavailable, UserAvatar, When, formatDate, order } from "./admin-ui";
import styles from "./admin.module.css";
import { AdminUserDrawer } from "./admin-user-drawer";
import { ACTION_LABEL, actionsFor, type AccountAction } from "./account-actions";

const PAGE_SIZE = 20;

const SERVER_ACTION: Record<AccountAction, (id: string) => Promise<void>> = {
  approve: approveUser,
  reject: rejectUser,
  suspend: suspendUser,
  reinstate: reinstateUser,
};

/** Rewrites the address without a navigation, so a filtered list or an open drawer can be shared or reloaded. */
function syncAddress(status: AdminStatus | "all", userId: string | null) {
  const params = new URLSearchParams();
  if (status !== "all") params.set("status", status);
  if (userId) params.set("user", userId);
  const query = params.toString();
  window.history.replaceState(null, "", `/app/admin/users${query ? `?${query}` : ""}`);
}

const selectClass =
  "h-9 rounded-[10px] border border-line3 bg-surface px-2.5 text-[13px] font-medium text-t2 outline-none focus-visible:border-[var(--accent-ink)]";

export function AdminUsers({
  users,
  events,
  eventLog,
  insightsNote,
  currentUserId,
  initialStatus,
  initialUserId,
}: {
  users: AdminUser[];
  events: AdminAccountEvent[];
  eventLog: boolean;
  insightsNote: string | null;
  currentUserId: string;
  initialStatus: AdminStatus | "all";
  initialUserId: string | null;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<AdminStatus | "all">(initialStatus);
  const [role, setRole] = useState<AdminRole | "all">("all");
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "registered", dir: "desc" });
  const [page, setPage] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(initialUserId);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<{ user: AdminUser; action: "reject" | "suspend" } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const rows = useMemo(() => sortUsers(filterUsers(users, query, status, role), sort.key, sort.dir), [users, query, status, role, sort]);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const shown = rows.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE);
  const selected = users.find((u) => u.id === selectedId) ?? null;

  function open(id: string | null) {
    setSelectedId(id);
    syncAddress(status, id);
  }

  async function execute(user: AdminUser, action: AccountAction) {
    setError(null);
    setPendingId(user.id);
    try {
      await SERVER_ACTION[action](user.id);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setPendingId(null);
    }
  }

  /** Reject and suspend take effect at once for the other person, so they are confirmed first. */
  function act(user: AdminUser, action: AccountAction) {
    if (action === "reject" || action === "suspend") setConfirming({ user, action });
    else void execute(user, action);
  }

  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      window.setTimeout(() => setCopied(null), 1600);
    } catch {
      setError("Copying isn't allowed in this browser");
    }
  }

  function exportCsv() {
    const blob = new Blob([usersCsv(rows)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `amhil-os-users-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function toggleSort(key: SortKey) {
    setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "name" || key === "status" ? "asc" : "desc" }));
    setPage(0);
  }

  const sortHeader = (k: SortKey, children: string, className?: string) => (
    <th scope="col" aria-sort={sort.key === k ? (sort.dir === "asc" ? "ascending" : "descending") : "none"} className={clsx("px-3 py-2.5 font-semibold", className)}>
      <button type="button" onClick={() => toggleSort(k)} className="inline-flex items-center gap-1 uppercase tracking-[0.07em] hover:text-foreground">
        {children}
        {sort.key === k && (sort.dir === "asc" ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
      </button>
    </th>
  );

  const rowMenu = (u: AdminUser) => (
    <Menu
      floating
      align="right"
      trigger={({ toggle, open: isOpen }) => (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggle();
          }}
          aria-label={`Actions for ${u.email ?? u.fullName ?? "this account"}`}
          aria-expanded={isOpen}
          disabled={pendingId === u.id}
          className="flex h-8 w-8 items-center justify-center rounded-[9px] text-t5 hover:bg-surface2 hover:text-foreground disabled:opacity-50"
        >
          <MoreHorizontal size={17} />
        </button>
      )}
    >
      {(close) => (
        <>
          <MenuItem icon={<Eye size={14} />} onClick={() => { close(); open(u.id); }}>View details</MenuItem>
          {u.id !== currentUserId && (
            <>
              <MenuDivider />
              {actionsFor(u.status).map((a) => (
                <MenuItem
                  key={a}
                  danger={a === "reject" || a === "suspend"}
                  icon={a === "approve" || a === "reinstate" ? <UserCheck size={14} /> : a === "reject" ? <UserX size={14} /> : <ShieldOff size={14} />}
                  onClick={() => { close(); act(u, a); }}
                >
                  {ACTION_LABEL[a]}
                </MenuItem>
              ))}
            </>
          )}
          <MenuDivider />
          {u.email && <MenuItem icon={<Copy size={14} />} onClick={() => { close(); void copy(u.email!, "Email"); }}>Copy email</MenuItem>}
          <MenuItem icon={<Copy size={14} />} onClick={() => { close(); void copy(u.id, "User ID"); }}>Copy user ID</MenuItem>
        </>
      )}
    </Menu>
  );

  const verified = (u: AdminUser) =>
    u.insight === null ? <span className="text-t7">—</span> : u.insight.emailConfirmedAt ? <span className="text-green">Verified</span> : <span className="text-amber">Not verified</span>;

  return (
    <>
      {insightsNote && <Unavailable>Sign-in, verification and usage columns are empty: {insightsNote}</Unavailable>}

      {/* On desktop the list card runs to the bottom of the screen, with the page controls at its foot. */}
      <div className="flex flex-col rounded-[18px] border border-line bg-surface shadow-card lg:flex-1">
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
          <label className="relative min-w-[200px] flex-1">
            <span className="sr-only">Search by name or email</span>
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-t6" aria-hidden="true" />
            <input
              type="search"
              value={query}
              onChange={(e) => { setQuery(e.target.value); setPage(0); }}
              placeholder="Search name or email"
              className="h-9 w-full rounded-[10px] border border-line3 bg-background pl-9 pr-3 text-[13px] outline-none placeholder:text-t7 focus-visible:border-[var(--accent-ink)]"
            />
          </label>
          <label>
            <span className="sr-only">Status</span>
            <select value={status} onChange={(e) => { const s = e.target.value as AdminStatus | "all"; setStatus(s); setPage(0); syncAddress(s, selectedId); }} className={selectClass}>
              <option value="all">All statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="suspended">Suspended</option>
            </select>
          </label>
          <label>
            <span className="sr-only">Role</span>
            <select value={role} onChange={(e) => { setRole(e.target.value as AdminRole | "all"); setPage(0); }} className={selectClass}>
              <option value="all">All roles</option>
              <option value="user">Users</option>
              <option value="admin">Admins</option>
            </select>
          </label>
          <label className="md:hidden">
            <span className="sr-only">Sort</span>
            <select value={`${sort.key}:${sort.dir}`} onChange={(e) => { const [key, dir] = e.target.value.split(":"); setSort({ key: key as SortKey, dir: dir as "asc" | "desc" }); setPage(0); }} className={selectClass}>
              <option value="registered:desc">Newest first</option>
              <option value="registered:asc">Oldest first</option>
              <option value="name:asc">Name A–Z</option>
              <option value="lastSignIn:desc">Last sign-in</option>
              <option value="lastActivity:desc">Last activity</option>
              <option value="status:asc">Status</option>
            </select>
          </label>
          <button type="button" onClick={exportCsv} disabled={rows.length === 0} className={clsx(outlineButton, "min-h-9 disabled:opacity-50")}>
            <Download size={14} /> Export CSV
          </button>
        </div>

        {(error || copied) && (
          <p role={error ? "alert" : "status"} className={clsx("border-b border-line px-4 py-2 text-[12.5px]", error ? "text-red" : "text-t4")}>
            {error ?? `${copied} copied`}
          </p>
        )}

        {users.length === 0 ? (
          <div className="p-4">
            <EmptyState icon={Users} title="No users yet" description="Sign-ups will show up here for approval." />
          </div>
        ) : rows.length === 0 ? (
          <p className="px-4 py-10 text-center text-[13.5px] text-t5">No accounts match these filters.</p>
        ) : (
          <>
            {/* Phones and narrow tablets: one card per account. */}
            <ul className="md:hidden">
              {shown.map((u, i) => (
                <li key={u.id} style={order(Math.min(i, 10))} className={clsx(styles.appear, "flex items-start gap-3 border-b border-line2 px-3 py-3 last:border-b-0")}>
                  <button type="button" onClick={() => open(u.id)} className="flex min-w-0 flex-1 items-start gap-3 text-left">
                    <UserAvatar name={u.fullName} email={u.email} avatarUrl={u.avatarUrl} size={36} />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-[14px] font-medium">{u.fullName || "No name"}</span>
                        {u.id === currentUserId && <span className="text-[11.5px] text-t6">(you)</span>}
                      </span>
                      <span className="block truncate text-[12.5px] text-t5">{u.email}</span>
                      <span className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[12px] text-t6">
                        <StatusBadge status={u.status} />
                        <RoleBadge role={u.role} />
                        <span>Joined {formatDate(u.createdAt)}</span>
                      </span>
                    </span>
                  </button>
                  {rowMenu(u)}
                </li>
              ))}
            </ul>

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-[13px]">
                <thead>
                  <tr className="border-b border-line text-[11px] text-t5">
                    {sortHeader("name", "User", "pl-4")}
                    <th scope="col" className="px-3 py-2.5 font-semibold uppercase tracking-[0.07em]">Role</th>
                    {sortHeader("status", "Status")}
                    <th scope="col" className="px-3 py-2.5 font-semibold uppercase tracking-[0.07em]">Email</th>
                    {sortHeader("registered", "Registered")}
                    {sortHeader("lastSignIn", "Last sign-in")}
                    {sortHeader("lastActivity", "Last activity")}
                    <th scope="col" className="w-12 px-3 py-2.5"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((u, i) => (
                    <tr key={u.id} onClick={() => open(u.id)} style={order(Math.min(i, 10))} className={clsx(styles.appear, "cursor-pointer border-b border-line2 last:border-b-0 hover:bg-surface2", u.id === selectedId && "bg-surface2")}>
                      <td className="py-2.5 pl-4 pr-3">
                        <button type="button" onClick={(e) => { e.stopPropagation(); open(u.id); }} className="flex min-w-0 items-center gap-3 text-left">
                          <UserAvatar name={u.fullName} email={u.email} avatarUrl={u.avatarUrl} />
                          <span className="min-w-0">
                            <span className="block max-w-[260px] truncate font-medium">
                              {u.fullName || "No name"} {u.id === currentUserId && <span className="font-normal text-t6">(you)</span>}
                            </span>
                            <span className="block max-w-[260px] truncate text-[12px] text-t6">{u.email}</span>
                          </span>
                        </button>
                      </td>
                      <td className="px-3 py-2.5"><RoleBadge role={u.role} /></td>
                      <td className="px-3 py-2.5"><StatusBadge status={u.status} /></td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-[12.5px]">{verified(u)}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-[12.5px] text-t4">{formatDate(u.createdAt)}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-[12.5px] text-t4">{u.insight ? <When iso={u.insight.lastSignInAt} /> : <span className="text-t7">—</span>}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-[12.5px] text-t4">{u.insight ? <When iso={u.insight.lastActivityAt} empty="None yet" /> : <span className="text-t7">—</span>}</td>
                      <td className="px-3 py-2.5" onClick={(e) => e.stopPropagation()}>{rowMenu(u)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line px-4 py-2.5 text-[12.5px] text-t5">
              <span>
                {current * PAGE_SIZE + 1}–{Math.min(rows.length, (current + 1) * PAGE_SIZE)} of {rows.length}
                {rows.length !== users.length && ` (filtered from ${users.length})`}
              </span>
              <span className="flex items-center gap-1">
                <button type="button" onClick={() => setPage(current - 1)} disabled={current === 0} aria-label="Previous page" className="flex h-8 w-8 items-center justify-center rounded-[9px] hover:bg-surface2 disabled:opacity-40">
                  <ChevronLeft size={16} />
                </button>
                <span className="tabular-nums">Page {current + 1} of {pages}</span>
                <button type="button" onClick={() => setPage(current + 1)} disabled={current >= pages - 1} aria-label="Next page" className="flex h-8 w-8 items-center justify-center rounded-[9px] hover:bg-surface2 disabled:opacity-40">
                  <ChevronRight size={16} />
                </button>
              </span>
            </div>
          </>
        )}
      </div>

      {selected && (
        <AdminUserDrawer
          user={selected}
          users={users}
          events={events.filter((e) => e.user_id === selected.id)}
          eventLog={eventLog}
          isSelf={selected.id === currentUserId}
          pending={pendingId === selected.id}
          onAction={(a) => act(selected, a)}
          onCopy={copy}
          onClose={() => open(null)}
        />
      )}

      <ConfirmDialog
        open={Boolean(confirming)}
        onClose={() => setConfirming(null)}
        title={confirming?.action === "reject" ? "Reject user" : "Suspend user"}
        description={
          confirming?.action === "reject"
            ? `Reject ${confirming?.user.email}? They won't be able to access AMHIL OS.`
            : `Suspend ${confirming?.user.email}? They'll immediately lose access to AMHIL OS.`
        }
        confirmLabel={confirming?.action === "reject" ? "Reject" : "Suspend"}
        onConfirm={async () => {
          if (!confirming) return;
          await execute(confirming.user, confirming.action);
        }}
      />
    </>
  );
}
