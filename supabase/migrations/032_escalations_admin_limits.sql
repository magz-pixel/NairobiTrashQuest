-- 032_escalations_admin_limits.sql
-- Fixes from Edwin's bug reports (Dec 2026). Needs 029. Run in the Supabase SQL editor. Safe to run twice.
--
--  1. "Report to the relevant authorities" is now recorded here (it used to be only a mailto: link,
--     which does nothing in TikTok's in-app browser or on phones without an email app).
--  2. Admins are exempt from the report and photo upload limits added in 029.
--  3. Reports whose pin silently fell back to the exact city centre (the TikTok location bug) are
--     moved to the admin review queue instead of stacking on one CBD point.

-- ───────────────────────────────────────── 1. escalations to authorities
create table if not exists public.report_escalations (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete set null,
  note text check (char_length(note) <= 600),
  created_at timestamptz not null default now()
);
create index if not exists report_escalations_report_idx on public.report_escalations (report_id, created_at desc);
alter table public.report_escalations enable row level security;

-- Anyone can escalate (no account needed, like reporting). Signed-in users are recorded as themselves.
drop policy if exists "Anyone can escalate a report" on public.report_escalations;
create policy "Anyone can escalate a report" on public.report_escalations for insert
  with check (user_id is null or auth.uid() = user_id);
drop policy if exists "Admins read escalations" on public.report_escalations;
create policy "Admins read escalations" on public.report_escalations for select
  using (exists (select 1 from public.profiles where id = auth.uid() and is_admin = true));

-- Spam brake: one escalation per signed-in user per spot per day; 50 per spot per day overall.
create or replace function public.escalations_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.user_id is not null and exists (
    select 1 from public.report_escalations
     where report_id = new.report_id and user_id = new.user_id and created_at > now() - interval '1 day'
  ) then
    raise exception 'You already reported this spot to the authorities today. Thank you!';
  end if;
  if (select count(*) from public.report_escalations where report_id = new.report_id and created_at > now() - interval '1 day') >= 50 then
    raise exception 'This spot has been escalated many times today. Thank you!';
  end if;
  return new;
end $$;
drop trigger if exists escalations_guard on public.report_escalations;
create trigger escalations_guard before insert on public.report_escalations
  for each row execute function public.escalations_guard();

-- Public count per spot ("Escalated 12 times"), without who or when.
create or replace view public.report_escalation_counts as
select report_id, count(*)::int as escalations, max(created_at) as last_escalated_at
from public.report_escalations group by report_id;
grant select on public.report_escalation_counts to anon, authenticated;

-- ───────────────────────────────────────── 2. no upload limits for admins
create or replace function public.reports_abuse_guard()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  sess text := nullif(trim(coalesce(new.reporter_session, '')), '');
  h text;
  n int;
begin
  -- Admins (team mapping sessions, bulk uploads) are never limited.
  if auth.uid() is not null and exists (select 1 from public.profiles where id = auth.uid() and is_admin = true) then
    new.reporter_session := null;
    return new;
  end if;
  if auth.uid() is null then
    select count(*) into n from public.reports where user_id is null and created_at > now() - interval '10 minutes';
    if n >= 60 then
      raise exception 'Lots of reports are coming in right now. Please try again in a few minutes.';
    end if;
    if sess is not null then
      h := md5('rt-session:' || sess);
      select count(*) into n from public.report_sessions where session_hash = h and created_at > now() - interval '1 hour';
      if n >= 6 then
        raise exception 'You''ve reported a lot of spots this hour. Thank you! Please try again later, or sign in to keep reporting.';
      end if;
    end if;
  else
    select count(*) into n from public.reports where user_id = auth.uid() and created_at > now() - interval '1 hour';
    if n >= 20 then
      raise exception 'That''s a lot of reports in one hour. Please try again a bit later.';
    end if;
  end if;
  if sess is not null then
    insert into public.report_sessions (report_id, session_hash)
    values (new.id, coalesce(h, md5('rt-session:' || sess)))
    on conflict (report_id) do nothing;
  end if;
  new.reporter_session := null;
  return new;
end $$;

create or replace function public.report_photos_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if auth.uid() is not null and exists (select 1 from public.profiles where id = auth.uid() and is_admin = true) then
    return new;
  end if;
  select count(*) into n from public.report_photos where report_id = new.report_id;
  if n >= 6 then raise exception 'This spot already has plenty of photos.'; end if;
  return new;
end $$;

-- ───────────────────────────────────────── 3. reports stuck on the city centre
-- Exact city-centre coordinates (src/lib/cities.ts) mean the phone's location failed and the old
-- app used the centre silently. Send them to admin review instead of showing them in the wrong place.
update public.reports
   set status = 'pending',
       moderation_note = trim(coalesce(moderation_note, '') || ' [Location fell back to the city centre: check the photo and fix the pin or reject]')
 where status in ('active', 'flagged')
   and ((round(latitude::numeric, 5) = -1.28639 and round(longitude::numeric, 5) = 36.81722)   -- Nairobi
     or (round(latitude::numeric, 4) = 0.3476 and round(longitude::numeric, 4) = 32.5825)      -- Kampala
     or (round(latitude::numeric, 4) = -6.7924 and round(longitude::numeric, 4) = 39.2083));   -- Dar es Salaam
