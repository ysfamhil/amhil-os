import clsx from "clsx";
import { Activity, AlertTriangle, CheckCircle2, CircleHelp, XCircle } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { runHealthChecks, type HealthCheck } from "@/lib/queries/admin";
import { Panel } from "@/components/dashboard/panel";
import { AdminBody, AdminHeader, AdminPage, AdminRow, StatTile, fillPanel, formatDateTime, order } from "@/components/admin/admin-ui";
import styles from "@/components/admin/admin.module.css";
import { RefreshButton } from "@/components/admin/refresh-button";

const STATE = {
  ok: { icon: CheckCircle2, label: "OK", className: "text-green" },
  warning: { icon: AlertTriangle, label: "Check", className: "text-amber" },
  error: { icon: XCircle, label: "Failing", className: "text-red" },
  unknown: { icon: CircleHelp, label: "Not available", className: "text-t6" },
} satisfies Record<HealthCheck["state"], unknown>;

export default async function AdminHealthPage() {
  const { supabase } = await requireAdmin();
  const { checks, status, timings } = await runHealthChecks(supabase);
  const failing = checks.filter((c) => c.state === "error").length;
  const warnings = checks.filter((c) => c.state === "warning").length;
  const deployment = [
    ["Environment", process.env.VERCEL_ENV ?? "local"],
    ["Version", process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "not deployed"],
    ["Region", process.env.VERCEL_REGION ?? "—"],
  ];

  return (
    <AdminPage>
      <AdminHeader
        icon={Activity}
        title="System health"
        description="Checks this server can run safely, right now. Nothing is written."
        actions={<RefreshButton />}
      />
      <AdminBody>
        <div className="grid grid-cols-2 gap-2.5 @xl:grid-cols-4 @3xl:gap-4">
          <StatTile index={0} live label="Checks passing" value={`${checks.filter((c) => c.state === "ok").length} of ${checks.length}`} tone={failing ? "danger" : warnings ? "warning" : "good"} />
          <StatTile index={1} live label="Database response" value={timings.databaseMs ?? "—"} note="milliseconds, this request" />
          <StatTile index={2} live label="Auth response" value={timings.authMs ?? "—"} note="milliseconds, this request" />
          <StatTile
            index={3}
            label="Emails waiting"
            value={status.available && status.data.event_log ? status.data.email_waiting ?? 0 : "—"}
            tone={status.available && (status.data.email_failed ?? 0) > 0 ? "warning" : "neutral"}
            note={status.available && status.data.event_log ? `${status.data.email_failed ?? 0} failed` : "No email queue here"}
          />
        </div>

        <AdminRow columns="@4xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]" fill>
        <Panel
          className={fillPanel}
          id="checks"
          title={failing ? `${failing} failing` : warnings ? `${warnings} to check` : "Everything checked is working"}
          subtitle={`Checked ${formatDateTime(status.available ? status.data.checked_at : new Date().toISOString())}`}
        >
          <ul>
            {checks.map((c, i) => {
              const s = STATE[c.state];
              const Icon = s.icon;
              return (
                <li key={c.name} className={clsx(styles.rise, "flex items-start gap-3 border-b border-line2 py-3 last:border-b-0")} style={order(i + 2)}>
                  <Icon size={18} className={clsx("mt-0.5 shrink-0", s.className)} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                      <span className="text-[13.5px] font-medium">{c.name}</span>
                      <span className={clsx("text-[12px] font-semibold", s.className)}>{s.label}</span>
                    </span>
                    <span className="block text-[12.5px] text-t5 [overflow-wrap:anywhere]">{c.detail}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </Panel>

        <Panel className={fillPanel} id="deployment" title="This deployment">
          <dl>
            {deployment.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 border-b border-line2 py-2.5 text-[13px] last:border-b-0">
                <dt className="text-t5">{k}</dt>
                <dd className="font-mono text-[12.5px]">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-auto pt-3 text-[12px] text-t6">Uptime, error rates and logs are in the Vercel and Supabase dashboards; this page does not watch them.</p>
        </Panel>
        </AdminRow>
      </AdminBody>
    </AdminPage>
  );
}
