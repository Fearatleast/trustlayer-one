"use client";

import { useState, type FormEvent } from "react";
import { DEMO_SCENARIOS, type DemoScenario } from "@/lib/demo-scenarios";
import {
  PROPOSED_STATUS_LABEL,
  cleanInlineMarkdown,
  formatTimestamp,
} from "@/lib/format";
import type { ApprovalRow, InvestigationRow } from "@/lib/types";
import { SegmentedRiskMeter } from "./SegmentedRiskMeter";

interface AiInvestigatorPanelProps {
  investigation: InvestigationRow | null;
  approval: ApprovalRow | null;
  rawMessage: string;
  submittedUrl: string;
  submitting: boolean;
  formError: string | null;
  onChangeRawMessage: (value: string) => void;
  onChangeSubmittedUrl: (value: string) => void;
  onLoadScenario: (scenario: DemoScenario) => void;
  onClear: () => void;
  onSubmit: (e: FormEvent) => void;
  onApprove: (approvalId: string) => Promise<{ conflict?: boolean }>;
  onReject: (
    approvalId: string,
    reason?: string
  ) => Promise<{ conflict?: boolean }>;
}

const SCENARIO_SHORT_LABEL: Record<string, string> = {
  S1: "S1 High · 92",
  S2: "S2 Unverified · 55",
  S3: "S3 Low · 12",
};

export function AiInvestigatorPanel({
  investigation,
  approval,
  rawMessage,
  submittedUrl,
  submitting,
  formError,
  onChangeRawMessage,
  onChangeSubmittedUrl,
  onLoadScenario,
  onClear,
  onSubmit,
  onApprove,
  onReject,
}: AiInvestigatorPanelProps) {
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

  return (
    <aside className="rounded-2xl border border-[#E4E8E6] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,20,0.04)] flex flex-col justify-between gap-5">
      {/* Top Section: Header + Active Verdict + Segmented Risk Meter */}
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#64706B]">
              HITL Checkpoint
            </p>
            <h2 className="mt-0.5 text-base font-semibold tracking-tight text-[#111816]">
              TrustLayer AI Investigator
            </h2>
          </div>

          {approval && (
            <span
              className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                approval.status === "pending"
                  ? "text-[#92400E] bg-[#FFFBEB] border-[#FDE68A]"
                  : approval.status === "approved"
                    ? "text-[#166534] bg-[#F0FDF4] border-[#BBF7D0]"
                    : "text-[#475569] bg-[#F1F5F9] border-[#E2E8F0]"
              }`}
            >
              {approval.status}
            </span>
          )}
        </div>

        {investigation ? (
          <div className="space-y-4 border-t border-[#E4E8E6] pt-4">
            <SegmentedRiskMeter
              score={investigation.risk_score}
              level={investigation.risk_level}
            />

            {approval && (
              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#64706B]">
                    Proposed Status
                  </span>
                  <span className="font-mono text-[11px] font-semibold text-[#111816]">
                    {PROPOSED_STATUS_LABEL[approval.proposed_status]}
                  </span>
                </div>

                <div>
                  <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#64706B]">
                    Reasoning Summary
                  </p>
                  <p className="mt-1 leading-relaxed text-[#4A5752]">
                    {cleanInlineMarkdown(approval.reasoning_summary)}
                  </p>
                </div>

                <div className="border-t border-[#E4E8E6]/70 pt-2.5">
                  <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#64706B]">
                    Recommended Action
                  </p>
                  <p className="mt-1 leading-relaxed text-[#111816]">
                    {cleanInlineMarkdown(approval.recommended_action)}
                  </p>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-xl border border-[#E4E8E6] bg-[#F7F9F8] px-4 py-5 text-xs leading-relaxed text-[#4A5752]">
            Select a saved case or run a new investigation below to inspect the
            segmented risk meter, AI reasoning summary, and human approval gate.
          </div>
        )}
      </div>

      {/* Middle Section: HITL Approval Gate (Persistent 409 slot outside ternary) */}
      {approval && (
        <div className="space-y-3 border-t border-[#E4E8E6] pt-4">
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
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void handleApprove()}
                  className="min-h-11 flex-1 rounded-xl bg-[#0F3D2E] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#16523E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D2E] focus-visible:ring-offset-2 disabled:opacity-50 cursor-pointer"
                >
                  {busy === "approve" ? "Executing..." : "Approve & Execute"}
                </button>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => setShowRejectForm(true)}
                  className="min-h-11 rounded-xl border border-[#E4E8E6] bg-white px-4 py-2 text-xs font-medium text-[#4A5752] transition-colors hover:bg-[#F7F9F8] hover:text-[#111816] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D2E] disabled:opacity-50 cursor-pointer"
                >
                  Reject / Dismiss
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                <label
                  htmlFor="rejection-reason"
                  className="block text-xs font-medium text-[#111816]"
                >
                  Rejection Reason{" "}
                  <span className="font-normal text-[#64706B]">(optional)</span>
                </label>
                <input
                  id="rejection-reason"
                  type="text"
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="e.g., Confirmed directly with vendor finance team"
                  className="w-full min-h-10 rounded-xl border border-[#E4E8E6] bg-[#F7F9F8] px-3 py-2 text-xs text-[#111816] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D2E]"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => void handleConfirmReject()}
                    className="min-h-10 flex-1 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-semibold text-[#991B1B] transition-colors hover:bg-[#FEE2E2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#991B1B] disabled:opacity-50 cursor-pointer"
                  >
                    {busy === "reject" ? "Dismissing..." : "Confirm Reject"}
                  </button>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => setShowRejectForm(false)}
                    className="min-h-10 rounded-xl border border-[#E4E8E6] bg-white px-3 py-2 text-xs font-medium text-[#4A5752] hover:bg-[#F7F9F8] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )
          ) : (
            <div className="rounded-xl border border-[#E4E8E6] bg-[#F7F9F8] px-3.5 py-2.5 text-xs text-[#4A5752] space-y-0.5">
              <p className="font-medium text-[#111816]">
                Decision locked ({approval.status.toUpperCase()})
              </p>
              <p className="text-[11px] tabular-nums">
                Decided at {formatTimestamp(approval.decided_at)} &middot; Admin
                UMKM (Demo)
              </p>
              {approval.rejection_reason && (
                <p className="text-[11px]">Reason: {approval.rejection_reason}</p>
              )}
            </div>
          )}

          <p className="text-[11px] leading-snug text-[#64706B]">
            Simulated workflow action only — does not initiate real transfers or
            alter bank records.
          </p>
        </div>
      )}

      {/* Bottom Section: Docked Quick Scenarios & Message Input */}
      <form
        onSubmit={onSubmit}
        className="space-y-3 border-t border-[#E4E8E6] pt-4"
      >
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#64706B]">
              Quick Scenarios
            </p>
            {(rawMessage || submittedUrl) && (
              <button
                type="button"
                disabled={submitting}
                onClick={onClear}
                className="text-[11px] font-medium text-[#64706B] hover:text-[#111816] cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {DEMO_SCENARIOS.map((scenario) => (
              <button
                key={scenario.id}
                type="button"
                disabled={submitting}
                onClick={() => onLoadScenario(scenario)}
                className="min-h-10 rounded-xl border border-[#E4E8E6] bg-[#F7F9F8] px-2.5 py-1.5 text-[11px] font-medium text-[#111816] tabular-nums transition-colors hover:border-[#0F3D2E] hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D2E] disabled:opacity-50 cursor-pointer"
              >
                {SCENARIO_SHORT_LABEL[scenario.code] ?? scenario.code}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[#E4E8E6] bg-[#F7F9F8] p-2.5 space-y-2 focus-within:border-[#0F3D2E] focus-within:bg-white transition-colors">
          <label htmlFor="raw-message" className="sr-only">
            Incoming payment or invoice message
          </label>
          <textarea
            id="raw-message"
            rows={4}
            value={rawMessage}
            onChange={(e) => onChangeRawMessage(e.target.value)}
            disabled={submitting}
            placeholder="Paste WhatsApp or email invoice message to investigate..."
            className="w-full resize-none bg-transparent text-xs leading-relaxed text-[#111816] placeholder:text-[#64706B] focus:outline-none disabled:opacity-60"
          />

          <label htmlFor="submitted-url" className="sr-only">
            Submitted URL (optional)
          </label>
          <input
            id="submitted-url"
            type="url"
            value={submittedUrl}
            onChange={(e) => onChangeSubmittedUrl(e.target.value)}
            disabled={submitting}
            placeholder="Optional URL (e.g., https://vendor.co.id/inv)"
            className="w-full min-h-10 border-t border-[#E4E8E6] bg-transparent pt-2 font-mono text-[11px] text-[#111816] placeholder:text-[#64706B] focus:outline-none disabled:opacity-60"
          />
        </div>

        {formError && (
          <p
            role="alert"
            className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]"
          >
            {formError}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting || rawMessage.trim().length < 5}
          className={`min-h-11 w-full rounded-xl px-4 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D2E] focus-visible:ring-offset-2 disabled:opacity-50 cursor-pointer ${
            hasPendingApproval
              ? "border border-[#111816] bg-white text-[#111816] hover:bg-[#F7F9F8]"
              : "bg-[#111816] text-white hover:bg-[#0F3D2E]"
          }`}
        >
          {submitting
            ? "Running Gemini investigation..."
            : "Run Investigation"}
        </button>
      </form>
    </aside>
  );
}
