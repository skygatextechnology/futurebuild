-- Future Build Construction — Production Schema with RBAC + Public Intake Inserts
-- Run in Supabase SQL Editor. Never expose service_role keys in frontend code.

create extension if not exists "pgcrypto";

create table if not exists public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('admin', 'staff')),
  created_at timestamptz not null default now()
);

alter table public.user_roles enable row level security;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = auth.uid()
      and role in ('admin', 'staff')
  );
$$;

create table if not exists public.quotations (
  id uuid primary key default gen_random_uuid(),
  reference_code text not null unique,
  full_name text not null,
  company_name text,
  mobile text not null,
  email text not null,
  country text not null,
  location text not null,
  service text not null,
  category text not null,
  area text,
  budget text,
  start_date date,
  contact_method text,
  description text not null,
  status text not null default 'new' check (status in ('new', 'reviewing', 'quoted', 'archived')),
  internal_notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.contact_enquiries (
  id uuid primary key default gen_random_uuid(),
  reference_code text not null unique,
  full_name text not null,
  email text not null,
  message text not null,
  created_at timestamptz not null default now()
);

alter table public.quotations enable row level security;
alter table public.contact_enquiries enable row level security;

drop policy if exists "Authenticated staff can read quotations" on public.quotations;
drop policy if exists "Authenticated staff can update quotations" on public.quotations;
drop policy if exists "Authenticated staff can delete quotations" on public.quotations;
drop policy if exists "Authenticated staff can read enquiries" on public.contact_enquiries;
drop policy if exists "Authenticated staff can delete enquiries" on public.contact_enquiries;
drop policy if exists "Public can submit contact enquiries" on public.contact_enquiries;

create policy "Users can view own role"
  on public.user_roles for select
  to authenticated
  using (user_id = auth.uid());

-- Public contact intake (prefer Edge Function + rate limiting for quotations)
create policy "Public can submit contact enquiries"
  on public.contact_enquiries for insert
  to anon, authenticated
  with check (
    length(trim(full_name)) > 0
    and length(trim(email)) > 0
    and length(trim(message)) > 0
  );

create policy "Staff can read quotations"
  on public.quotations for select
  to authenticated
  using (public.is_staff());

create policy "Staff can update quotations"
  on public.quotations for update
  to authenticated
  using (public.is_staff())
  with check (public.is_staff());

create policy "Admin or staff can delete quotations"
  on public.quotations for delete
  to authenticated
  using (public.is_staff());

create policy "Staff can read enquiries"
  on public.contact_enquiries for select
  to authenticated
  using (public.is_staff());

create policy "Admin or staff can delete enquiries"
  on public.contact_enquiries for delete
  to authenticated
  using (public.is_staff());