import type {
  ApprovalRow,
  AuditLogRow,
  InvestigationRow,
  InvestigationStatus,
  ProposedStatus,
  RiskLevel,
  ScoreBreakdownItem,
  ToolTraceItem,
  VendorRow,
  VerificationStatus,
} from "./schemas";

export type {
  ApprovalRow,
  AuditLogRow,
  InvestigationRow,
  InvestigationStatus,
  ProposedStatus,
  RiskLevel,
  ScoreBreakdownItem,
  ToolTraceItem,
  VendorRow,
  VerificationStatus,
};

export interface EvidenceVerificationStatuses {
  vendor_status: VerificationStatus;
  bank_account_status: VerificationStatus;
  account_name_status: VerificationStatus;
  url_domain_status: VerificationStatus;
}

export interface EvidenceOfficialVendorRecord {
  id: string;
  name: string;
  official_bank: string;
  official_account_number: string;
  official_account_name: string;
  official_domain: string;
  verified_phone: string;
}

export interface EvidenceUrlAnalysis {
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

export interface InvestigationEvidence {
  vendor_name?: string | null;
  invoice_number?: string | null;
  amount_idr?: number | null;
  requested_account_number?: string | null;
  requested_account_name?: string | null;
  submitted_url?: string | null;
  urgency_detected?: boolean;
  urgency_phrases?: string[];
  verification_statuses?: EvidenceVerificationStatuses;
  official_vendor_record?: EvidenceOfficialVendorRecord | null;
  url_analysis?: EvidenceUrlAnalysis | null;
  risk_score?: number;
  risk_level?: RiskLevel;
  recommended_action?: string;
  score_breakdown?: ScoreBreakdownItem[];
  scoring_formula?: string;
}

export interface InvestigationDetailResponse {
  investigation: InvestigationRow;
  approval: ApprovalRow | null;
}

export interface InvestigateApiResponse {
  investigation: InvestigationRow;
  approval: ApprovalRow;
  tool_trace: ToolTraceItem[];
}

export interface ApprovalDecisionResponse {
  approval: ApprovalRow;
  investigation: InvestigationRow;
  audit_log: AuditLogRow;
}

export type AppTab = "investigate" | "vendors" | "audit";
