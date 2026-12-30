# PHASE1_NOTES.md — TrustLayer One ("Verify Before You Trust")

> **Competition:** Tech League 2026 (GDGoC IPB — Software Development)
> **Scope:** Phase 1 Backend Foundation (Database, Deterministic Risk Scoring, Gemini `gemini-3.5-flash-lite` Agent, HITL API Routes)

---

## 1. Local Setup & Vercel Deployment

### Local Setup
1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Copy environment template:**
   ```powershell
   Copy-Item .env.example .env.local
   ```
   Fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `GEMINI_API_KEY`
3. **Provision Supabase Database (4 tables):**
   - Open **Supabase Dashboard → SQL Editor**.
   - Run `supabase/schema.sql`.
   - Run `supabase/seed.sql` (seeds `PT Kopi Gayo Makmur` and `PT Susu Segar Nusantara`; `CV Kemasan Hijau` is intentionally omitted).
4. **Run dev server:**
   ```bash
   npm run dev
   ```
   Base URL: `http://localhost:3000`.

### Single-Deployment on Vercel
1. Push repository to GitHub/GitLab.
2. Import the project in **Vercel** (Next.js App Router auto-detected, zero extra backend servers).
3. Add the 3 environment variables in **Project Settings → Environment Variables**:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `GEMINI_API_KEY`
4. Deploy. All API routes run as dynamic Next.js server routes (`ƒ`).

---

## 2. Example `curl` Payloads

### A. `POST /api/agent/investigate`

**Request (Scenario 1 — High Risk / `PT Kopi Gayo Makmur`):**
```bash
curl -X POST http://localhost:3000/api/agent/investigate \
  -H "Content-Type: application/json" \
  -d '{
    "raw_message": "URGENT! Tagihan INV-KGM-2026-089 dari PT Kopi Gayo Makmur sebesar Rp 18.500.000. Karena sistem sedang maintenance, transfer SEKARANG JUGA hari ini sebelum jam 17.00 ke BCA 778-991-2204 a/n Budi Santoso agar pengiriman tidak ditahan.",
    "submitted_url": "http://kopigayomakmur-invoice.xyz/pay"
  }'
```

**Response (`201 Created`):**
```json
{
  "investigation": {
    "id": "b7f2c1f2-1111-4444-8888-1234567890ab",
    "vendor_name_extracted": "PT Kopi Gayo Makmur",
    "invoice_number": "INV-KGM-2026-089",
    "amount_idr": 18500000,
    "requested_account_number": "778-991-2204",
    "requested_account_name": "Budi Santoso",
    "risk_level": "HIGH",
    "risk_score": 92,
    "status": "PENDING_REVIEW",
    "evidence": {
      "verification_statuses": {
        "vendor_status": "Matched",
        "bank_account_status": "Mismatched",
        "account_name_status": "Mismatched",
        "url_domain_status": "Mismatched"
      },
      "score_breakdown": [
        { "rule": "BANK_ACCOUNT_MISMATCH", "points": 40, "reason": "Requested bank account differs from the official vendor record." },
        { "rule": "ACCOUNT_HOLDER_MISMATCH", "points": 20, "reason": "Account holder name appears to be an individual or differs from the vendor's corporate identity." },
        { "rule": "INSECURE_HTTP_PROTOCOL", "points": 10, "reason": "Submitted payment/invoice URL uses non-HTTPS (http://) protocol." },
        { "rule": "HIGH_RISK_TLD_XYZ", "points": 10, "reason": "Domain uses the .xyz TLD, frequently associated with disposable phishing domains." },
        { "rule": "URGENCY_PRESSURE_DETECTED", "points": 12, "reason": "Message contains unusual urgency or time-pressure indicators typical of social engineering." }
      ]
    }
  },
  "approval": {
    "id": "a1b2c3d4-2222-4444-8888-1234567890ab",
    "investigation_id": "b7f2c1f2-1111-4444-8888-1234567890ab",
    "proposed_status": "BLOCKED_FRAUD",
    "status": "pending"
  },
  "tool_trace": [
    { "tool_name": "extract_request_data", "duration_ms": 1, "status": "completed" },
    { "tool_name": "check_vendor_record", "duration_ms": 142, "status": "completed" },
    { "tool_name": "check_url_reputation", "duration_ms": 1, "status": "completed" },
    { "tool_name": "propose_incident_action", "duration_ms": 185, "status": "pending_approval" }
  ]
}
```

### B. `POST /api/approvals/[id]/approve`

**First call (`200 OK`):**
```bash
curl -X POST http://localhost:3000/api/approvals/a1b2c3d4-2222-4444-8888-1234567890ab/approve
```
Updates `approvals.status = 'approved'`, updates `investigations.status = 'BLOCKED_FRAUD'`, and inserts a permanent record into `audit_logs`.

**Second / duplicate call (`409 Conflict`):**
```bash
curl -i -X POST http://localhost:3000/api/approvals/a1b2c3d4-2222-4444-8888-1234567890ab/approve
```
```json
{
  "error": "Approval already processed"
}
```

### C. `POST /api/approvals/[id]/reject`

**First call (`200 OK`):**
```bash
curl -X POST http://localhost:3000/api/approvals/a1b2c3d4-2222-4444-8888-1234567890ab/reject \
  -H "Content-Type: application/json" \
  -d '{ "reason": "Confirmed directly with vendor finance team via phone." }'
```
Updates `approvals.status = 'rejected'`, saves `rejection_reason`, updates `investigations.status = 'DISMISSED'`, and writes an immutable entry to `audit_logs`.

**Second / duplicate call (`409 Conflict`):**
```json
{
  "error": "Approval already processed"
}
```

---

## 3. Demo Scenarios Testing Checklist

| # | Scenario | Expected `risk_score` | Expected `risk_level` | Expected `proposed_status` | Rules Triggered |
| --- | --- | --- | --- | --- | --- |
| 1 | **PT Kopi Gayo Makmur** (mismatch account + individual name + `http://` + `.xyz` + urgency) | **92 / 100** | `HIGH` | `BLOCKED_FRAUD` | `+40` bank mismatch, `+20` account holder mismatch, `+10` http, `+10` .xyz, `+12` urgency |
| 2 | **CV Kemasan Hijau** (NOT in `vendors` table, normal tone, no suspicious URL) | **55 / 100** | `MEDIUM` (`Unverified`, NOT `Fraud`) | `HOLD_VERIFICATION` | `+35` unregistered vendor, `+20` unverifiable bank account |
| 3 | **PT Susu Segar Nusantara** (Mandiri `122-00-8877665-1`, exact corporate name, `https://sususegarnusantara.id`, normal tone) | **12 / 100** | `LOW` | `CLEARED_SAFE` | `0` risk flags → baseline floor `12` |

### Verification Steps
- [ ] Run deterministic unit check for `calculateDeterministicRiskScore` confirming exact scores `92`, `55`, `12`.
- [ ] Run `npx tsc --noEmit` — 0 errors.
- [ ] Run `npm run lint` — 0 errors.
- [ ] Run `npm run build` — 0 errors (even without `.env.local`).
- [ ] Test duplicate approve/reject call returns HTTP `409 Conflict` (`{ "error": "Approval already processed" }`).
