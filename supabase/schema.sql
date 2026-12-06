-- Applied by .github/workflows/supabase.yml on every deploy (idempotent).

-- Daily usage of the paid analysis, per caller ('*' = everyone together).
drop function if exists public.use_quota(integer, integer);   -- first version (global only)
drop table if exists public.usage;
create table if not exists public.quota (day date not null, who text not null, chars integer not null default 0, primary key (day, who));
alter table public.quota enable row level security; -- no policies: only the functions (database role) use it

create or replace function public.use_quota(who_ text, n integer, cap integer, total_cap integer) returns boolean
language plpgsql security definer set search_path = public as $$
declare mine integer; total integer;
begin
  insert into quota(day, who, chars) values (current_date, who_, n)
    on conflict (day, who) do update set chars = quota.chars + excluded.chars returning chars into mine;
  insert into quota(day, who, chars) values (current_date, '*', n)
    on conflict (day, who) do update set chars = quota.chars + excluded.chars returning chars into total;
  if mine > cap or total > total_cap then
    update quota set chars = chars - n where day = current_date and who in (who_, '*');
    return false;
  end if;
  return true;
end $$;
revoke all on function public.use_quota(text, integer, integer, integer) from public, anon, authenticated;

-- Private online backup of the texts a user adds: every row is visible only to its owner.
create table if not exists public.user_texts (
  id text not null,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  data jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, id)
);
alter table public.user_texts enable row level security;
drop policy if exists "own texts" on public.user_texts;
create policy "own texts" on public.user_texts for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
