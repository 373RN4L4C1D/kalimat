-- Applied by .github/workflows/supabase.yml on every deploy (idempotent).
create table if not exists public.usage (day date primary key, chars integer not null default 0);
alter table public.usage enable row level security; -- no policies: only the functions (database role) can use it

create or replace function public.use_quota(n integer, cap integer) returns boolean
language plpgsql security definer set search_path = public as $$
declare total integer;
begin
  insert into usage(day, chars) values (current_date, n)
    on conflict (day) do update set chars = usage.chars + excluded.chars
    returning chars into total;
  if total > cap then
    update usage set chars = chars - n where day = current_date;
    return false;
  end if;
  return true;
end $$;

revoke all on function public.use_quota(integer, integer) from public, anon, authenticated;
