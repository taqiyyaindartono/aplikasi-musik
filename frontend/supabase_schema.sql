-- VocaStream Supabase Schema
-- Jalankan SQL ini di Supabase Dashboard -> SQL Editor -> New Query

create table if not exists public.user_library (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Aktifkan Row Level Security (RLS)
alter table public.user_library enable row level security;

-- Policy: User hanya bisa membaca datanya sendiri
create policy "Users can view own library"
  on public.user_library
  for select
  using (auth.uid() = user_id);

-- Policy: User hanya bisa memasukkan datanya sendiri
create policy "Users can insert own library"
  on public.user_library
  for insert
  with check (auth.uid() = user_id);

-- Policy: User hanya bisa memperbarui datanya sendiri
create policy "Users can update own library"
  on public.user_library
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Policy: User hanya bisa menghapus datanya sendiri
create policy "Users can delete own library"
  on public.user_library
  for delete
  using (auth.uid() = user_id);
