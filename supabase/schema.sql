-- Contract tracker database. Run once in Supabase: SQL Editor > New query > paste > Run.

-- Who may use the app. A login alone gives no access: the person must also be in this table.
create table public.team_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '',
  added_at timestamptz not null default now()
);

-- The companies we work with, whether or not anything is signed yet.
create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name <> ''),
  created_at timestamptz not null default now()
);
create unique index companies_name on public.companies (lower(name));

create table public.contracts (
  id uuid primary key default gen_random_uuid(),
  counterparty text not null check (counterparty <> ''),
  signatory_name text not null default '',
  signatory_email text not null default '',
  requested_by text not null default '',
  start_date date,
  end_date date,
  auto_renews boolean not null default false,
  renewal_months integer check (renewal_months between 1 and 600),
  notice_days integer check (notice_days between 0 and 3650),
  ended_on date,
  exclusivity text not null default 'not_stated'
    check (exclusivity in ('exclusive', 'partial', 'project', 'non_exclusive', 'not_stated')),
  exclusivity_note text not null default '',
  worldwide boolean not null default false,
  countries text[] not null default '{}',
  payment_terms text not null default '',
  minimums text not null default '',
  termination_terms text not null default '',
  file_path text not null default '',
  file_name text not null default '',
  file_url text not null default '' check (file_url = '' or file_url ~* '^https?://'),
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid() references auth.users (id) on delete set null,
  check (end_date >= start_date),
  check (not auto_renews or (end_date is not null and renewal_months is not null))
);

-- Letters that give rights for one named project instead of a whole country.
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  partner text not null check (partner <> ''),
  name text not null check (name <> ''),
  kind text not null check (kind in ('authorization', 'exclusivity')),
  country text not null default '',
  valid_until date,
  notes text not null default '',
  file_path text not null default '',
  file_name text not null default '',
  file_url text not null default '' check (file_url = '' or file_url ~* '^https?://'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid() references auth.users (id) on delete set null
);

create function public.stamp_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;

create trigger stamp_change before insert or update on public.contracts
  for each row execute function public.stamp_change();
create trigger stamp_change before insert or update on public.projects
  for each row execute function public.stamp_change();

-- Runs with the owner's rights so it can read the team list, which nobody can read directly.
create function public.is_team_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.team_members where user_id = (select auth.uid()))
$$;

revoke all on function public.is_team_member() from public, anon;
grant execute on function public.is_team_member() to authenticated;

alter table public.team_members enable row level security;
alter table public.contracts enable row level security;
alter table public.projects enable row level security;
alter table public.companies enable row level security;

-- No policy on team_members: it can only be changed from the Supabase dashboard.
revoke all on public.team_members from anon, authenticated;
revoke all on public.contracts, public.projects, public.companies from anon, authenticated;
grant select, insert, update, delete on public.contracts, public.projects, public.companies to authenticated;

create policy "Team members manage contracts" on public.contracts
  for all to authenticated
  using ((select public.is_team_member()))
  with check ((select public.is_team_member()));

create policy "Team members manage projects" on public.projects
  for all to authenticated
  using ((select public.is_team_member()))
  with check ((select public.is_team_member()));

create policy "Team members manage companies" on public.companies
  for all to authenticated
  using ((select public.is_team_member()))
  with check ((select public.is_team_member()));

-- Uploaded contracts and letters. Private, at most 10 MB each, and only these file types.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'contract-files', 'contract-files', false, 10485760,
  array['application/pdf', 'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'image/jpeg', 'image/png']
);

create policy "Team members read contract files" on storage.objects
  for select to authenticated
  using (bucket_id = 'contract-files' and (select public.is_team_member()));
create policy "Team members add contract files" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'contract-files' and (select public.is_team_member()));
create policy "Team members delete contract files" on storage.objects
  for delete to authenticated
  using (bucket_id = 'contract-files' and (select public.is_team_member()));
