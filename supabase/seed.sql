-- =============================================================================
-- TrustLayer One ("Verify Before You Trust") — Supabase Seed Data (Phase 1)
-- Official Vendors for: Kedai Kopi Nusantara
-- NOTE: "CV Kemasan Hijau" is INTENTIONALLY omitted so Scenario 2 triggers
-- the unregistered vendor rule (risk_score = 55/100, MEDIUM / Unverified).
-- =============================================================================

insert into public.vendors (
  name,
  official_bank,
  official_account_number,
  official_account_name,
  official_domain,
  verified_phone
)
values
  (
    'PT Kopi Gayo Makmur',
    'BCA',
    '521-044-8821',
    'PT Kopi Gayo Makmur',
    'kopigayomakmur.co.id',
    '+62-811-2233-4455'
  ),
  (
    'PT Susu Segar Nusantara',
    'Mandiri',
    '122-00-8877665-1',
    'PT Susu Segar Nusantara',
    'sususegarnusantara.id',
    '+62-812-9988-7766'
  )
on conflict (name) do update set
  official_bank = excluded.official_bank,
  official_account_number = excluded.official_account_number,
  official_account_name = excluded.official_account_name,
  official_domain = excluded.official_domain,
  verified_phone = excluded.verified_phone;
