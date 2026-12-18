-- ============================================================================
-- Migración 002: Tabla dedicada de Carpetas (folders) y relación en contracts
-- ============================================================================

-- 1. Tabla de Carpetas
create table if not exists public.folders (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_folders_updated_at
  before update on public.folders
  for each row execute function update_updated_at_column();

-- 2. Relación en contratos (si se borra una carpeta, el contrato queda "Sin carpeta")
alter table public.contracts
  add column if not exists folder_id uuid references public.folders(id) on delete set null;

create index if not exists idx_contracts_folder_id
  on public.contracts (folder_id);

-- 3. Row Level Security (RLS)
alter table public.folders enable row level security;

create policy "Admin full access folders" on public.folders
  for all to authenticated using (true) with check (true);
