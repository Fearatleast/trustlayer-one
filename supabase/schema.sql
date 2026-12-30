-- =============================================================================
-- TrustLayer One ("Verify Before You Trust") — Supabase Schema (Phase 1)
-- Competition: Tech League 2026 (GDGoC IPB — Software Development)
-- Exactly 4 core tables: vendors, investigations, approvals, audit_logs
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. vendors
-- Official verified vendor directory for the SME workspace (Kedai Kopi Nusantara)
-- -----------------------------------------------------------------------------
create table if not exists public.vendors (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  official_bank text not null,
  official_account_number text not null,
  official_account_name text not null,
  official_domain text not null,
  verified_phone text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_vendors_name_lower on public.vendors (lower(name));

-- -----------------------------------------------------------------------------
-- 2. investigations
-- Every AI-assisted fraud/trust investigation with deterministic score & trace
-- -----------------------------------------------------------------------------
create table if not exists public.investigations (
  id uuid primary key default gen_random_uuid(),
  raw_message text not null,
  submitted_url text,
  vendor_name_extracted text,
  invoice_number text,
  amount_idr numeric check (amount_idr is null or amount_idr >= 0),
  requested_account_number text,
  requested_account_name text,
  risk_level text not null check (risk_level in ('LOW', 'MEDIUM', 'HIGH')),
  risk_score int not null check (risk_score >= 0 and risk_score <= 100),
  evidence jsonb not null default '{}'::jsonb,
  tool_trace jsonb not null default '[]'::jsonb,
  status text not null default 'PENDING_REVIEW' check (
    status in (
      'PENDING_REVIEW',
      'BLOCKED_FRAUD',
      'HOLD_VERIFICATION',
      'CLEARED_SAFE',
      'DISMISSED'
    )
  ),
  created_at timestamptz not null default now()
);

create index if not exists idx_investigations_status on public.investigations (status);
create index if not exists idx_investigations_risk_level on public.investigations (risk_level);
create index if not exists idx_investigations_created_at on public.investigations (created_at desc);

-- -----------------------------------------------------------------------------
-- 3. approvals (CORE HITL TABLE)
-- All proposed final incident actions stay 'pending' until human review
-- -----------------------------------------------------------------------------
create table if not exists public.approvals (
  id uuid primary key default gen_random_uuid(),
  investigation_id uuid not null references public.investigations (id) on delete cascade,
  reasoning_summary text not null,
  recommended_action text not null,
  proposed_status text not null check (
    proposed_status in ('BLOCKED_FRAUD', 'HOLD_VERIFICATION', 'CLEARED_SAFE')
  ),
  status text not null default 'pending' check (
    status in ('pending', 'approved', 'rejected')
  ),
  rejection_reason text,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_approvals_investigation_id on public.approvals (investigation_id);
create index if not exists idx_approvals_status on public.approvals (status);
create index if not exists idx_approvals_created_at on public.approvals (created_at desc);

-- -----------------------------------------------------------------------------
-- 4. audit_logs
-- Immutable trail of human approval / rejection decisions
-- -----------------------------------------------------------------------------
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  investigation_id uuid not null references public.investigations (id) on delete cascade,
  approval_id uuid references public.approvals (id) on delete set null,
  actor text not null default 'Admin UMKM (Demo)',
  decision text not null,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_investigation_id on public.audit_logs (investigation_id);
create index if not exists idx_audit_logs_approval_id on public.audit_logs (approval_id);
create index if not exists idx_audit_logs_created_at on public.audit_logs (created_at desc);

-- =============================================================================
-- Demo Workspace RLS Policies (Single-workspace SME MVP using service role)
-- API routes use SUPABASE_SERVICE_ROLE_KEY server-side.
-- =============================================================================
alter table public.vendors enable row level security;
alter table public.investigations enable row level security;
alter table public.approvals enable row level security;
alter table public.audit_logs enable row level security;

-- Ensure server-side service_role has explicit access (required when auto-grants are off)
grant usage on schema public to service_role;
grant all privileges on table public.vendors, public.investigations, public.approvals, public.audit_logs to service_role;
