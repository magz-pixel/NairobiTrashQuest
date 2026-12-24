-- 034_race_s3_kampala.sql
-- Amazing Trash Race · Season 3 · Kampala: teams, 200 places, ages 15+, pay-later, marshal role.
-- Builds on race_registrations (007, locked down in 026). Season 2 rows are untouched.
-- Run in the Supabase SQL editor. Safe to run twice.

-- ───────────────────────────────────────── teams
create table if not exists public.race_teams (
  id uuid primary key default gen_random_uuid(),
  event_slug text not null,
  name text not null check (char_length(trim(name)) between 2 and 40),
  captain_id uuid references public.profiles (id) on delete set null,
  invite_code text not null unique default upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6)),
  created_at timestamptz not null default now()
);
create unique index if not exists race_teams_event_name_uidx on public.race_teams (event_slug, lower(trim(name)));
alter table public.race_teams enable row level security;
drop policy if exists "Race teams are public" on public.race_teams;
create policy "Race teams are public" on public.race_teams for select using (true);
-- Teams are created and joined only through the functions below.

-- ───────────────────────────────────────── registration fields
alter table public.race_registrations add column if not exists team_id uuid references public.race_teams (id) on delete set null;
alter table public.race_registrations add column if not exists team_role text not null default 'member' check (team_role in ('member', 'captain'));
alter table public.race_registrations add column if not exists match_me boolean not null default false;
alter table public.race_registrations add column if not exists country text;
alter table public.race_registrations add column if not exists birth_year int check (birth_year is null or birth_year between 1920 and 2020);
alter table public.race_registrations add column if not exists guardian_name text;
alter table public.race_registrations add column if not exists guardian_phone text;
alter table public.race_registrations add column if not exists consent boolean not null default false;
alter table public.race_registrations add column if not exists payment_status text not null default 'unpaid' check (payment_status in ('unpaid', 'paid', 'waived'));
alter table public.race_registrations add column if not exists payment_note text;
alter table public.race_registrations add column if not exists checked_in_at timestamptz;
create unique index if not exists race_reg_event_user_uidx on public.race_registrations (event_slug, user_id) where user_id is not null;
create index if not exists race_reg_team_idx on public.race_registrations (team_id);

-- Season 3 rules: 200 places, 15+, guardian for under-18s, consent, max 5 per team.
create or replace function public.race_s3_guard()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  is_admin boolean := exists (select 1 from public.profiles where id = auth.uid() and is_admin = true);
  age int;
  n int;
begin
  if new.event_slug <> 'amazing-trash-race-s3-kla' then return new; end if;
  if tg_op = 'INSERT' and not is_admin then
    select count(*) into n from public.race_registrations where event_slug = new.event_slug;
    if n >= 200 then raise exception 'Season 3 is full (200 places). Follow @FixNairobi for the waiting list.'; end if;
    if not new.consent then raise exception 'Please accept the safety and photo consent to register.'; end if;
    if new.birth_year is null then raise exception 'Please enter your year of birth.'; end if;
    age := extract(year from now())::int - new.birth_year;
    if age < 15 then raise exception 'The minimum age for the Amazing Trash Race is 15.'; end if;
    if age < 18 and (coalesce(trim(new.guardian_name), '') = '' or coalesce(trim(new.guardian_phone), '') = '') then
      raise exception 'Under 18? Please add a parent or guardian name and phone.';
    end if;
  end if;
  if new.team_id is not null and (tg_op = 'INSERT' or new.team_id is distinct from old.team_id) then
    select count(*) into n from public.race_registrations where team_id = new.team_id and id <> new.id;
    if n >= 5 then raise exception 'That team is full (5 people max).'; end if;
    select name into new.team_name from public.race_teams where id = new.team_id;  -- keeps the leaderboard working
    new.match_me := false;
  end if;
  return new;
end $$;
drop trigger if exists race_s3_guard on public.race_registrations;
create trigger race_s3_guard before insert or update on public.race_registrations
  for each row execute function public.race_s3_guard();

-- ───────────────────────────────────────── team actions (racer)
create or replace function public.race_create_team(p_event text, p_name text)
returns text language plpgsql security definer set search_path = public as $$
declare
  reg record;
  t record;
begin
  select * into reg from public.race_registrations where event_slug = p_event and user_id = auth.uid();
  if reg is null then raise exception 'Register first, then create your team.'; end if;
  insert into public.race_teams (event_slug, name, captain_id) values (p_event, trim(p_name), auth.uid()) returning * into t;
  update public.race_registrations set team_id = t.id, team_role = 'captain' where id = reg.id;
  return t.invite_code;
exception when unique_violation then
  raise exception 'A team with that name already exists. Pick another name, or ask them for their invite code.';
end $$;

create or replace function public.race_join_team(p_event text, p_code text)
returns text language plpgsql security definer set search_path = public as $$
declare
  reg record;
  t record;
begin
  select * into reg from public.race_registrations where event_slug = p_event and user_id = auth.uid();
  if reg is null then raise exception 'Register first, then join your team.'; end if;
  select * into t from public.race_teams where event_slug = p_event and invite_code = upper(trim(p_code));
  if t is null then raise exception 'No team has that invite code. Check it with your captain.'; end if;
  update public.race_registrations set team_id = t.id, team_role = 'member' where id = reg.id;
  return t.name;
end $$;

create or replace function public.race_leave_team(p_event text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.race_registrations set team_id = null, team_name = null, team_role = 'member'
   where event_slug = p_event and user_id = auth.uid();
end $$;

create or replace function public.race_set_match_me(p_event text, p_on boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.race_registrations set match_me = p_on where event_slug = p_event and user_id = auth.uid() and team_id is null;
end $$;

-- Public, for invite links: team name and how many have joined (no member details).
create or replace view public.race_team_sizes as
select t.id, t.event_slug, t.name, t.invite_code, count(r.id)::int as members
from public.race_teams t left join public.race_registrations r on r.team_id = t.id
group by t.id;
grant select on public.race_team_sizes to anon, authenticated;

-- ───────────────────────────────────────── marshals
alter table public.profiles add column if not exists is_marshal boolean not null default false;
-- profiles UPDATE is revoked for clients (013): nobody can make themselves a marshal.

create or replace function public.race_is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and (is_admin or is_marshal));
$$;

-- Race-day check-in by ticket code. Returns only what the marshal needs.
create or replace function public.race_check_in(p_ticket text)
returns table (full_name text, team_name text, payment_status text, already boolean)
language plpgsql security definer set search_path = public as $$
declare reg record;
begin
  if not public.race_is_staff() then raise exception 'Marshals and admins only'; end if;
  select * into reg from public.race_registrations where upper(ticket_code) = upper(trim(p_ticket));
  if reg is null then raise exception 'No ticket with that code.'; end if;
  if reg.checked_in_at is null then
    update public.race_registrations set checked_in_at = now() where id = reg.id;
  end if;
  return query select reg.full_name, reg.team_name, reg.payment_status, reg.checked_in_at is not null;
end $$;

-- Marshals can log weigh-ins (008 allowed admins only).
drop policy if exists "Marshals log race weights" on public.race_weight_logs;
create policy "Marshals log race weights" on public.race_weight_logs for insert with check (public.race_is_staff());

-- ───────────────────────────────────────── organisers (admins)
create or replace function public.race_set_payment(p_reg uuid, p_status text, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin) then raise exception 'Admins only'; end if;
  update public.race_registrations set payment_status = p_status, payment_note = p_note where id = p_reg;
end $$;

create or replace function public.race_assign_team(p_reg uuid, p_team uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin) then raise exception 'Admins only'; end if;
  update public.race_registrations set team_id = p_team, team_role = 'member' where id = p_reg;
end $$;

-- Make a shared marshal account (run after it has signed in once):
--   update public.profiles set is_marshal = true
--    where id = (select id from auth.users where email = 'MARSHAL_EMAIL_HERE');

revoke all on function public.race_create_team(text, text) from public, anon;
revoke all on function public.race_join_team(text, text) from public, anon;
revoke all on function public.race_leave_team(text) from public, anon;
revoke all on function public.race_set_match_me(text, boolean) from public, anon;
revoke all on function public.race_check_in(text) from public, anon;
revoke all on function public.race_set_payment(uuid, text, text) from public, anon;
revoke all on function public.race_assign_team(uuid, uuid) from public, anon;
grant execute on function public.race_create_team(text, text) to authenticated;
grant execute on function public.race_join_team(text, text) to authenticated;
grant execute on function public.race_leave_team(text) to authenticated;
grant execute on function public.race_set_match_me(text, boolean) to authenticated;
grant execute on function public.race_check_in(text) to authenticated;
grant execute on function public.race_set_payment(uuid, text, text) to authenticated;
grant execute on function public.race_assign_team(uuid, uuid) to authenticated;

-- Public count for "143 of 200 places taken" (no personal data).
create or replace view public.race_capacity as
select event_slug, count(*)::int as registered from public.race_registrations group by event_slug;
grant select on public.race_capacity to anon, authenticated;
