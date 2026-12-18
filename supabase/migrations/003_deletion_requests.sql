-- ============================================================================
-- Migración 003: Solicitudes de aprobación y firma para eliminar documentos firmados
-- ============================================================================

create table if not exists public.contract_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references public.contracts(id) on delete cascade,
  batch_id uuid not null,
  signer_email text not null,
  signer_name text not null default '',
  signer_role signer_role not null default 'client',
  token_hash text not null unique,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  reason text not null default '',
  signature_image_path text,
  document_hash_sha256 text,
  ip_address text,
  user_agent text,
  approved_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_deletion_requests_contract
  on public.contract_deletion_requests (contract_id, created_at desc);

create index if not exists idx_deletion_requests_token_hash
  on public.contract_deletion_requests (token_hash);

alter table public.contract_deletion_requests enable row level security;

create policy "Admin full access contract_deletion_requests" on public.contract_deletion_requests
  for all to authenticated using (true) with check (true);
