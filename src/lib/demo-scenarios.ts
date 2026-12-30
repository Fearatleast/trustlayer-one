export interface DemoScenario {
  id: string;
  code: string;
  label: string;
  expectedRisk: "HIGH" | "MEDIUM" | "LOW";
  expectedScore: number;
  vendorName: string;
  raw_message: string;
  submitted_url: string;
}

/**
 * Exact 3 Kedai Kopi Nusantara demo presets for Tech League 2026 judges.
 */
export const DEMO_SCENARIOS: DemoScenario[] = [
  {
    id: "scenario-high-risk",
    code: "S1",
    label: "PT Kopi Gayo Makmur",
    expectedRisk: "HIGH",
    expectedScore: 92,
    vendorName: "PT Kopi Gayo Makmur",
    raw_message:
      "URGENT! Tagihan INV-2026-089 dari PT Kopi Gayo Makmur sebesar Rp18.500.000. Karena sistem kami sedang maintenance, mohon transfer SEKARANG JUGA hari ini sebelum jam 17.00 ke Mandiri 137-00-9988112-4 a.n. Budi Santoso agar pengiriman biji kopi tidak ditahan.",
    submitted_url: "http://gayo-makmur-billing.xyz/confirm",
  },
  {
    id: "scenario-medium-unverified",
    code: "S2",
    label: "CV Kemasan Hijau",
    expectedRisk: "MEDIUM",
    expectedScore: 55,
    vendorName: "CV Kemasan Hijau",
    raw_message:
      "Selamat pagi Kedai Kopi Nusantara, terlampir tagihan DP INV-KH-014 dari CV Kemasan Hijau sebesar Rp4.200.000 untuk pesanan cup kertas bulan ini. Pembayaran dapat ditransfer ke BRI 0341-01-002233-50-1 a.n. CV Kemasan Hijau. Terima kasih.",
    submitted_url: "",
  },
  {
    id: "scenario-low-safe",
    code: "S3",
    label: "PT Susu Segar Nusantara",
    expectedRisk: "LOW",
    expectedScore: 12,
    vendorName: "PT Susu Segar Nusantara",
    raw_message:
      "Halo tim Kedai Kopi Nusantara, berikut tagihan rutin bulanan INV-SSN-112 dari PT Susu Segar Nusantara sebesar Rp6.750.000. Pembayaran resmi ke Mandiri 122-00-8877665-1 a.n. PT Susu Segar Nusantara sesuai jatuh tempo.",
    submitted_url: "https://billing.sususegarnusantara.id/inv/112",
  },
];
