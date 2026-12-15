-- Decisions and questions for the Pastor from /jesus. The CRM is the working copy.
-- This table is the backup if the CRM webhook fails.
create table if not exists public.counseling_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  request_type text not null check (request_type in ('SALVATION', 'PASTOR_QUESTION')),
  full_name text not null,
  email text not null,
  phone text not null,
  street text not null,
  city text not null,
  state text not null,
  postal_code text not null,
  question text,
  crm_synced_at timestamptz,
  crm_error text
);

alter table public.counseling_requests enable row level security;
