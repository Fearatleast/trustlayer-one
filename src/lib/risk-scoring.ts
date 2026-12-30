import type {
  RiskLevel,
  ScoreBreakdownItem,
  VerificationStatus,
} from "./schemas";

export interface RiskScoringInput {
  /** Whether the vendor exists in the official `vendors` directory. */
  vendor_registered: boolean;
  vendor_name?: string | null;
  /** Verification result comparing requested bank account vs official record. */
  bank_account_status: VerificationStatus;
  official_account_number?: string | null;
  requested_account_number?: string | null;
  /** Verification result comparing account holder name vs official corporate name. */
  account_name_status: VerificationStatus;
  official_account_name?: string | null;
  requested_account_name?: string | null;
  /** URL inspection flags. */
  url?: string | null;
  url_protocol?: string | null;
  url_tld?: string | null;
  /** Urgency / time-pressure detection flags. */
  urgency_detected?: boolean;
  urgency_phrases?: string[];
}

export interface RiskScoringResult {
  risk_score: number;
  risk_level: RiskLevel;
  score_breakdown: ScoreBreakdownItem[];
}

export const RISK_BASELINE_FLOOR = 12;

export function normalizeAccountNumber(value: string | null | undefined): string {
  if (!value) return "";
  return value.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
}

export function normalizeText(value: string | null | undefined): string {
  if (!value) return "";
  return value.replace(/\s+/g, " ").trim().toLowerCase();
}

/**
 * Pure, deterministic backend risk scoring engine for TrustLayer One.
 * The LLM NEVER decides the final risk score.
 *
 * Exact rules:
 * - Bank account differs from official vendor record: +40
 * - Account holder name is an individual differing from vendor corporate identity: +20
 * - URL uses non-HTTPS protocol (`http://`): +10
 * - Domain uses `.xyz` TLD: +10
 * - Unusual urgency / time-pressure indicators detected: +12
 * - Vendor not registered in `vendors` table: +35
 * - Vendor bank account cannot be verified (unregistered vendor): +20
 *
 * Formula: risk_score = Math.min(100, Math.max(12, sum_of_triggered_points))
 * Levels: LOW (0-29), MEDIUM (30-69), HIGH (70-100)
 *
 * Expected demo scores:
 * - PT Kopi Gayo Makmur (High Risk): 40 + 20 + 10 + 10 + 12 = 92/100 (HIGH)
 * - CV Kemasan Hijau (Medium Risk / Unverified): 35 + 20 = 55/100 (MEDIUM)
 * - PT Susu Segar Nusantara (Low Risk): 0 flags -> floor 12/100 (LOW)
 */
export function calculateDeterministicRiskScore(
  input: RiskScoringInput
): RiskScoringResult {
  const breakdown: ScoreBreakdownItem[] = [];

  if (!input.vendor_registered) {
    breakdown.push({
      rule: "UNREGISTERED_VENDOR",
      points: 35,
      reason:
        "Vendor is not registered in the official SME vendor directory (Unverified, not automatically Fraud).",
      evidence: input.vendor_name
        ? `Vendor "${input.vendor_name}" not found in vendors table.`
        : "Vendor name not found in vendors table.",
    });

    breakdown.push({
      rule: "UNVERIFIABLE_BANK_ACCOUNT",
      points: 20,
      reason:
        "Vendor bank account cannot be verified because no official vendor record exists.",
      evidence: input.requested_account_number
        ? `Requested account "${input.requested_account_number}" cannot be matched against an official record.`
        : "No official bank account reference available for comparison.",
    });
  } else {
    if (input.bank_account_status === "Mismatched") {
      breakdown.push({
        rule: "BANK_ACCOUNT_MISMATCH",
        points: 40,
        reason: "Requested bank account differs from the official vendor record.",
        evidence: `Official: "${input.official_account_number ?? "N/A"}" vs Requested: "${input.requested_account_number ?? "N/A"}".`,
      });
    }

    if (input.account_name_status === "Mismatched") {
      breakdown.push({
        rule: "ACCOUNT_HOLDER_MISMATCH",
        points: 20,
        reason:
          "Account holder name appears to be an individual or differs from the vendor's corporate identity.",
        evidence: `Official: "${input.official_account_name ?? "N/A"}" vs Requested: "${input.requested_account_name ?? "N/A"}".`,
      });
    }
  }

  // URL protocol check (non-HTTPS)
  const protocol = (input.url_protocol ?? "").toLowerCase();
  const rawUrl = (input.url ?? "").trim();
  const isHttp =
    protocol === "http:" ||
    protocol === "http" ||
    rawUrl.toLowerCase().startsWith("http://");

  if (rawUrl && isHttp) {
    breakdown.push({
      rule: "INSECURE_HTTP_PROTOCOL",
      points: 10,
      reason: "Submitted payment/invoice URL uses non-HTTPS (http://) protocol.",
      evidence: `URL "${rawUrl}" lacks TLS encryption.`,
    });
  }

  // Suspicious .xyz TLD check
  const tld = (input.url_tld ?? "").toLowerCase().replace(/^\./, "");
  let isXyz = tld === "xyz";
  if (!isXyz && rawUrl) {
    try {
      const parsed = new URL(rawUrl);
      isXyz = parsed.hostname.toLowerCase().endsWith(".xyz");
    } catch {
      isXyz = false;
    }
  }

  if (isXyz) {
    breakdown.push({
      rule: "HIGH_RISK_TLD_XYZ",
      points: 10,
      reason: "Domain uses the .xyz TLD, frequently associated with disposable phishing domains.",
      evidence: `URL "${rawUrl}" resolves to a .xyz domain.`,
    });
  }

  // Urgency / time-pressure check
  if (input.urgency_detected) {
    const phrases = (input.urgency_phrases ?? []).filter(Boolean);
    breakdown.push({
      rule: "URGENCY_PRESSURE_DETECTED",
      points: 12,
      reason:
        "Message contains unusual urgency or time-pressure indicators typical of social engineering.",
      evidence:
        phrases.length > 0
          ? `Detected phrases: ${phrases.join(", ")}`
          : "Urgency/time-pressure tone flagged during extraction.",
    });
  }

  const rawSum = breakdown.reduce((sum, item) => sum + item.points, 0);
  const risk_score = Math.min(100, Math.max(RISK_BASELINE_FLOOR, rawSum));

  let risk_level: RiskLevel = "LOW";
  if (risk_score >= 70) {
    risk_level = "HIGH";
  } else if (risk_score >= 30) {
    risk_level = "MEDIUM";
  }

  return {
    risk_score,
    risk_level,
    score_breakdown: breakdown,
  };
}
