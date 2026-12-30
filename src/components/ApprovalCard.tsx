"use client";

import { useState } from "react";
import type { ApprovalRow } from "@/lib/types";
import {
  PROPOSED_STATUS_LABEL,
  formatTimestamp,
} from "@/lib/format";

interface ApprovalCardProps {
  approval: ApprovalRow;
  onApprove: (approvalId: string) => Promise<{ conflict?: boolean }>;
  onReject: (
    approvalId: string,
    reason?: string
  ) => Promise<{ conflict?: boolean }>;
}

function cleanInlineMarkdown(text: string): string {
  return text.replace(/\*\*(.+?)\*\*/g, "$1").replace(/`([^`]+)`/g, "$1");
}

export function ApprovalCard({
  approval,
  onApprove,
  onReject,
}: ApprovalCardProps) {
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [conflictNotice, setConflictNotice] = useState<string | null>(null);

  const isPending = approval.status === "pending";

  async function handleApprove() {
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
    setBusy("reject");
    setConflictNotice(null);
    try {
      const res = await onReject(approval.id, rejectionReason.trim() || undefined);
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
    <section className="rounded-lg border border-[#E5E7EB] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] px-5 py-3.5">
        <div>
          <h3 className="text-sm font-semibold text-[#141414]">
            Human-in-the-Loop Decision Checkpoint
          </h3>
          <p className="text-xs text-[#52525B]">
            Final investigation state requires explicit admin approval.
          </p>
        </div>

        <span
          className={`rounded border px-2 py-0.5 text-[11px] font-medium uppercase ${
            approval.status === "pending"
              ? "text-[#92400E] bg-[#FFFBEB] border-[#FDE68A]"
              : approval.status === "approved"
                ? "text-[#166534] bg-[#F0FDF4] border-[#BBF7D0]"
                : "text-[#475569] bg-[#F1F5F9] border-[#E2E8F0]"
          }`}
        >
          {approval.status}
        </span>
      </div>

      <div className="px-5 py-4 space-y-4">
        <div className="space-y-2.5 text-xs">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wide text-[#6B7280]">
              Reasoning Summary
            </p>
            <p className="mt-1 leading-relaxed text-[#141414]">
              {cleanInlineMarkdown(approval.reasoning_summary)}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 pt-2 border-t border-[#E5E7EB] sm:grid-cols-12">
            <div className="sm:col-span-8">
              <p className="text-[11px] font-medium uppercase tracking-wide text-[#6B7280]">
                Recommended Action
              </p>
              <p className="mt-1 leading-relaxed text-[#141414]">
                {cleanInlineMarkdown(approval.recommended_action)}
              </p>
            </div>
            <div className="sm:col-span-4">
              <p className="text-[11px] font-medium uppercase tracking-wide text-[#6B7280]">
                Proposed Status
              </p>
              <p className="mt-1 font-mono text-xs font-semibold text-[#141414]">
                {PROPOSED_STATUS_LABEL[approval.proposed_status]}
              </p>
            </div>
          </div>
        </div>

        {/* Simulation Disclaimer */}
        <p className="border-l-2 border-[#E5E7EB] pl-3 text-[11px] text-[#6B7280]">
          Simulated workflow action only — does not initiate real transfers or
          alter bank records.
        </p>

        {conflictNotice && (
          <div
            role="alert"
            className="rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-xs text-[#92400E]"
          >
            {conflictNotice}
          </div>
        )}

        {isPending ? (
          <div className="space-y-3 pt-1">
            {!showRejectForm ? (
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void handleApprove()}
                  className="min-h-10 flex-1 rounded-md bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#172D6D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] focus-visible:ring-offset-2 disabled:opacity-50 cursor-pointer"
                >
                  {busy === "approve" ? "Executing..." : "Approve & Execute"}
                </button>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => setShowRejectForm(true)}
                  className="min-h-10 rounded-md border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-medium text-[#52525B] transition-colors hover:bg-[#F8F8F8] hover:text-[#141414] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] disabled:opacity-50 cursor-pointer"
                >
                  Reject / Dismiss
                </button>
              </div>
            ) : (
              <div className="space-y-2.5 border-t border-[#E5E7EB] pt-3">
                <label
                  htmlFor="rejection-reason"
                  className="block text-xs font-medium text-[#141414]"
                >
                  Rejection Reason{" "}
                  <span className="font-normal text-[#6B7280]">(optional)</span>
                </label>
                <input
                  id="rejection-reason"
                  type="text"
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="e.g., Confirmed directly with vendor finance team via phone"
                  className="w-full min-h-10 rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-xs text-[#141414] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A]"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => void handleConfirmReject()}
                    className="min-h-10 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-4 py-2 text-xs font-semibold text-[#991B1B] transition-colors hover:bg-[#FEE2E2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#991B1B] disabled:opacity-50 cursor-pointer"
                  >
                    {busy === "reject" ? "Dismissing..." : "Confirm Reject"}
                  </button>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => setShowRejectForm(false)}
                    className="min-h-10 rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-medium text-[#52525B] hover:bg-[#F8F8F8] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-md border border-[#E5E7EB] bg-[#F8F8F8] px-4 py-3 text-xs text-[#52525B] space-y-1">
            <p className="font-medium text-[#141414]">
              Decision locked ({approval.status.toUpperCase()})
            </p>
            <p className="tabular-nums">
              Decided at: {formatTimestamp(approval.decided_at)}
            </p>
            {approval.rejection_reason && (
              <p>Reason: {approval.rejection_reason}</p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
