-- Jalankan di Supabase SQL Editor selepas cipta projek.
create table if not exists public.finance_backups (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.finance_backups enable row level security;
create policy "Users manage own finance backup"
on public.finance_backups for all
using (auth.uid() = user_id)
with check (auth.uid() = user_id);