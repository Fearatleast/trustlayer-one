"use client";

import { useState } from "react";
import type {
  InvestigationEvidence,
  InvestigationRow,
  ToolTraceItem,
  VerificationStatus,
} from "@/lib/types";
import {
  INVESTIGATION_STATUS_CLASSES,
  INVESTIGATION_STATUS_LABEL,
  RISK_BADGE_CLASSES,
  VERIFICATION_BADGE_CLASSES,
  displayOrNA,
  formatIDR,
} from "@/lib/format";
import { ToolTracePanel } from "./ToolTracePanel";

type EvidenceTab = "evidence" | "breakdown" | "trace";

interface EvidencePanelProps {
  investigation: InvestigationRow;
  trace: ToolTraceItem[];
}

function StatusBadge({ status }: { status: VerificationStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${VERIFICATION_BADGE_CLASSES[status]}`}
    >
      {status}
    </span>
  );
}

export function EvidencePanel({ investigation, trace }: EvidencePanelProps) {
  const [activeSubTab, setActiveSubTab] = useState<EvidenceTab>("evidence");

  const evidence = (investigation.evidence ?? {}) as InvestigationEvidence;
  const statuses = evidence.verification_statuses;
  const vendorStatus: VerificationStatus = statuses?.vendor_status ?? "Unverified";
  const bankStatus: VerificationStatus =
    statuses?.bank_account_status ?? "Unverified";
  const nameStatus: VerificationStatus =
    statuses?.account_name_status ?? "Unverified";
  const urlStatus: VerificationStatus =
    statuses?.url_domain_status ?? "Not Available";

  const official = evidence.official_vendor_record ?? null;
  const urlAnalysis = evidence.url_analysis ?? null;
  const breakdown = evidence.score_breakdown ?? [];
  const urgencyDetected = Boolean(evidence.urgency_detected);
  const urgencyPhrases = evidence.urgency_phrases ?? [];

  const protocolAndDomain = urlAnalysis?.domain
    ? `${urlAnalysis.protocol ?? "unknown"} // ${urlAnalysis.domain}`
    : "Not Available";

  const urlFindings = urlAnalysis?.url_checked
    ? [
        urlAnalysis.is_https === false
          ? "Unencrypted http:// protocol"
          : "Encrypted https:// protocol",
        urlAnalysis.is_xyz_tld
          ? "High-risk .xyz TLD"
          : `TLD: .${urlAnalysis.tld ?? "unknown"}`,
        `Domain match: ${urlStatus}`,
      ].join(" · ")
    : "No URL submitted for inspection.";

  const metadataItems: Array<{
    label: string;
    value: React.ReactNode;
    mono?: boolean;
  }> = [
    {
      label: "Extracted Vendor",
      value: displayOrNA(
        evidence.vendor_name ?? investigation.vendor_name_extracted
      ),
    },
    {
      label: "Invoice Number",
      value: displayOrNA(evidence.invoice_number ?? investigation.invoice_number),
      mono: true,
    },
    {
      label: "Amount (IDR)",
      value: formatIDR(evidence.amount_idr ?? investigation.amount_idr),
      mono: true,
    },
    {
      label: "Destination Account",
      value: displayOrNA(
        evidence.requested_account_number ??
          investigation.requested_account_number
      ),
      mono: true,
    },
    {
      label: "Account Holder",
      value: displayOrNA(
        evidence.requested_account_name ?? investigation.requested_account_name
      ),
    },
    {
      label: "Submitted URL",
      value: displayOrNA(evidence.submitted_url ?? investigation.submitted_url),
      mono: true,
    },
    {
      label: "Protocol & Domain",
      value: protocolAndDomain,
      mono: true,
    },
    {
      label: "Urgency Indicator",
      value: urgencyDetected ? (
        <span className="font-medium text-[#991B1B]">
          Detected
          {urgencyPhrases.length > 0 ? ` (${urgencyPhrases.join(", ")})` : ""}
        </span>
      ) : (
        <span className="text-[#4A5752]">None detected</span>
      ),
    },
  ];

  const subTabs: Array<{ id: EvidenceTab; label: string; count?: number }> = [
    { id: "evidence", label: "Evidence & Comparison" },
    { id: "breakdown", label: "Score Breakdown", count: breakdown.length },
    { id: "trace", label: "4-Tool Trace", count: trace.length },
  ];

  return (
    <section className="rounded-2xl border border-[#E4E8E6] bg-white shadow-[0_1px_2px_rgba(15,23,20,0.04)] overflow-hidden">
      {/* Compact Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5 pb-4">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#64706B]">
            Evidence &amp; Verification &middot; Case{" "}
            <span className="font-mono">{investigation.id.slice(0, 8)}</span>
          </p>
          <h2 className="mt-1 text-lg font-semibold tracking-tight text-[#111816] truncate">
            {displayOrNA(
              evidence.vendor_name ?? investigation.vendor_name_extracted
            )}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span
            className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold tabular-nums ${RISK_BADGE_CLASSES[investigation.risk_level]}`}
          >
            {investigation.risk_score}/100 &middot; {investigation.risk_level}
          </span>
          <span
            className={`rounded-md border px-2.5 py-1 text-[11px] font-medium ${INVESTIGATION_STATUS_CLASSES[investigation.status]}`}
          >
            {INVESTIGATION_STATUS_LABEL[investigation.status]}
          </span>
        </div>
      </div>

      {/* Internal Tab Switcher */}
      <div
        role="tablist"
        aria-label="Evidence workspace views"
        className="flex items-center gap-1 overflow-x-auto border-y border-[#E4E8E6] bg-[#F7F9F8] px-5 py-2"
      >
        {subTabs.map((tab) => {
          const active = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveSubTab(tab.id)}
              className={`min-h-10 shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D2E] cursor-pointer ${
                active
                  ? "bg-[#111816] text-white"
                  : "text-[#4A5752] hover:bg-white hover:text-[#111816]"
              }`}
            >
              {tab.label}
              {typeof tab.count === "number" && (
                <span
                  className={`ml-1.5 font-mono text-[11px] tabular-nums ${
                    active ? "text-white/75" : "text-[#64706B]"
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      <div className="p-5">
        {activeSubTab === "evidence" && (
          <div className="space-y-5">
            {/* Verification Status Strip */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 border-b border-[#E4E8E6] pb-4">
              <div>
                <p className="text-[10px] font-medium uppercase tracking-[0.06em] text-[#64706B] mb-1.5">
                  Vendor DB
                </p>
                <StatusBadge status={vendorStatus} />
              </div>
              <div>
                <p className="text-[10px] font-medium uppercase tracking-[0.06em] text-[#64706B] mb-1.5">
                  Bank Account
                </p>
                <StatusBadge status={bankStatus} />
              </div>
              <div>
                <p className="text-[10px] font-medium uppercase tracking-[0.06em] text-[#64706B] mb-1.5">
                  Account Name
                </p>
                <StatusBadge status={nameStatus} />
              </div>
              <div>
                <p className="text-[10px] font-medium uppercase tracking-[0.06em] text-[#64706B] mb-1.5">
                  URL Domain
                </p>
                <StatusBadge status={urlStatus} />
              </div>
            </div>

            {/* Official Record vs Submitted Request */}
            <div>
              <h3 className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#64706B] mb-2.5">
                Official Record vs. Submitted Request
              </h3>

              {!official ? (
                <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-xs leading-relaxed text-[#92400E]">
                  <strong>Unverified Vendor:</strong> No matching record exists
                  in <code className="font-mono">vendors</code> for{" "}
                  <strong>
                    {displayOrNA(
                      evidence.vendor_name ?? investigation.vendor_name_extracted
                    )}
                  </strong>
                  . Unregistered suppliers are marked <strong>Unverified</strong>{" "}
                  (not automatically Fraud) — confirm identity and bank details
                  out-of-band before payment.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[440px] text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[#E4E8E6] text-[11px] font-medium uppercase tracking-[0.06em] text-[#64706B]">
                        <th className="py-2 pr-4">Field</th>
                        <th className="py-2 pr-4">Official Record</th>
                        <th className="py-2">Submitted Request</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E8E6]">
                      <tr>
                        <td className="py-2.5 pr-4 text-[#4A5752]">
                          Bank Account
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-[#111816] tabular-nums">
                          {official.official_bank}{" "}
                          {official.official_account_number}
                        </td>
                        <td
                          className={`py-2.5 font-mono tabular-nums ${
                            bankStatus === "Mismatched"
                              ? "font-semibold text-[#991B1B]"
                              : "text-[#111816]"
                          }`}
                        >
                          {displayOrNA(
                            evidence.requested_account_number ??
                              investigation.requested_account_number
                          )}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2.5 pr-4 text-[#4A5752]">
                          Account Holder
                        </td>
                        <td className="py-2.5 pr-4 text-[#111816]">
                          {official.official_account_name}
                        </td>
                        <td
                          className={`py-2.5 ${
                            nameStatus === "Mismatched"
                              ? "font-semibold text-[#991B1B]"
                              : "text-[#111816]"
                          }`}
                        >
                          {displayOrNA(
                            evidence.requested_account_name ??
                              investigation.requested_account_name
                          )}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2.5 pr-4 text-[#4A5752]">
                          Official Domain
                        </td>
                        <td className="py-2.5 pr-4 font-mono text-[#111816]">
                          {official.official_domain}
                        </td>
                        <td
                          className={`py-2.5 font-mono ${
                            urlStatus === "Mismatched"
                              ? "font-semibold text-[#991B1B]"
                              : "text-[#111816]"
                          }`}
                        >
                          {urlAnalysis?.domain ?? "Not Available"}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2.5 pr-4 text-[#4A5752]">
                          Verified Phone
                        </td>
                        <td
                          className="py-2.5 font-mono text-[#111816]"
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

            {/* 2-Column Technical Metadata Grid */}
            <div className="border-t border-[#E4E8E6] pt-4">
              <h3 className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#64706B] mb-2.5">
                Extracted Technical Metadata
              </h3>
              <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                {metadataItems.map((item) => (
                  <div
                    key={item.label}
                    className="border-b border-[#E4E8E6]/70 pb-2"
                  >
                    <dt className="text-[10px] font-medium uppercase tracking-[0.06em] text-[#64706B]">
                      {item.label}
                    </dt>
                    <dd
                      className={`mt-0.5 text-xs text-[#111816] break-all ${
                        item.mono ? "font-mono tabular-nums" : ""
                      }`}
                    >
                      {item.value}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            {/* URL Findings & Honest Disclaimers */}
            <div className="border-t border-[#E4E8E6] pt-3.5 space-y-1.5 text-[11px] leading-relaxed text-[#64706B]">
              <p className="text-[#4A5752]">
                <span className="font-medium text-[#111816]">
                  URL Check Findings:
                </span>{" "}
                {urlFindings}
              </p>
              <p>
                {urlAnalysis?.technical_limitation ??
                  "Technical limitation: Protocol (http vs https) and domain/TLD comparison are heuristic risk indicators only and do not guarantee that a site is safe or malicious."}
              </p>
              <p>
                Risk scores are decision-support indicators only—not guarantees
                of safety or definitive proof of fraud.
              </p>
            </div>
          </div>
        )}

        {activeSubTab === "breakdown" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-xs text-[#4A5752]">
                Deterministic backend rules — final score is never decided by
                the LLM.
              </p>
              <span className="font-mono text-[11px] text-[#64706B] tabular-nums">
                floor 12 &middot; cap 100
              </span>
            </div>

            {breakdown.length === 0 ? (
              <div className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-4 text-xs text-[#166534]">
                No risk rules triggered. Applied baseline digital payment floor:{" "}
                <strong className="font-semibold tabular-nums">
                  12/100 (LOW)
                </strong>
                .
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[440px] text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#E4E8E6] text-[11px] font-medium uppercase tracking-[0.06em] text-[#64706B]">
                      <th className="py-2 pr-4">Rule</th>
                      <th className="py-2 pr-4">Reason &amp; Evidence</th>
                      <th className="py-2 text-right">Points</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E8E6]">
                    {breakdown.map((item) => (
                      <tr key={item.rule}>
                        <td className="py-3 pr-4 align-top font-mono text-[11px] font-medium text-[#111816]">
                          {item.rule}
                        </td>
                        <td className="py-3 pr-4 align-top space-y-0.5">
                          <p className="text-[#111816]">{item.reason}</p>
                          <p className="font-mono text-[11px] text-[#64706B] break-all">
                            {item.evidence}
                          </p>
                        </td>
                        <td className="py-3 align-top text-right font-mono font-semibold text-[#991B1B] tabular-nums whitespace-nowrap">
                          +{item.points}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-[#E4E8E6] bg-[#F7F9F8]">
                      <td
                        colSpan={2}
                        className="py-2.5 px-2 text-xs font-medium text-[#4A5752]"
                      >
                        Final score (clamped 12–100)
                      </td>
                      <td className="py-2.5 text-right font-mono text-sm font-bold text-[#111816] tabular-nums">
                        {investigation.risk_score}/100
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        )}

        {activeSubTab === "trace" && <ToolTracePanel trace={trace} />}
      </div>
    </section>
  );
}
