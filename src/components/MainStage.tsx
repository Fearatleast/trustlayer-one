"use client";

import { useState, type FormEvent } from "react";
import { DEMO_SCENARIOS, type DemoScenario } from "@/lib/demo-scenarios";
import {
  INVESTIGATION_STATUS_CLASSES,
  INVESTIGATION_STATUS_LABEL,
  PROPOSED_STATUS_LABEL,
  RISK_BADGE_CLASSES,
  cleanInlineMarkdown,
  displayOrNA,
  formatIDR,
  formatTimestamp,
  splitReasoningPoints,
} from "@/lib/format";
import type {
  ApprovalRow,
  InvestigationEvidence,
  InvestigationRow,
  VerificationStatus,
} from "@/lib/types";
import { SegmentedRiskMeter } from "./SegmentedRiskMeter";

interface MainStageProps {
  investigation: InvestigationRow | null;
  approval: ApprovalRow | null;
  loadingDetail: boolean;
  submitting: boolean;
  rawMessage: string;
  submittedUrl: string;
  formError: string | null;
  onChangeRawMessage: (v: string) => void;
  onChangeSubmittedUrl: (v: string) => void;
  onLoadScenario: (scenario: DemoScenario) => void;
  onSubmit: (e: FormEvent) => void;
  onNewInvestigation: () => void;
  onApprove: (approvalId: string) => Promise<{ conflict?: boolean }>;
  onReject: (
    approvalId: string,
    reason?: string
  ) => Promise<{ conflict?: boolean }>;
}

const SCENARIO_CHIP_LABEL: Record<string, string> = {
  S1: "S1 · PT Kopi Gayo (High)",
  S2: "S2 · CV Kemasan (Unverified)",
  S3: "S3 · PT Susu Segar (Low)",
};

export function MainStage({
  investigation,
  approval,
  loadingDetail,
  submitting,
  rawMessage,
  submittedUrl,
  formError,
  onChangeRawMessage,
  onChangeSubmittedUrl,
  onLoadScenario,
  onSubmit,
  onNewInvestigation,
  onApprove,
  onReject,
}: MainStageProps) {
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [conflictNotice, setConflictNotice] = useState<string | null>(null);

  const hasPendingApproval = approval?.status === "pending";

  async function handleApprove() {
    if (!approval) return;
    setBusy("approve");
    setConflictNotice(null);
    try {
      const res = await onApprove(approval.id);
      if (res.conflict) {
        setConflictNotice(
          "This approval was already processed (HTTP 409 Conflict). Reloaded latest status."
        );
      }
    } finally {
      setBusy(null);
    }
  }

  async function handleConfirmReject() {
    if (!approval) return;
    setBusy("reject");
    setConflictNotice(null);
    try {
      const res = await onReject(
        approval.id,
        rejectionReason.trim() || undefined
      );
      if (res.conflict) {
        setConflictNotice(
          "This approval was already processed (HTTP 409 Conflict). Reloaded latest status."
        );
      } else {
        setShowRejectForm(false);
        setRejectionReason("");
      }
    } finally {
      setBusy(null);
    }
  }

  const evidence = (investigation?.evidence ?? {}) as InvestigationEvidence;
  const statuses = evidence.verification_statuses;
  const bankStatus: VerificationStatus =
    statuses?.bank_account_status ?? "Unverified";
  const nameStatus: VerificationStatus =
    statuses?.account_name_status ?? "Unverified";
  const urlStatus: VerificationStatus =
    statuses?.url_domain_status ?? "Not Available";
  const official = evidence.official_vendor_record ?? null;
  const urlAnalysis = evidence.url_analysis ?? null;
  const urgencyDetected = Boolean(evidence.urgency_detected);
  const urgencyPhrases = evidence.urgency_phrases ?? [];

  const reasoningBullets = approval
    ? splitReasoningPoints(approval.reasoning_summary)
    : [];

  return (
    <section className="flex flex-col rounded-2xl border border-[#E6ECF2] bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden min-h-[540px] xl:min-h-[calc(100vh-116px)]">
      {/* Stage Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EDF1F5] px-5 py-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-sm font-semibold tracking-tight text-[#14181F]">
            AI Payment Investigator
          </h2>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#BBF7D0] bg-[#F0FDF4] px-2.5 py-0.5 text-[10px] font-medium text-[#166534]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#15803D]" />
            Connected to Gemini 3.5 Flash Lite
          </span>
        </div>

        {investigation && !submitting && (
          <button
            type="button"
            onClick={onNewInvestigation}
            className="min-h-8 rounded-lg border border-[#E6ECF2] bg-white px-2.5 py-1 text-[11px] font-medium text-[#475569] hover:bg-[#F5F7FA] hover:text-[#14181F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer"
          >
            + New Investigation
          </button>
        )}
      </div>

      {/* Loading State */}
      {submitting ? (
        <div className="workspace-ice-backdrop flex-1 flex flex-col items-center justify-center px-6 py-16 text-center space-y-3">
          <p className="text-sm font-semibold text-[#14181F]">
            Running Gemini investigation &amp; backend checks...
          </p>
          <p className="max-w-md text-xs text-[#475569]">
            Calling 4 real backend tools: extract request data, verify vendor
            directory, inspect URL indicators, and calculate deterministic risk
            score.
          </p>
          <div className="w-full max-w-sm space-y-2 pt-2">
            <div className="h-3 w-full rounded bg-white/80 animate-pulse" />
            <div className="h-3 w-4/5 mx-auto rounded bg-white/80 animate-pulse" />
          </div>
        </div>
      ) : loadingDetail ? (
        <div className="p-6 space-y-4">
          <div className="h-10 w-52 rounded-xl bg-[#F5F7FA] animate-pulse" />
          <div className="h-24 w-full rounded-xl bg-[#F5F7FA] animate-pulse" />
          <div className="h-44 w-full rounded-xl bg-[#F5F7FA] animate-pulse" />
        </div>
      ) : !investigation ? (
        /* STATE A: AIRY EMPTY / NEW INVESTIGATION COMPOSER */
        <div className="workspace-ice-backdrop flex-1 flex flex-col items-center justify-center px-6 py-12">
          <div className="w-full max-w-2xl space-y-6">
            <div className="text-center space-y-2">
              <h1 className="font-heading text-2xl sm:text-3xl font-semibold tracking-tight text-[#14181F]">
                What payment request would you like to verify?
              </h1>
              <p className="text-sm text-[#475569]">
                Paste a WhatsApp or email invoice message for deterministic
                fraud screening and human approval.
              </p>
            </div>

            {/* 3 Docked Scenario Chips */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              {DEMO_SCENARIOS.map((scenario) => (
                <button
                  key={scenario.id}
                  type="button"
                  onClick={() => onLoadScenario(scenario)}
                  className="min-h-10 rounded-full border border-[#DCE5F2] bg-white px-3.5 py-1.5 text-xs font-medium text-[#14181F] shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors hover:border-[#2563EB] hover:text-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer"
                >
                  {SCENARIO_CHIP_LABEL[scenario.code] ?? scenario.code}
                </button>
              ))}
            </div>

            {/* Clean White Rounded-2xl Composer */}
            <form
              onSubmit={onSubmit}
              className="rounded-2xl border border-[#DCE5F2] bg-white p-4 shadow-[0_4px_20px_rgba(37,99,235,0.05)] space-y-3"
            >
              <div>
                <label htmlFor="stage-raw-message" className="sr-only">
                  Incoming payment or invoice message
                </label>
                <textarea
                  id="stage-raw-message"
                  rows={5}
                  value={rawMessage}
                  onChange={(e) => onChangeRawMessage(e.target.value)}
                  placeholder="Paste WhatsApp or email invoice message here..."
                  className="w-full resize-none bg-transparent text-sm leading-relaxed text-[#14181F] placeholder:text-[#64706B] focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-3 border-t border-[#EDF1F5] pt-3 sm:flex-row sm:items-center sm:justify-between">
                <input
                  id="stage-submitted-url"
                  type="url"
                  value={submittedUrl}
                  onChange={(e) => onChangeSubmittedUrl(e.target.value)}
                  placeholder="Optional URL (e.g., https://vendor.co.id/inv)"
                  aria-label="Submitted URL (optional)"
                  className="min-h-10 flex-1 rounded-xl border border-[#E6ECF2] bg-[#F8FAFC] px-3 py-1.5 font-mono text-xs text-[#14181F] placeholder:text-[#64706B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                />
                <button
                  type="submit"
                  disabled={rawMessage.trim().length < 5}
                  className="min-h-10 shrink-0 rounded-xl bg-[#2563EB] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 disabled:opacity-45 cursor-pointer"
                >
                  Run Investigation
                </button>
              </div>

              {formError && (
                <p
                  role="alert"
                  className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]"
                >
                  {formError}
                </p>
              )}
            </form>
          </div>
        </div>
      ) : (
        /* STATE B: ACTIVE CASE */
        <div className="flex-1 divide-y divide-[#EDF1F5] overflow-y-auto">
          {/* 1. Verdict Strip */}
          <div className="px-6 py-4 space-y-2">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex flex-wrap items-baseline gap-3">
                <span className="font-heading text-3xl font-bold tracking-tight text-[#14181F] tabular-nums">
                  {investigation.risk_score}
                  <span className="text-base font-medium text-[#64706B]">
                    /100
                  </span>
                </span>
                <span
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${RISK_BADGE_CLASSES[investigation.risk_level]}`}
                >
                  {investigation.risk_level} RISK
                </span>
                <span
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${INVESTIGATION_STATUS_CLASSES[investigation.status]}`}
                >
                  {INVESTIGATION_STATUS_LABEL[investigation.status]}
                </span>
              </div>

              <div className="text-right text-xs tabular-nums">
                <p className="font-semibold text-[#14181F]">
                  {formatIDR(evidence.amount_idr ?? investigation.amount_idr)}
                </p>
                <p className="font-mono text-[11px] text-[#64706B]">
                  {displayOrNA(
                    evidence.invoice_number ?? investigation.invoice_number
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
              <span className="font-medium text-[#14181F]">
                {displayOrNA(
                  evidence.vendor_name ?? investigation.vendor_name_extracted
                )}
              </span>
              <span className="text-[11px] text-[#64706B]">
                Decision-support score only &middot; Unverified &ne; Fraud
              </span>
            </div>
          </div>

          {/* 2. HITL Approval Gate (Above the Fold) */}
          <div className="px-6 py-4 space-y-3.5 bg-[#FAFBFD]">
            <SegmentedRiskMeter
              score={investigation.risk_score}
              level={investigation.risk_level}
            />

            {approval && (
              <>
                <div className="space-y-1.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64706B]">
                      Agent Findings
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-[#14181F]">
                      Proposed: {PROPOSED_STATUS_LABEL[approval.proposed_status]}
                    </span>
                  </div>

                  {reasoningBullets.length > 1 ? (
                    <ul className="list-disc pl-4 space-y-1 text-[#334155] leading-relaxed">
                      {reasoningBullets.map((point, idx) => (
                        <li key={idx}>{point}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[#334155] leading-relaxed">
                      {cleanInlineMarkdown(approval.reasoning_summary)}
                    </p>
                  )}

                  <p className="pt-1 text-[#14181F]">
                    <span className="font-semibold">Recommended:</span>{" "}
                    {cleanInlineMarkdown(approval.recommended_action)}
                  </p>
                </div>

                {/* Persistent HTTP 409 Conflict slot outside ternary */}
                {conflictNotice && (
                  <div
                    role="alert"
                    className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-xs text-[#92400E]"
                  >
                    {conflictNotice}
                  </div>
                )}

                {hasPendingApproval ? (
                  !showRejectForm ? (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={busy !== null}
                        onClick={() => void handleApprove()}
                        className="min-h-11 rounded-xl bg-[#14181F] px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-offset-2 disabled:opacity-50 cursor-pointer"
                      >
                        {busy === "approve"
                          ? "Executing..."
                          : "Approve & Execute"}
                      </button>
                      <button
                        type="button"
                        disabled={busy !== null}
                        onClick={() => setShowRejectForm(true)}
                        className="min-h-11 rounded-xl border border-[#FECACA] bg-white px-4 py-2 text-xs font-medium text-[#991B1B] transition-colors hover:bg-[#FEF2F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#991B1B] disabled:opacity-50 cursor-pointer"
                      >
                        Reject / Dismiss
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2 pt-1">
                      <input
                        id="stage-rejection-reason"
                        type="text"
                        value={rejectionReason}
                        onChange={(e) => setRejectionReason(e.target.value)}
                        placeholder="Optional rejection reason..."
                        aria-label="Optional rejection reason"
                        className="w-full min-h-10 rounded-xl border border-[#E6ECF2] bg-white px-3 py-2 text-xs text-[#14181F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                      />
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={busy !== null}
                          onClick={() => void handleConfirmReject()}
                          className="min-h-10 rounded-xl bg-[#991B1B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7F1D1D] disabled:opacity-50 cursor-pointer"
                        >
                          {busy === "reject" ? "Dismissing..." : "Confirm Reject"}
                        </button>
                        <button
                          type="button"
                          disabled={busy !== null}
                          onClick={() => setShowRejectForm(false)}
                          className="min-h-10 rounded-xl border border-[#E6ECF2] bg-white px-3 py-2 text-xs font-medium text-[#475569] hover:bg-[#F5F7FA] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )
                ) : (
                  <div className="rounded-xl border border-[#E6ECF2] bg-white px-3.5 py-2 text-xs text-[#475569] flex flex-wrap items-center justify-between gap-2">
                    <span>
                      <strong className="text-[#14181F]">
                        Decision locked ({approval.status.toUpperCase()})
                      </strong>
                      {approval.rejection_reason
                        ? ` — ${approval.rejection_reason}`
                        : ""}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-[#64706B]">
                      {formatTimestamp(approval.decided_at)}
                    </span>
                  </div>
                )}

                <p className="text-[11px] text-[#64706B]">
                  Simulated workflow action only — does not initiate real
                  transfers or alter bank records.
                </p>
              </>
            )}
          </div>

          {/* 3. Official Record vs Submitted Request Table */}
          <div className="px-6 py-4">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64706B] mb-2.5">
              Official Record vs. Submitted Request
            </h3>

            {!official ? (
              <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs text-[#92400E]">
                <strong>Unverified Vendor:</strong> Not found in the official{" "}
                <code className="font-mono">vendors</code> directory (Unverified,
                not automatically Fraud). Confirm identity and account directly
                before paying.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[440px] text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#E6ECF2] text-[11px] font-medium uppercase tracking-[0.06em] text-[#64706B]">
                      <th className="py-2 pr-4">Field</th>
                      <th className="py-2 pr-4">Official Record</th>
                      <th className="py-2">Submitted Request</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EDF1F5]">
                    <tr
                      className={
                        bankStatus === "Mismatched" ? "bg-[#FEF2F2]/60" : ""
                      }
                    >
                      <td className="py-2.5 pr-4 pl-2 text-[#475569]">
                        Bank Account
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-[#14181F] tabular-nums">
                        {official.official_bank}{" "}
                        {official.official_account_number}
                      </td>
                      <td
                        className={`py-2.5 pr-2 font-mono tabular-nums ${
                          bankStatus === "Mismatched"
                            ? "font-semibold text-[#991B1B]"
                            : "text-[#14181F]"
                        }`}
                      >
                        {displayOrNA(
                          evidence.requested_account_number ??
                            investigation.requested_account_number
                        )}
                      </td>
                    </tr>
                    <tr
                      className={
                        nameStatus === "Mismatched" ? "bg-[#FEF2F2]/60" : ""
                      }
                    >
                      <td className="py-2.5 pr-4 pl-2 text-[#475569]">
                        Account Holder
                      </td>
                      <td className="py-2.5 pr-4 text-[#14181F]">
                        {official.official_account_name}
                      </td>
                      <td
                        className={`py-2.5 pr-2 ${
                          nameStatus === "Mismatched"
                            ? "font-semibold text-[#991B1B]"
                            : "text-[#14181F]"
                        }`}
                      >
                        {displayOrNA(
                          evidence.requested_account_name ??
                            investigation.requested_account_name
                        )}
                      </td>
                    </tr>
                    <tr
                      className={
                        urlStatus === "Mismatched" ? "bg-[#FEF2F2]/60" : ""
                      }
                    >
                      <td className="py-2.5 pr-4 pl-2 text-[#475569]">
                        Official Domain
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-[#14181F]">
                        {official.official_domain}
                      </td>
                      <td
                        className={`py-2.5 pr-2 font-mono ${
                          urlStatus === "Mismatched"
                            ? "font-semibold text-[#991B1B]"
                            : "text-[#14181F]"
                        }`}
                      >
                        {urlAnalysis?.domain ?? "Not Available"}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-4 pl-2 text-[#475569]">
                        Verified Phone
                      </td>
                      <td
                        className="py-2.5 pr-2 font-mono text-[#14181F]"
                        colSpan={2}
                      >
                        {official.verified_phone}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* 4. Technical Metadata & URL Analysis (2-Column Flat Grid) */}
          <div className="px-6 py-4 space-y-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#64706B]">
              Technical Metadata &amp; URL Analysis
            </h3>
            <dl className="grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2 text-xs">
              <div>
                <dt className="text-[10px] font-medium uppercase tracking-[0.06em] text-[#64706B]">
                  Submitted URL
                </dt>
                <dd className="mt-0.5 font-mono text-[#14181F] break-all">
                  {displayOrNA(
                    evidence.submitted_url ?? investigation.submitted_url
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-medium uppercase tracking-[0.06em] text-[#64706B]">
                  Protocol &amp; Domain
                </dt>
                <dd className="mt-0.5 font-mono text-[#14181F] break-all">
                  {urlAnalysis?.domain
                    ? `${urlAnalysis.protocol ?? "unknown"} // ${urlAnalysis.domain}`
                    : "Not Available"}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-medium uppercase tracking-[0.06em] text-[#64706B]">
                  Urgency Indicator
                </dt>
                <dd className="mt-0.5 text-[#14181F]">
                  {urgencyDetected ? (
                    <span className="font-medium text-[#991B1B]">
                      Detected
                      {urgencyPhrases.length > 0
                        ? ` (${urgencyPhrases.join(", ")})`
                        : ""}
                    </span>
                  ) : (
                    "None detected"
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-medium uppercase tracking-[0.06em] text-[#64706B]">
                  Destination Account
                </dt>
                <dd className="mt-0.5 font-mono text-[#14181F] tabular-nums">
                  {displayOrNA(
                    evidence.requested_account_number ??
                      investigation.requested_account_number
                  )}{" "}
                  &middot;{" "}
                  {displayOrNA(
                    evidence.requested_account_name ??
                      investigation.requested_account_name
                  )}
                </dd>
              </div>
            </dl>
            <p className="text-[11px] text-[#64706B]">
              URL protocol and domain/TLD checks are heuristic indicators only
              and do not guarantee that a site is safe or malicious.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
