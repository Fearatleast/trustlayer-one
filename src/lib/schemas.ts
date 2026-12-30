import { z } from "zod";

// -----------------------------------------------------------------------------
// Shared enums
// -----------------------------------------------------------------------------
export const riskLevelSchema = z.enum(["LOW", "MEDIUM", "HIGH"]);
export const investigationStatusSchema = z.enum([
  "PENDING_REVIEW",
  "BLOCKED_FRAUD",
  "HOLD_VERIFICATION",
  "CLEARED_SAFE",
  "DISMISSED",
]);
export const proposedStatusSchema = z.enum([
  "BLOCKED_FRAUD",
  "HOLD_VERIFICATION",
  "CLEARED_SAFE",
]);
export const approvalStatusSchema = z.enum(["pending", "approved", "rejected"]);
export const verificationStatusSchema = z.enum([
  "Matched",
  "Mismatched",
  "Unverified",
  "Not Available",
]);

export const uuidSchema = z.string().uuid("Invalid UUID format");

// -----------------------------------------------------------------------------
// API Request Schemas
// -----------------------------------------------------------------------------
export const createVendorSchema = z.object({
  name: z.string().trim().min(1, "Vendor name is required").max(160),
  official_bank: z.string().trim().min(1, "Official bank is required").max(80),
  official_account_number: z
    .string()
    .trim()
    .min(1, "Official account number is required")
    .max(80),
  official_account_name: z
    .string()
    .trim()
    .min(1, "Official account holder name is required")
    .max(160),
  official_domain: z
    .string()
    .trim()
    .min(1, "Official domain is required")
    .max(160),
  verified_phone: z
    .string()
    .trim()
    .min(1, "Verified phone number is required")
    .max(40),
});

export const investigateRequestSchema = z.object({
  raw_message: z
    .string()
    .trim()
    .min(5, "raw_message must be at least 5 characters")
    .max(5000),
  submitted_url: z
    .string()
    .trim()
    .url("submitted_url must be a valid URL")
    .optional()
    .or(z.literal("")),
});

export const rejectApprovalSchema = z.object({
  reason: z.string().trim().max(1000).optional(),
});

// -----------------------------------------------------------------------------
// Agent Tool Schemas
// -----------------------------------------------------------------------------
export const extractRequestDataArgsSchema = z.object({
  vendor_name: z.string().trim().nullable().optional(),
  invoice_number: z.string().trim().nullable().optional(),
  amount_idr: z.coerce.number().finite().min(0).nullable().optional(),
  requested_account_number: z.string().trim().nullable().optional(),
  requested_account_name: z.string().trim().nullable().optional(),
  url: z.string().trim().nullable().optional(),
  urgency_detected: z.boolean().default(false),
  urgency_phrases: z.array(z.string().trim()).default([]),
});

export const checkVendorRecordArgsSchema = z.object({
  vendor_name: z.string().trim().min(1, "vendor_name is required"),
  requested_account_number: z.string().trim().nullable().optional(),
  requested_account_name: z.string().trim().nullable().optional(),
});

export const checkUrlReputationArgsSchema = z.object({
  url: z.string().trim().nullable().optional(),
  official_domain: z.string().trim().nullable().optional(),
});

export const proposeIncidentActionArgsSchema = z.object({
  reasoning_summary: z
    .string()
    .trim()
    .min(1, "reasoning_summary is required")
    .max(2000),
  recommended_action: z
    .string()
    .trim()
    .min(1, "recommended_action is required")
    .max(1000),
  proposed_status: proposedStatusSchema,
  vendor_name: z.string().trim().nullable().optional(),
  invoice_number: z.string().trim().nullable().optional(),
  amount_idr: z.coerce.number().finite().min(0).nullable().optional(),
  requested_account_number: z.string().trim().nullable().optional(),
  requested_account_name: z.string().trim().nullable().optional(),
  submitted_url: z.string().trim().nullable().optional(),
  urgency_detected: z.boolean().default(false),
  urgency_phrases: z.array(z.string().trim()).default([]),
});

// -----------------------------------------------------------------------------
// Domain Types
// -----------------------------------------------------------------------------
export type RiskLevel = z.infer<typeof riskLevelSchema>;
export type InvestigationStatus = z.infer<typeof investigationStatusSchema>;
export type ProposedStatus = z.infer<typeof proposedStatusSchema>;
export type ApprovalStatus = z.infer<typeof approvalStatusSchema>;
export type VerificationStatus = z.infer<typeof verificationStatusSchema>;

export interface VendorRow {
  id: string;
  name: string;
  official_bank: string;
  official_account_number: string;
  official_account_name: string;
  official_domain: string;
  verified_phone: string;
  created_at: string;
}

export interface ScoreBreakdownItem {
  rule: string;
  points: number;
  reason: string;
  evidence: string;
}

export interface ToolTraceItem {
  tool_name: string;
  inputs: Record<string, unknown>;
  outputs: Record<string, unknown>;
  duration_ms: number;
  status: "completed" | "pending_approval" | "error";
  timestamp: string;
}

export interface InvestigationRow {
  id: string;
  raw_message: string;
  submitted_url: string | null;
  vendor_name_extracted: string | null;
  invoice_number: string | null;
  amount_idr: number | null;
  requested_account_number: string | null;
  requested_account_name: string | null;
  risk_level: RiskLevel;
  risk_score: number;
  evidence: Record<string, unknown>;
  tool_trace: ToolTraceItem[];
  status: InvestigationStatus;
  created_at: string;
}

export interface ApprovalRow {
  id: string;
  investigation_id: string;
  reasoning_summary: string;
  recommended_action: string;
  proposed_status: ProposedStatus;
  status: ApprovalStatus;
  rejection_reason: string | null;
  decided_at: string | null;
  created_at: string;
}

export interface AuditLogRow {
  id: string;
  investigation_id: string;
  approval_id: string | null;
  actor: string;
  decision: string;
  notes: string | null;
  created_at: string;
}
