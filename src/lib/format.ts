import type {
  InvestigationStatus,
  ProposedStatus,
  RiskLevel,
  VerificationStatus,
} from "./types";

export function formatIDR(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || !Number.isFinite(Number(amount))) {
    return "Not Available";
  }
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Number(amount));
}

export function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) return "Not Available";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function displayOrNA(value: string | null | undefined): string {
  if (!value || value.trim().length === 0) return "Not Available";
  return value.trim();
}

export function cleanInlineMarkdown(text: string): string {
  return text.replace(/\*\*(.+?)\*\*/g, "$1").replace(/`([^`]+)`/g, "$1");
}

/**
 * Splits a reasoning summary containing numbered items (`1. ... 2. ...`)
 * into clean scannable bullet points, stripping raw inline markdown.
 */
export function splitReasoningPoints(text: string): string[] {
  const cleaned = cleanInlineMarkdown(text).replace(/\r\n/g, "\n").trim();
  if (!cleaned) return [];

  const numberedSplit = cleaned
    .split(/(?:^|\s+)(?=\d+\.\s+)/)
    .map((part) => part.replace(/^\d+\.\s+/, "").trim())
    .filter(Boolean);

  if (numberedSplit.length >= 2) {
    return numberedSplit;
  }

  return cleaned
    .split(/\n+/)
    .map((line) => line.replace(/^[-*]\s+/, "").trim())
    .filter(Boolean);
}

export function isEnvSetupError(status: number, message: string): boolean {
  if (status === 503) return true;
  const lower = message.toLowerCase();
  return (
    lower.includes("missing supabase") ||
    lower.includes("missing gemini_api_key") ||
    lower.includes(".env.local")
  );
}

export const RISK_BADGE_CLASSES: Record<RiskLevel, string> = {
  HIGH: "text-[#991B1B] bg-[#FEF2F2] border-[#FECACA]",
  MEDIUM: "text-[#92400E] bg-[#FFFBEB] border-[#FDE68A]",
  LOW: "text-[#166534] bg-[#F0FDF4] border-[#BBF7D0]",
};

export const RISK_BAR_FILL: Record<RiskLevel, string> = {
  HIGH: "bg-[#B91C1C]",
  MEDIUM: "bg-[#D97706]",
  LOW: "bg-[#15803D]",
};

export const VERIFICATION_BADGE_CLASSES: Record<VerificationStatus, string> = {
  Matched: "text-[#166534] bg-[#F0FDF4] border-[#BBF7D0]",
  Mismatched: "text-[#991B1B] bg-[#FEF2F2] border-[#FECACA]",
  Unverified: "text-[#92400E] bg-[#FFFBEB] border-[#FDE68A]",
  "Not Available": "text-[#475569] bg-[#F1F5F9] border-[#E2E8F0]",
};

export const INVESTIGATION_STATUS_CLASSES: Record<InvestigationStatus, string> = {
  PENDING_REVIEW: "text-[#92400E] bg-[#FFFBEB] border-[#FDE68A]",
  BLOCKED_FRAUD: "text-[#991B1B] bg-[#FEF2F2] border-[#FECACA]",
  HOLD_VERIFICATION: "text-[#92400E] bg-[#FFFBEB] border-[#FDE68A]",
  CLEARED_SAFE: "text-[#166534] bg-[#F0FDF4] border-[#BBF7D0]",
  DISMISSED: "text-[#475569] bg-[#F1F5F9] border-[#E2E8F0]",
};

export const INVESTIGATION_STATUS_LABEL: Record<InvestigationStatus, string> = {
  PENDING_REVIEW: "Pending Review",
  BLOCKED_FRAUD: "Blocked (Fraud)",
  HOLD_VERIFICATION: "Hold for Verification",
  CLEARED_SAFE: "Cleared (Safe)",
  DISMISSED: "Dismissed",
};

export const PROPOSED_STATUS_LABEL: Record<ProposedStatus, string> = {
  BLOCKED_FRAUD: "Blocked (Fraud)",
  HOLD_VERIFICATION: "Hold for Verification",
  CLEARED_SAFE: "Cleared (Safe)",
};
