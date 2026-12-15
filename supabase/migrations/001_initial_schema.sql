-- ============================================================================
-- Creador de Contratos (Prismeton) - Esquema Inicial PostgreSQL / Supabase
-- ============================================================================

create extension if not exists "pgcrypto";

-- Enums
do $$ begin
  create type contract_status as enum (
    'draft',
    'sent',
    'viewed',
    'client_signed',
    'signed',
    'rejected',
    'expired',
    'cancelled'
  );
exception when duplicate_object then null;
end $$;

do $$ begin
  create type contract_theme as enum ('corporate', 'modern', 'prismeton');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type page_size_type as enum ('A4', 'LETTER');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type actor_type as enum ('admin', 'client', 'system');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type signer_role as enum ('client', 'admin');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type signature_type as enum ('drawn', 'typed', 'uploaded');
exception when duplicate_object then null;
end $$;

-- Función para actualizar updated_at automáticamente
create or replace function update_updated_at_column()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- 1. Perfil de Empresa (Prismeton)
create table if not exists public.company_profile (
  id uuid primary key default gen_random_uuid(),
  legal_name text not null default 'Prismeton',
  representative_name text not null default '',
  tax_id text not null default '',
  address text not null default '',
  email text not null default '',
  phone text not null default '',
  website text not null default '',
  payment_details text not null default '',
  logo_path text,
  default_signature_path text,
  brand_settings jsonb not null default '{"primaryColor": "#0f172a", "accentColor": "#2563eb", "fontFamily": "Inter"}'::jsonb,
  default_expiration_days int not null default 14,
  default_reminder_days int not null default 3,
  updated_at timestamptz not null default now()
);

create trigger trg_company_profile_updated_at
  before update on public.company_profile
  for each row execute function update_updated_at_column();

-- 2. Libreta de Clientes
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  company_name text not null default '',
  email text not null default '',
  phone text not null default '',
  address text not null default '',
  tax_id text not null default '',
  custom_variables jsonb not null default '{}'::jsonb,
  notes text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_clients_updated_at
  before update on public.clients
  for each row execute function update_updated_at_column();

-- 3. Plantillas
create table if not exists public.templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  category text not null default 'general',
  country text not null default 'MX',
  language text not null default 'es',
  content_json jsonb not null default '{"type":"doc","content":[]}'::jsonb,
  optional_sections jsonb not null default '{}'::jsonb,
  is_system boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_templates_updated_at
  before update on public.templates
  for each row execute function update_updated_at_column();

-- 4. Contratos
create table if not exists public.contracts (
  id uuid primary key default gen_random_uuid(),
  title text not null default 'Contrato sin título',
  status contract_status not null default 'draft',
  is_archived boolean not null default false,
  client_id uuid references public.clients(id) on delete set null,
  template_id uuid references public.templates(id) on delete set null,
  theme contract_theme not null default 'corporate',
  page_size page_size_type not null default 'A4',
  country text not null default 'MX',
  language text not null default 'es',
  include_legal_notice boolean not null default true,
  optional_sections jsonb not null default '{
    "title": true,
    "parties": true,
    "object": true,
    "payment": true,
    "deliverables": true,
    "confidentiality": true,
    "intellectual_property": true,
    "termination": true,
    "jurisdiction": true,
    "date": true,
    "signatures": true
  }'::jsonb,
  content_json jsonb not null default '{"type":"doc","content":[]}'::jsonb,
  variables_values jsonb not null default '{}'::jsonb,
  current_version int not null default 1,
  is_locked boolean not null default false,
  document_hash text,
  signed_pdf_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_contracts_status_archived
  on public.contracts (status, is_archived, updated_at desc);

create trigger trg_contracts_updated_at
  before update on public.contracts
  for each row execute function update_updated_at_column();

-- 5. Versiones de Contratos
create table if not exists public.contract_versions (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references public.contracts(id) on delete cascade,
  version_number int not null,
  title text not null,
  content_json jsonb not null,
  variables_values jsonb not null default '{}'::jsonb,
  optional_sections jsonb not null default '{}'::jsonb,
  change_summary text not null default '',
  created_at timestamptz not null default now(),
  unique (contract_id, version_number)
);

create index if not exists idx_contract_versions_contract
  on public.contract_versions (contract_id, version_number desc);

-- 6. Historial de Estados
create table if not exists public.contract_status_events (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references public.contracts(id) on delete cascade,
  from_status text,
  to_status text not null,
  actor_type actor_type not null default 'system',
  note text,
  created_at timestamptz not null default now()
);

create index if not exists idx_contract_status_events_contract
  on public.contract_status_events (contract_id, created_at desc);

-- 7. Enlaces de Firma Únicos
create table if not exists public.signing_links (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references public.contracts(id) on delete cascade,
  token_hash text not null unique,
  recipient_email text not null,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  last_viewed_at timestamptz,
  reminder_count int not null default 0,
  last_reminder_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_signing_links_token_hash
  on public.signing_links (token_hash);

-- 8. Registro de Auditoría de Firmas
create table if not exists public.contract_signatures (
  id uuid primary key default gen_random_uuid(),
  contract_id uuid not null references public.contracts(id) on delete cascade,
  signing_link_id uuid references public.signing_links(id) on delete set null,
  signer_role signer_role not null,
  signer_name text not null,
  signer_email text not null,
  signature_type signature_type not null,
  signature_image_path text not null,
  typed_font text,
  consent_accepted boolean not null default true,
  consent_text text not null,
  document_hash_sha256 text not null,
  ip_address text not null,
  user_agent text not null,
  device_info text not null default '',
  signer_timezone text not null default 'UTC',
  signed_at_utc timestamptz not null default now()
);

create index if not exists idx_contract_signatures_contract
  on public.contract_signatures (contract_id, signed_at_utc asc);

-- ============================================================================
-- Row Level Security (RLS)
-- Solo usuarios autenticados (admin) tienen acceso directo.
-- El rol anon NO tiene acceso directo a ninguna tabla; el portal de firma
-- usa API Routes en servidor con validación estricta de token_hash.
-- ============================================================================

alter table public.company_profile enable row level security;
alter table public.clients enable row level security;
alter table public.templates enable row level security;
alter table public.contracts enable row level security;
alter table public.contract_versions enable row level security;
alter table public.contract_status_events enable row level security;
alter table public.signing_links enable row level security;
alter table public.contract_signatures enable row level security;

create policy "Admin full access company_profile" on public.company_profile
  for all to authenticated using (true) with check (true);

create policy "Admin full access clients" on public.clients
  for all to authenticated using (true) with check (true);

create policy "Admin full access templates" on public.templates
  for all to authenticated using (true) with check (true);

create policy "Admin full access contracts" on public.contracts
  for all to authenticated using (true) with check (true);

create policy "Admin full access contract_versions" on public.contract_versions
  for all to authenticated using (true) with check (true);

create policy "Admin full access contract_status_events" on public.contract_status_events
  for all to authenticated using (true) with check (true);

create policy "Admin full access signing_links" on public.signing_links
  for all to authenticated using (true) with check (true);

create policy "Admin full access contract_signatures" on public.contract_signatures
  for all to authenticated using (true) with check (true);

-- ============================================================================
-- Storage Buckets Privados
-- ============================================================================
insert into storage.buckets (id, name, public)
values
  ('company-assets', 'company-assets', false),
  ('signatures', 'signatures', false),
  ('signed-contracts', 'signed-contracts', false)
on conflict (id) do nothing;

create policy "Admin manage company-assets" on storage.objects
  for all to authenticated
  using (bucket_id = 'company-assets')
  with check (bucket_id = 'company-assets');

create policy "Admin manage signatures" on storage.objects
  for all to authenticated
  using (bucket_id = 'signatures')
  with check (bucket_id = 'signatures');

create policy "Admin manage signed-contracts" on storage.objects
  for all to authenticated
  using (bucket_id = 'signed-contracts')
  with check (bucket_id = 'signed-contracts');
