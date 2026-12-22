-- ============================================================================
-- Migración 004: Tabla de Facturas (invoices)
-- ============================================================================

do $$ begin
  create type invoice_status as enum ('draft', 'sent', 'paid', 'overdue', 'cancelled');
exception when duplicate_object then null;
end $$;

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number text not null unique,
  status invoice_status not null default 'draft',
  client_id uuid references public.clients(id) on delete set null,
  client_name text not null default '',
  client_company text not null default '',
  client_email text not null default '',
  client_tax_id text not null default '',
  client_address text not null default '',
  currency text not null default 'USD',
  issue_date date not null default current_date,
  due_date date,
  items jsonb not null default '[]'::jsonb,
  subtotal numeric(12,2) not null default 0,
  tax_rate numeric(5,2) not null default 0,
  tax_amount numeric(12,2) not null default 0,
  discount_amount numeric(12,2) not null default 0,
  total numeric(12,2) not null default 0,
  notes text not null default '',
  payment_details text not null default '',
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_invoices_status_date
  on public.invoices (status, issue_date desc);

create index if not exists idx_invoices_client
  on public.invoices (client_id);

create trigger trg_invoices_updated_at
  before update on public.invoices
  for each row execute function update_updated_at_column();

alter table public.invoices enable row level security;

create policy "Admin full access invoices" on public.invoices
  for all to authenticated using (true) with check (true);
