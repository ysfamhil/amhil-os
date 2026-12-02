-- AMHIL OS — Admin insights (read-only)
--
-- The Admin section can read every profile (RLS "profiles: admin select all"), but nothing else about other
-- accounts: sign-in and verification live in auth.users, workspace rows are owner-only, and the account
-- event history lives in the private e-mail outbox. These functions give an admin exactly the aggregates the
-- Admin section shows, and nothing more:
--   * no workspace content (titles, notes, amounts) — counts and timestamps only;
--   * no credentials, tokens or e-mail bodies;
--   * every function refuses unless public.is_admin() (approved admin, signed in with a password).
-- Nothing here writes. The app works without this migration: each Admin card that needs it says so.

-- Per-account sign-in, verification and usage counts.
create or replace function public.admin_account_insights()
returns table (
  user_id uuid,
  email_confirmed_at timestamptz,
  last_sign_in_at timestamptz,
  provider text,
  tasks bigint,
  notes bigint,
  goals bigint,
  habits bigint,
  time_entries bigint,
  crm_leads bigint,
  journal_entries bigint,
  last_activity_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;

  return query
  with rows as (
    select t.user_id, 'tasks' as module, greatest(t.created_at, t.updated_at) as at from public.tasks t
    union all select n.user_id, 'notes', greatest(n.created_at, n.updated_at) from public.notes n
    union all select g.user_id, 'goals', greatest(g.created_at, g.updated_at) from public.goals g
    union all select h.user_id, 'habits', greatest(h.created_at, h.updated_at) from public.habits h
    union all select c.user_id, 'habit_check_ins', c.created_at from public.habit_completions c
    union all select e.user_id, 'time_entries', greatest(e.created_at, e.updated_at) from public.time_entries e
    union all select l.user_id, 'crm_leads', greatest(l.created_at, l.updated_at) from public.crm_leads l
    union all select j.user_id, 'journal_entries', greatest(j.created_at, j.updated_at) from public.journal_entries j
  ),
  per_user as (
    select
      r.user_id,
      count(*) filter (where r.module = 'tasks') as tasks,
      count(*) filter (where r.module = 'notes') as notes,
      count(*) filter (where r.module = 'goals') as goals,
      count(*) filter (where r.module = 'habits') as habits,
      count(*) filter (where r.module = 'time_entries') as time_entries,
      count(*) filter (where r.module = 'crm_leads') as crm_leads,
      count(*) filter (where r.module = 'journal_entries') as journal_entries,
      max(r.at) as last_activity_at
    from rows r
    group by r.user_id
  )
  select
    u.id,
    u.email_confirmed_at,
    u.last_sign_in_at,
    coalesce(u.raw_app_meta_data ->> 'provider', 'email'),
    coalesce(p.tasks, 0),
    coalesce(p.notes, 0),
    coalesce(p.goals, 0),
    coalesce(p.habits, 0),
    coalesce(p.time_entries, 0),
    coalesce(p.crm_leads, 0),
    coalesce(p.journal_entries, 0),
    p.last_activity_at
  from auth.users u
  left join per_user p on p.user_id = u.id;
end;
$$;

-- Items created per week and module, and how many accounts created anything each week (module 'any').
-- Weeks start on Monday, in the app's time zone (Africa/Casablanca).
create or replace function public.admin_weekly_usage(p_weeks integer default 12)
returns table (week_start date, module text, items bigint, accounts bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_from timestamptz;
begin
  if not public.is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;

  v_from := (date_trunc('week', now() at time zone 'Africa/Casablanca') - make_interval(weeks => least(greatest(p_weeks, 1), 52) - 1))
            at time zone 'Africa/Casablanca';

  return query
  with created as (
    select t.user_id, 'tasks' as module, t.created_at from public.tasks t where t.created_at >= v_from
    union all select n.user_id, 'notes', n.created_at from public.notes n where n.created_at >= v_from
    union all select g.user_id, 'goals', g.created_at from public.goals g where g.created_at >= v_from
    union all select h.user_id, 'habits', h.created_at from public.habits h where h.created_at >= v_from
    union all select c.user_id, 'habit_check_ins', c.created_at from public.habit_completions c where c.created_at >= v_from
    union all select e.user_id, 'time_entries', e.created_at from public.time_entries e where e.created_at >= v_from
    union all select l.user_id, 'crm_leads', l.created_at from public.crm_leads l where l.created_at >= v_from
    union all select j.user_id, 'journal_entries', j.created_at from public.journal_entries j where j.created_at >= v_from
  ),
  weekly as (
    select date_trunc('week', c.created_at at time zone 'Africa/Casablanca')::date as week_start, c.module, c.user_id
    from created c
  )
  select w.week_start, w.module, count(*), count(distinct w.user_id) from weekly w group by w.week_start, w.module
  union all
  select w.week_start, 'any', count(*), count(distinct w.user_id) from weekly w group by w.week_start;
end;
$$;

-- Account events recorded by the e-mail outbox (registration confirmed, approved, declined, suspended,
-- restored), newest first: what happened, to whom and when, and whether its e-mail went out. No addresses,
-- names or e-mail content. Returns nothing where the outbox is not installed.
create or replace function public.admin_account_events(p_limit integer default 100)
returns table (kind text, user_id uuid, created_at timestamptz, sent boolean, failed boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if to_regclass('account_email_private.outbox') is null then
    return;
  end if;

  return query execute
    'select o.kind, o.user_id, o.created_at, o.sent_at is not null, o.failed_at is not null
       from account_email_private.outbox o
      order by o.created_at desc, o.seq desc
      limit $1'
    using least(greatest(p_limit, 1), 500);
end;
$$;

-- What can be checked from inside the database without any external service.
create or replace function public.admin_system_status()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_result jsonb := jsonb_build_object('checked_at', now(), 'event_log', false, 'email_dispatch_job', false);
  v_row record;
begin
  if not public.is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;

  if to_regclass('account_email_private.outbox') is not null then
    execute
      'select min(created_at) as since,
              count(*) filter (where sent_at is null and failed_at is null) as waiting,
              count(*) filter (where failed_at is not null) as failed,
              max(sent_at) as last_sent
         from account_email_private.outbox'
      into v_row;
    v_result := v_result || jsonb_build_object(
      'event_log', true,
      'event_log_since', v_row.since,
      'email_waiting', v_row.waiting,
      'email_failed', v_row.failed,
      'email_last_sent', v_row.last_sent
    );
  end if;

  if to_regclass('cron.job') is not null then
    execute
      'select j.active, d.status, d.end_time
         from cron.job j
         left join lateral (
           select r.status, r.end_time from cron.job_run_details r where r.jobid = j.jobid order by r.runid desc limit 1
         ) d on true
        where j.jobname = ''account-email-dispatch''
        limit 1'
      into v_row;
    if found then
      v_result := v_result || jsonb_build_object(
        'email_dispatch_job', true,
        'email_dispatch_active', v_row.active,
        'email_dispatch_last_status', v_row.status,
        'email_dispatch_last_run', v_row.end_time
      );
    end if;
  end if;

  return v_result;
end;
$$;

revoke all on function public.admin_account_insights() from public, anon;
revoke all on function public.admin_weekly_usage(integer) from public, anon;
revoke all on function public.admin_account_events(integer) from public, anon;
revoke all on function public.admin_system_status() from public, anon;
grant execute on function public.admin_account_insights() to authenticated;
grant execute on function public.admin_weekly_usage(integer) to authenticated;
grant execute on function public.admin_account_events(integer) to authenticated;
grant execute on function public.admin_system_status() to authenticated;
