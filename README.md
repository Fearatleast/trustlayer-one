# TrustLayer One — Verify Before You Trust

> **Tech League 2026 — GDGoC IPB (Software Development Competition)**
> AI-Powered Digital Trust & Fraud Prevention Platform for Indonesian SMEs (UMKM), featuring **Gemini native function calling (`gemini-3.5-flash-lite`)**, **deterministic backend risk scoring**, and a **Human-in-the-Loop (HITL)** approval checkpoint.

---

## 1. Project Name & Tagline

**TrustLayer One** — *Verify Before You Trust.*

Built as a single-deployment Next.js 15 fullstack MVP ("Versi Diet / 7-Day Sprint") for **Kedai Kopi Nusantara**, demonstrating how SMEs can safely audit suspicious vendor invoices and payment change requests without handing autonomous financial authority to an LLM.

---

## 2. Problem Statement & Target Users

- **Target Users:** Indonesian SME (UMKM) owners and finance admins (modeled via **Kedai Kopi Nusantara**) who regularly receive supplier invoices and bank account change requests via WhatsApp and email.
- **Problem:** Social engineering scams (fake urgent invoices, hijacked bank account numbers, lookalike `.xyz` domains, personal accounts impersonating corporate vendors) cause direct financial loss. Manual verification is slow, inconsistent, and lacks an auditable trail.
- **Key Distinction:** Not every unknown supplier is fraud. TrustLayer One explicitly separates **Mismatched / Fraud indicators** (registered vendor with altered bank details) from **Unverified** (unregistered supplier requiring manual confirmation).

---

## 3. Solution Overview & Integrated Workflow

1. **Guardian (Input & Detection):** Admin pastes an incoming WhatsApp/email billing message (and optional URL), or clicks one of the 3 Kedai Kopi Nusantara demo presets.
2. **Verify (Agentic Investigation & Deterministic Scoring):** Gemini (`gemini-3.5-flash-lite`, configurable via `GEMINI_MODEL`) calls 4 real backend tools to extract request fields, query the official `vendors` directory, inspect URL protocol/domain/TLD indicators, and calculate a **pure deterministic risk score** (`12`–`100`).
3. **Recovery / HITL Gate (Approve, Reject & Audit):** Every investigation stops at `PENDING_REVIEW`. Only a human admin can click **Approve & Execute** or **Reject / Dismiss** via atomic HTTP 409-guarded endpoints, writing an immutable entry to `audit_logs`.

---

## 4. AI Agent Architecture

### 4 Real Native Gemini Tools (`gemini-3.5-flash-lite` via `@google/genai`)

*(Note: switched default from `gemini-2.5-flash` after new Gemini API keys returned `404 NOT_FOUND` recommending `gemini-3.5-flash-lite`; override anytime with `GEMINI_MODEL`.)*

| # | Tool | Purpose |
| --- | --- | --- |
| 1 | `extract_request_data` | Structures vendor name, invoice number, IDR amount, requested bank account/name, URL, and urgency phrases. |
| 2 | `check_vendor_record` | Case-insensitive lookup in Supabase `vendors`; compares bank account & holder name (`Matched` \| `Mismatched` \| `Unverified` \| `Not Available`). |
| 3 | `check_url_reputation` | Parses protocol (`http:` vs `https:`), domain, `.xyz` TLD, and compares against `official_domain`. Records explicit limitation notes. |
| 4 | `propose_incident_action` | Runs `calculateDeterministicRiskScore()` server-side, saves `investigations` (`PENDING_REVIEW`) + `approvals` (`pending`). Never mutates vendor records or executes final actions. |

### Deterministic Backend Risk Scoring (`src/lib/risk-scoring.ts`)

The LLM **never** decides the final numeric risk score:

| Rule | Points |
| --- | --- |
| Bank account differs from official vendor record | `+40` |
| Account holder name differs from vendor corporate identity | `+20` |
| URL uses non-HTTPS protocol (`http://`) | `+10` |
| Domain uses `.xyz` TLD | `+10` |
| Unusual urgency / time-pressure indicators detected | `+12` |
| Vendor not registered in `vendors` table (`Unverified`) | `+35` |
| Vendor bank account cannot be verified (unregistered vendor) | `+20` |

- **Formula:** `risk_score = Math.min(100, Math.max(12, sum_of_triggered_points))` (baseline floor: `12`).
- **Levels:** `LOW` (`0–29`), `MEDIUM` (`30–69`), `HIGH` (`70–100`).
- Note: `check_url_reputation` records `matches_official_domain` evidence without adding undocumented points beyond the rules above.

### Atomic HTTP 409 HITL Guard

Both `POST /api/approvals/[id]/approve` and `POST /api/approvals/[id]/reject` perform an atomic conditional update:
```sql
UPDATE approvals SET ... WHERE id = $1 AND status = 'pending'
```
- Invalid UUID → **`400 Bad Request`**
- Approval ID does not exist → **`404 Not Found`**
- Already approved or rejected (or concurrent race) → **`409 Conflict`** (`{ "error": "Approval already processed" }`)

---

## 5. Tech Stack & 4-Table Database Schema

- **Fullstack Framework:** Next.js 15 (App Router, TypeScript), Tailwind CSS v4 (`Plus Jakarta Sans` + `Inter`)
- **Database:** Supabase PostgreSQL (`@supabase/supabase-js`)
- **AI Engine:** Google Gemini API (`gemini-3.5-flash-lite` via `@google/genai` native function calling, bounded retry on transient `503`/`429`)
- **Validation:** `zod` on all API bodies and tool arguments

### Strictly 4 Tables (`supabase/schema.sql`)

1. `vendors` — Official supplier directory (`id`, `name` UNIQUE, `official_bank`, `official_account_number`, `official_account_name`, `official_domain`, `verified_phone`, `created_at`).
2. `investigations` — Extracted fields, `risk_level`, `risk_score`, `evidence` (JSONB), `tool_trace` (JSONB), `status` (`PENDING_REVIEW` | `BLOCKED_FRAUD` | `HOLD_VERIFICATION` | `CLEARED_SAFE` | `DISMISSED`).
3. `approvals` — HITL queue (`investigation_id` FK, `reasoning_summary`, `recommended_action`, `proposed_status`, `status`, `rejection_reason`, `decided_at`).
4. `audit_logs` — Immutable decision trail (`investigation_id` FK, `approval_id` FK nullable, `actor`, `decision`, `notes`, `created_at`).

---

## 6. Local Setup Guide

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Create `.env.local`:**
   ```powershell
   Copy-Item .env.example .env.local
   ```
   Fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `GEMINI_API_KEY`
   - `GEMINI_MODEL` *(optional override; defaults to `gemini-3.5-flash-lite`)*
3. **Run SQL in Supabase Dashboard → SQL Editor:**
   - Execute `supabase/schema.sql` (includes explicit `GRANT` statements for `service_role` compatibility with Supabase `sb_secret_...` keys).
   - Execute `supabase/seed.sql` (seeds `PT Kopi Gayo Makmur` and `PT Susu Segar Nusantara`; `CV Kemasan Hijau` is intentionally omitted).
4. **Start development server:**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.
5. **Verify build health:**
   ```bash
   npx tsc --noEmit
   npm run lint
   npm run build
   ```
   *(Supabase and Gemini clients are initialized lazily, so `npm run build` succeeds even before `.env.local` is populated.)*

---

## 7. Vercel Deployment Guide

1. Push the repository to GitHub/GitLab.
2. Import into **Vercel** (single Next.js deployment — no separate Python/Render servers required).
3. Configure the 3 environment variables (`NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`) in **Project Settings → Environment Variables**.
4. Deploy. The app opens directly to the public single-workspace demo (`Kedai Kopi Nusantara`) with **no login wall** for judging.

---

## 8. Demo Walkthrough (3 Scenarios)

| Preset | Vendor | Risk Score | Level | Triggered Rules & Outcome |
| --- | --- | --- | --- | --- |
| **S1** | `PT Kopi Gayo Makmur` | **92 / 100** | `HIGH` | `+40` bank mismatch (`137-00-9988112-4` vs `521-044-8821`), `+20` individual name (`Budi Santoso`), `+10` `http://`, `+10` `.xyz`, `+12` urgency → proposed `BLOCKED_FRAUD` |
| **S2** | `CV Kemasan Hijau` | **55 / 100** | `MEDIUM` | `+35` unregistered vendor (`Unverified`, NOT automatically `Fraud`), `+20` unverifiable bank account → proposed `HOLD_VERIFICATION` |
| **S3** | `PT Susu Segar Nusantara` | **12 / 100** | `LOW` | `0` risk flags (matched bank, corporate name, `https://`, official domain) → baseline floor `12` → proposed `CLEARED_SAFE` |

---

## 9. Originality, Known Limitations & Post-MVP Roadmap

### Originality & AI Tool Transparency
- Built specifically for **Tech League 2026 (GDGoC IPB)** as a focused Indonesian UMKM digital trust platform.
- AI-assisted coding tools were used to accelerate scaffolding, UI polish, and documentation; all risk-scoring formulas, HITL concurrency guards, and final builds were verified locally.

### Known Limitations (Honest MVP Boundaries)
- **URL Check Indicator-Only:** Protocol (`http:` vs `https:`) and domain/TLD checks are heuristic risk indicators only—they do not query an external live threat-intelligence feed and cannot guarantee a site is safe or malicious.
- **Simulated Workflow Execution:** Clicking **Approve & Execute** updates investigation/approval states and writes an audit log—it does not initiate real bank transfers or alter external banking systems.
- **Compensating Rollback vs. SQL Transaction:** Multi-table updates across `approvals`, `investigations`, and `audit_logs` use an atomic `status = 'pending'` claim plus compensating rollback on downstream errors over PostgREST rather than a single database RPC/SQL transaction.
- **Single Demo Workspace:** No authentication or per-user RLS scoping is included in this MVP submission.

### Post-MVP Roadmap
- Automated OCR / PDF invoice parsing.
- Email inbox & WhatsApp Business webhook integration.
- Multi-user authentication, RBAC, and scoped Supabase RLS policies.
- PostgreSQL RPC transaction wrapping approval + investigation update + audit log insertion atomically.
- Live external domain reputation / threat-intelligence feed integration.
