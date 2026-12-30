import { type FunctionDeclaration, Type } from "@google/genai";
import { getSupabaseClient } from "./supabase";
import {
  checkUrlReputationArgsSchema,
  checkVendorRecordArgsSchema,
  extractRequestDataArgsSchema,
  proposeIncidentActionArgsSchema,
  type ApprovalRow,
  type InvestigationRow,
  type ProposedStatus,
  type ToolTraceItem,
  type VendorRow,
  type VerificationStatus,
} from "./schemas";
import {
  calculateDeterministicRiskScore,
  normalizeAccountNumber,
  normalizeText,
} from "./risk-scoring";

// -----------------------------------------------------------------------------
// Session Context shared across tool calls in a single investigation run
// -----------------------------------------------------------------------------
export interface ExtractedRequestData {
  vendor_name: string | null;
  invoice_number: string | null;
  amount_idr: number | null;
  requested_account_number: string | null;
  requested_account_name: string | null;
  url: string | null;
  urgency_detected: boolean;
  urgency_phrases: string[];
}

export interface VendorCheckResult {
  vendor_registered: boolean;
  vendor_status: VerificationStatus;
  bank_account_status: VerificationStatus;
  account_name_status: VerificationStatus;
  matched_vendor: VendorRow | null;
  summary: string;
}

export interface UrlCheckResult {
  url_checked: string | null;
  protocol: string | null;
  domain: string | null;
  tld: string | null;
  is_https: boolean | null;
  is_xyz_tld: boolean;
  matches_official_domain: VerificationStatus;
  official_domain: string | null;
  technical_limitation: string;
}

export interface InvestigationSession {
  rawMessage: string;
  submittedUrl: string | null;
  extracted: ExtractedRequestData | null;
  vendorCheck: VendorCheckResult | null;
  urlCheck: UrlCheckResult | null;
  toolTrace: ToolTraceItem[];
  investigation: InvestigationRow | null;
  approval: ApprovalRow | null;
}

// -----------------------------------------------------------------------------
// Gemini Function Declarations (4 real backend tools)
// -----------------------------------------------------------------------------
export const extractRequestDataDeclaration: FunctionDeclaration = {
  name: "extract_request_data",
  description:
    "Validates and structures extracted payment/invoice request fields from the user's raw message and optional submitted URL.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      vendor_name: {
        type: Type.STRING,
        description: "Extracted vendor/company name (e.g., 'PT Kopi Gayo Makmur').",
      },
      invoice_number: {
        type: Type.STRING,
        description: "Extracted invoice number if present.",
      },
      amount_idr: {
        type: Type.NUMBER,
        description: "Extracted transfer amount in IDR (numeric, no currency symbols).",
      },
      requested_account_number: {
        type: Type.STRING,
        description: "Bank account number requested for transfer.",
      },
      requested_account_name: {
        type: Type.STRING,
        description: "Account holder name requested for transfer.",
      },
      url: {
        type: Type.STRING,
        description: "Any invoice/payment URL found in the message or submitted_url.",
      },
      urgency_detected: {
        type: Type.BOOLEAN,
        description:
          "True if the message uses unusual urgency or time-pressure language (e.g. 'sekarang juga', 'hari ini sebelum jam 5', 'pengiriman ditahan').",
      },
      urgency_phrases: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: "Exact urgency/time-pressure phrases found in the message.",
      },
    },
  },
};

export const checkVendorRecordDeclaration: FunctionDeclaration = {
  name: "check_vendor_record",
  description:
    "Queries Supabase `vendors` table (case-insensitive match), compares requested bank account & account holder name against the official record, and returns verification statuses ('Matched' | 'Mismatched' | 'Unverified' | 'Not Available').",
  parameters: {
    type: Type.OBJECT,
    properties: {
      vendor_name: {
        type: Type.STRING,
        description: "Vendor name to look up in the official directory.",
      },
      requested_account_number: {
        type: Type.STRING,
        description: "Requested bank account number to compare.",
      },
      requested_account_name: {
        type: Type.STRING,
        description: "Requested account holder name to compare.",
      },
    },
    required: ["vendor_name"],
  },
};

export const checkUrlReputationDeclaration: FunctionDeclaration = {
  name: "check_url_reputation",
  description:
    "Parses URL protocol (http: vs https:), domain, and TLD (checks .xyz), and compares against the vendor's official_domain. Notes technical limitations explicitly.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      url: {
        type: Type.STRING,
        description: "URL to inspect (if any).",
      },
      official_domain: {
        type: Type.STRING,
        description: "Vendor's official domain from check_vendor_record, if registered.",
      },
    },
  },
};

export const proposeIncidentActionDeclaration: FunctionDeclaration = {
  name: "propose_incident_action",
  description:
    "Finalizes backend deterministic risk scoring, inserts a PENDING_REVIEW record into `investigations` with full structured evidence, and inserts a `pending` HITL record into `approvals`. NEVER mutates vendor records or executes final approval actions.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      reasoning_summary: {
        type: Type.STRING,
        description:
          "Clear Indonesian/English summary of findings explaining the verification statuses and evidence.",
      },
      recommended_action: {
        type: Type.STRING,
        description:
          "Concrete recommended next step for the SME admin (e.g., verify via official phone before paying).",
      },
      proposed_status: {
        type: Type.STRING,
        enum: ["BLOCKED_FRAUD", "HOLD_VERIFICATION", "CLEARED_SAFE"],
        description:
          "Proposed final investigation status for human approval: BLOCKED_FRAUD (HIGH risk), HOLD_VERIFICATION (MEDIUM / Unverified), or CLEARED_SAFE (LOW risk).",
      },
      vendor_name: { type: Type.STRING },
      invoice_number: { type: Type.STRING },
      amount_idr: { type: Type.NUMBER },
      requested_account_number: { type: Type.STRING },
      requested_account_name: { type: Type.STRING },
      submitted_url: { type: Type.STRING },
      urgency_detected: { type: Type.BOOLEAN },
      urgency_phrases: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
      },
    },
    required: ["reasoning_summary", "recommended_action", "proposed_status"],
  },
};

export const TRUSTLAYER_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  extractRequestDataDeclaration,
  checkVendorRecordDeclaration,
  checkUrlReputationDeclaration,
  proposeIncidentActionDeclaration,
];

// -----------------------------------------------------------------------------
// Tool 1: extract_request_data
// -----------------------------------------------------------------------------
export function executeExtractRequestData(
  session: InvestigationSession,
  rawArgs: unknown
): ExtractedRequestData {
  const parsed = extractRequestDataArgsSchema.parse(rawArgs ?? {});
  const extracted: ExtractedRequestData = {
    vendor_name: parsed.vendor_name ?? null,
    invoice_number: parsed.invoice_number ?? null,
    amount_idr: parsed.amount_idr ?? null,
    requested_account_number: parsed.requested_account_number ?? null,
    requested_account_name: parsed.requested_account_name ?? null,
    url: parsed.url || session.submittedUrl || null,
    urgency_detected: parsed.urgency_detected,
    urgency_phrases: parsed.urgency_phrases,
  };

  session.extracted = extracted;
  return extracted;
}

// -----------------------------------------------------------------------------
// Tool 2: check_vendor_record
// -----------------------------------------------------------------------------
export async function executeCheckVendorRecord(
  session: InvestigationSession,
  rawArgs: unknown
): Promise<VendorCheckResult> {
  const parsed = checkVendorRecordArgsSchema.parse(rawArgs ?? {});
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from("vendors")
    .select("*")
    .ilike("name", parsed.vendor_name)
    .maybeSingle();

  if (error) {
    throw new Error(`Failed to query vendors table: ${error.message}`);
  }

  const vendor = (data as VendorRow | null) ?? null;

  if (!vendor) {
    const result: VendorCheckResult = {
      vendor_registered: false,
      vendor_status: "Unverified",
      bank_account_status: "Unverified",
      account_name_status: "Unverified",
      matched_vendor: null,
      summary: `Vendor "${parsed.vendor_name}" is not registered in the official vendors directory (Unverified, not automatically Fraud).`,
    };
    session.vendorCheck = result;
    return result;
  }

  const requestedAcc =
    parsed.requested_account_number ??
    session.extracted?.requested_account_number ??
    null;
  const requestedName =
    parsed.requested_account_name ??
    session.extracted?.requested_account_name ??
    null;

  let bankAccountStatus: VerificationStatus = "Not Available";
  if (requestedAcc) {
    bankAccountStatus =
      normalizeAccountNumber(requestedAcc) ===
      normalizeAccountNumber(vendor.official_account_number)
        ? "Matched"
        : "Mismatched";
  }

  let accountNameStatus: VerificationStatus = "Not Available";
  if (requestedName) {
    accountNameStatus =
      normalizeText(requestedName) === normalizeText(vendor.official_account_name)
        ? "Matched"
        : "Mismatched";
  }

  const result: VendorCheckResult = {
    vendor_registered: true,
    vendor_status: "Matched",
    bank_account_status: bankAccountStatus,
    account_name_status: accountNameStatus,
    matched_vendor: vendor,
    summary: `Matched official vendor "${vendor.name}". Bank account: ${bankAccountStatus}. Account holder name: ${accountNameStatus}.`,
  };
  session.vendorCheck = result;
  return result;
}

// -----------------------------------------------------------------------------
// Tool 3: check_url_reputation
// -----------------------------------------------------------------------------
const URL_LIMITATION_NOTE =
  "Technical limitation: Protocol (http vs https) and domain/TLD comparison are heuristic risk indicators only and do not guarantee that a site is safe or malicious. No external live threat-intelligence feed was queried in this MVP.";

export function executeCheckUrlReputation(
  session: InvestigationSession,
  rawArgs: unknown
): UrlCheckResult {
  const parsed = checkUrlReputationArgsSchema.parse(rawArgs ?? {});
  const targetUrl =
    parsed.url || session.extracted?.url || session.submittedUrl || null;
  const officialDomain =
    parsed.official_domain ||
    session.vendorCheck?.matched_vendor?.official_domain ||
    null;

  if (!targetUrl) {
    const result: UrlCheckResult = {
      url_checked: null,
      protocol: null,
      domain: null,
      tld: null,
      is_https: null,
      is_xyz_tld: false,
      matches_official_domain: "Not Available",
      official_domain: officialDomain,
      technical_limitation: URL_LIMITATION_NOTE,
    };
    session.urlCheck = result;
    return result;
  }

  let protocol: string | null = null;
  let domain: string | null = null;
  let tld: string | null = null;
  let isHttps: boolean | null = null;
  let isXyz = false;
  let domainMatch: VerificationStatus = "Not Available";

  try {
    const parsedUrl = new URL(targetUrl);
    protocol = parsedUrl.protocol.toLowerCase();
    domain = parsedUrl.hostname.toLowerCase();
    const parts = domain.split(".");
    tld = parts.length > 1 ? parts[parts.length - 1] : null;
    isHttps = protocol === "https:";
    isXyz = tld === "xyz";

    if (officialDomain) {
      const normalizedOfficial = officialDomain
        .toLowerCase()
        .replace(/^https?:\/\//, "")
        .replace(/\/.*$/, "")
        .replace(/^www\./, "");
      const normalizedDomain = domain.replace(/^www\./, "");
      domainMatch =
        normalizedDomain === normalizedOfficial ||
        normalizedDomain.endsWith(`.${normalizedOfficial}`)
          ? "Matched"
          : "Mismatched";
    } else {
      domainMatch = "Unverified";
    }
  } catch {
    domainMatch = "Unverified";
  }

  const result: UrlCheckResult = {
    url_checked: targetUrl,
    protocol,
    domain,
    tld,
    is_https: isHttps,
    is_xyz_tld: isXyz,
    matches_official_domain: domainMatch,
    official_domain: officialDomain,
    technical_limitation: URL_LIMITATION_NOTE,
  };
  session.urlCheck = result;
  return result;
}

// -----------------------------------------------------------------------------
// Tool 4: propose_incident_action (HITL-Locked)
// -----------------------------------------------------------------------------
export async function executeProposeIncidentAction(
  session: InvestigationSession,
  rawArgs: unknown
): Promise<{
  investigation: InvestigationRow;
  approval: ApprovalRow;
  risk_score: number;
  risk_level: string;
}> {
  const parsed = proposeIncidentActionArgsSchema.parse(rawArgs ?? {});
  const supabase = getSupabaseClient();

  const vendorName =
    parsed.vendor_name ?? session.extracted?.vendor_name ?? null;
  const invoiceNumber =
    parsed.invoice_number ?? session.extracted?.invoice_number ?? null;
  const amountIdr =
    parsed.amount_idr ?? session.extracted?.amount_idr ?? null;
  const requestedAccountNumber =
    parsed.requested_account_number ??
    session.extracted?.requested_account_number ??
    null;
  const requestedAccountName =
    parsed.requested_account_name ??
    session.extracted?.requested_account_name ??
    null;
  const submittedUrl =
    parsed.submitted_url ||
    session.urlCheck?.url_checked ||
    session.extracted?.url ||
    session.submittedUrl ||
    null;
  const urgencyDetected =
    parsed.urgency_detected || session.extracted?.urgency_detected || false;
  const urgencyPhrases =
    parsed.urgency_phrases.length > 0
      ? parsed.urgency_phrases
      : (session.extracted?.urgency_phrases ?? []);

  // Ensure vendor check & url check are evaluated deterministically if model skipped one
  if (!session.vendorCheck && vendorName) {
    await executeCheckVendorRecord(session, {
      vendor_name: vendorName,
      requested_account_number: requestedAccountNumber,
      requested_account_name: requestedAccountName,
    });
  }

  if (!session.urlCheck && submittedUrl) {
    executeCheckUrlReputation(session, {
      url: submittedUrl,
      official_domain:
        session.vendorCheck?.matched_vendor?.official_domain ?? null,
    });
  }

  const vendorCheck = session.vendorCheck;
  const urlCheck = session.urlCheck;

  // Backend ALWAYS owns the final risk score (never the LLM)
  const riskResult = calculateDeterministicRiskScore({
    vendor_registered: vendorCheck?.vendor_registered ?? false,
    vendor_name: vendorName,
    bank_account_status: vendorCheck?.bank_account_status ?? "Unverified",
    official_account_number:
      vendorCheck?.matched_vendor?.official_account_number ?? null,
    requested_account_number: requestedAccountNumber,
    account_name_status: vendorCheck?.account_name_status ?? "Unverified",
    official_account_name:
      vendorCheck?.matched_vendor?.official_account_name ?? null,
    requested_account_name: requestedAccountName,
    url: submittedUrl,
    url_protocol: urlCheck?.protocol ?? null,
    url_tld: urlCheck?.tld ?? null,
    urgency_detected: urgencyDetected,
    urgency_phrases: urgencyPhrases,
  });

  // Ensure proposed_status aligns safely with deterministic risk level
  let proposedStatus: ProposedStatus = parsed.proposed_status;
  if (riskResult.risk_level === "HIGH") {
    proposedStatus = "BLOCKED_FRAUD";
  } else if (riskResult.risk_level === "MEDIUM") {
    proposedStatus = "HOLD_VERIFICATION";
  } else if (riskResult.risk_level === "LOW" && !vendorCheck?.vendor_registered) {
    proposedStatus = "HOLD_VERIFICATION";
  }

  const evidence = {
    vendor_name: vendorName,
    invoice_number: invoiceNumber,
    amount_idr: amountIdr,
    requested_account_number: requestedAccountNumber,
    requested_account_name: requestedAccountName,
    submitted_url: submittedUrl,
    urgency_detected: urgencyDetected,
    urgency_phrases: urgencyPhrases,
    verification_statuses: {
      vendor_status: vendorCheck?.vendor_status ?? "Unverified",
      bank_account_status: vendorCheck?.bank_account_status ?? "Unverified",
      account_name_status: vendorCheck?.account_name_status ?? "Unverified",
      url_domain_status: urlCheck?.matches_official_domain ?? "Not Available",
    },
    official_vendor_record: vendorCheck?.matched_vendor
      ? {
          id: vendorCheck.matched_vendor.id,
          name: vendorCheck.matched_vendor.name,
          official_bank: vendorCheck.matched_vendor.official_bank,
          official_account_number:
            vendorCheck.matched_vendor.official_account_number,
          official_account_name:
            vendorCheck.matched_vendor.official_account_name,
          official_domain: vendorCheck.matched_vendor.official_domain,
          verified_phone: vendorCheck.matched_vendor.verified_phone,
        }
      : null,
    url_analysis: urlCheck,
    risk_score: riskResult.risk_score,
    risk_level: riskResult.risk_level,
    recommended_action: parsed.recommended_action,
    score_breakdown: riskResult.score_breakdown,
    scoring_formula:
      "risk_score = Math.min(100, Math.max(12, sum_of_triggered_points))",
  };

  // 1. Insert investigation record (PENDING_REVIEW)
  const { data: invData, error: invError } = await supabase
    .from("investigations")
    .insert({
      raw_message: session.rawMessage,
      submitted_url: submittedUrl,
      vendor_name_extracted: vendorName,
      invoice_number: invoiceNumber,
      amount_idr: amountIdr,
      requested_account_number: requestedAccountNumber,
      requested_account_name: requestedAccountName,
      risk_level: riskResult.risk_level,
      risk_score: riskResult.risk_score,
      evidence,
      tool_trace: session.toolTrace,
      status: "PENDING_REVIEW",
    })
    .select("*")
    .single();

  if (invError || !invData) {
    throw new Error(
      `Failed to insert investigation: ${invError?.message ?? "Unknown error"}`
    );
  }

  const investigation = invData as InvestigationRow;

  // 2. Insert pending HITL approval record
  const { data: appData, error: appError } = await supabase
    .from("approvals")
    .insert({
      investigation_id: investigation.id,
      reasoning_summary: parsed.reasoning_summary,
      recommended_action: parsed.recommended_action,
      proposed_status: proposedStatus,
      status: "pending",
    })
    .select("*")
    .single();

  if (appError || !appData) {
    throw new Error(
      `Failed to insert approval record: ${appError?.message ?? "Unknown error"}`
    );
  }

  const approval = appData as ApprovalRow;
  session.investigation = investigation;
  session.approval = approval;

  return {
    investigation,
    approval,
    risk_score: riskResult.risk_score,
    risk_level: riskResult.risk_level,
  };
}
