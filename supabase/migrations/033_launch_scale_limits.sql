-- 033_launch_scale_limits.sql
-- Ready for a social-media spike. Needs 029 + 032. Run in the Supabase SQL editor. Safe to run twice.
--
-- The app-wide brake on anonymous reports (60 per 10 minutes) was sized for a quiet launch; a viral
-- TikTok could pass it with real people. Raise it to 400 per 10 minutes (still stops scripted floods).
-- Per-device limits (6 an hour anonymous, 20 signed in, none for admins) are unchanged.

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
  if auth.uid() is not null and exists (select 1 from public.profiles where id = auth.uid() and is_admin = true) then
    new.reporter_session := null;
    return new;
  end if;
  if auth.uid() is null then
    select count(*) into n from public.reports where user_id is null and created_at > now() - interval '10 minutes';
    if n >= 400 then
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

-- Makes the app-wide count fast as reports grow.
create index if not exists reports_anon_recent_idx on public.reports (created_at desc) where user_id is null;
create index if not exists reports_user_recent_idx on public.reports (user_id, created_at desc);
create index if not exists reports_city_status_idx on public.reports (city, status, created_at desc);
