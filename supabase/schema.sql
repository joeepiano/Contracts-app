-- Contract tracker database. Run once in Supabase: SQL Editor > New query > paste > Run.

-- Who may use the app. A login alone gives no access: the person must also be in this table.
create table public.team_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '',
  added_at timestamptz not null default now()
);

create table public.contracts (
  id uuid primary key default gen_random_uuid(),
  title text not null check (title <> ''),
  counterparty text not null check (counterparty <> ''),
  kind text not null default '',
  owner text not null default '',
  start_date date,
  end_date date,
  auto_renews boolean not null default false,
  renewal_months integer check (renewal_months between 1 and 600),
  notice_days integer check (notice_days between 0 and 3650),
  ended_on date,
  exclusivity text not null default 'not_stated'
    check (exclusivity in ('exclusive', 'partial', 'non_exclusive', 'not_stated')),
  exclusivity_note text not null default '',
  worldwide boolean not null default false,
  countries text[] not null default '{}',
  payment_terms text not null default '',
  value numeric check (value >= 0),
  currency text not null default 'USD',
  minimums text not null default '',
  termination_terms text not null default '',
  file_url text not null default '' check (file_url = '' or file_url ~* '^https?://'),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid() references auth.users (id) on delete set null,
  check (end_date >= start_date),
  check (not auto_renews or (end_date is not null and renewal_months is not null))
);

create function public.stamp_contract() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;

create trigger stamp_contract before insert or update on public.contracts
  for each row execute function public.stamp_contract();

-- Runs with the owner's rights so it can read the team list, which nobody can read directly.
create function public.is_team_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.team_members where user_id = (select auth.uid()))
$$;

revoke all on function public.is_team_member() from public, anon;
grant execute on function public.is_team_member() to authenticated;

alter table public.team_members enable row level security;
alter table public.contracts enable row level security;

-- No policy on team_members: it can only be changed from the Supabase dashboard.
revoke all on public.team_members from anon, authenticated;
revoke all on public.contracts from anon, authenticated;
grant select, insert, update, delete on public.contracts to authenticated;

create policy "Team members manage contracts" on public.contracts
  for all to authenticated
  using ((select public.is_team_member()))
  with check ((select public.is_team_member()));
