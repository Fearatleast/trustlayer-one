"use client";

import type { FormEvent } from "react";
import { DEMO_SCENARIOS, type DemoScenario } from "@/lib/demo-scenarios";
import {
  INVESTIGATION_STATUS_CLASSES,
  INVESTIGATION_STATUS_LABEL,
  RISK_BADGE_CLASSES,
  formatIDR,
  formatTimestamp,
} from "@/lib/format";
import type { InvestigationRow } from "@/lib/types";

interface InvestigationFormProps {
  rawMessage: string;
  submittedUrl: string;
  submitting: boolean;
  formError: string | null;
  investigations: InvestigationRow[];
  investigationsLoading: boolean;
  selectedId: string | null;
  onChangeRawMessage: (value: string) => void;
  onChangeSubmittedUrl: (value: string) => void;
  onLoadScenario: (scenario: DemoScenario) => void;
  onClear: () => void;
  onSubmit: (e: FormEvent) => void;
  onSelectInvestigation: (id: string) => void;
}

export function InvestigationForm({
  rawMessage,
  submittedUrl,
  submitting,
  formError,
  investigations,
  investigationsLoading,
  selectedId,
  onChangeRawMessage,
  onChangeSubmittedUrl,
  onLoadScenario,
  onClear,
  onSubmit,
  onSelectInvestigation,
}: InvestigationFormProps) {
  return (
    <div className="space-y-5">
      {/* Input Card */}
      <section className="rounded-lg border border-[#E5E7EB] bg-white">
        <div className="border-b border-[#E5E7EB] px-5 py-4">
          <h2 className="text-sm font-semibold text-[#141414]">
            Submit Payment or Invoice Request
          </h2>
          <p className="mt-0.5 text-xs text-[#52525B]">
            Paste a WhatsApp or email billing message for automated vendor,
            account, and URL verification.
          </p>
        </div>

        {/* One-Click Demo Scenario Presets */}
        <div className="border-b border-[#E5E7EB] bg-[#F8F8F8] px-5 py-3.5">
          <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#6B7280] mb-2">
            Demo Presets &middot; Kedai Kopi Nusantara
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {DEMO_SCENARIOS.map((scenario) => (
              <button
                key={scenario.id}
                type="button"
                disabled={submitting}
                onClick={() => onLoadScenario(scenario)}
                className="min-h-10 rounded-md border border-[#E5E7EB] bg-white px-3 py-2 text-left transition-colors hover:border-[#1E3A8A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] disabled:opacity-50 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-semibold text-[#141414]">
                    {scenario.code}
                  </span>
                  <span
                    className={`rounded border px-1.5 py-0.5 text-[10px] font-medium tabular-nums ${RISK_BADGE_CLASSES[scenario.expectedRisk]}`}
                  >
                    {scenario.expectedRisk} {scenario.expectedScore}
                  </span>
                </div>
                <p className="mt-1 text-xs font-medium text-[#141414] truncate">
                  {scenario.label}
                </p>
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={onSubmit} className="px-5 py-4 space-y-4">
          <div>
            <label
              htmlFor="raw-message"
              className="block text-xs font-medium text-[#141414] mb-1.5"
            >
              Incoming Message <span className="text-[#991B1B]">*</span>
            </label>
            <textarea
              id="raw-message"
              rows={5}
              value={rawMessage}
              onChange={(e) => onChangeRawMessage(e.target.value)}
              disabled={submitting}
              placeholder="Paste the incoming WhatsApp or email invoice message here..."
              className="w-full rounded-md border border-[#E5E7EB] bg-white px-3 py-2.5 text-sm leading-relaxed text-[#141414] placeholder:text-[#6B7280] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] disabled:bg-[#F8F8F8] disabled:opacity-70"
            />
          </div>

          <div>
            <label
              htmlFor="submitted-url"
              className="block text-xs font-medium text-[#141414] mb-1.5"
            >
              Submitted URL <span className="text-[#6B7280] font-normal">(optional)</span>
            </label>
            <input
              id="submitted-url"
              type="url"
              value={submittedUrl}
              onChange={(e) => onChangeSubmittedUrl(e.target.value)}
              disabled={submitting}
              placeholder="https://billing.vendor.co.id/invoice/123"
              className="w-full min-h-10 rounded-md border border-[#E5E7EB] bg-white px-3 py-2 font-mono text-xs text-[#141414] placeholder:text-[#6B7280] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] disabled:bg-[#F8F8F8] disabled:opacity-70"
            />
          </div>

          {formError && (
            <p
              role="alert"
              className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs text-[#991B1B]"
            >
              {formError}
            </p>
          )}

          <div className="flex items-center gap-2.5 pt-1">
            <button
              type="submit"
              disabled={submitting || rawMessage.trim().length < 5}
              className="min-h-10 flex-1 rounded-md bg-[#1E3A8A] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#172D6D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] focus-visible:ring-offset-2 disabled:opacity-50 cursor-pointer"
            >
              {submitting
                ? "Running Gemini investigation & backend checks..."
                : "Run Investigation"}
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={onClear}
              className="min-h-10 rounded-md border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-medium text-[#52525B] transition-colors hover:bg-[#F8F8F8] hover:text-[#141414] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] disabled:opacity-50 cursor-pointer"
            >
              Clear
            </button>
          </div>
        </form>
      </section>

      {/* Recent Investigations Queue */}
      <section className="rounded-lg border border-[#E5E7EB] bg-white">
        <div className="flex items-center justify-between border-b border-[#E5E7EB] px-5 py-3.5">
          <h2 className="text-sm font-semibold text-[#141414]">
            Recent Investigations
          </h2>
          <span className="text-xs text-[#6B7280] tabular-nums">
            {investigations.length} saved
          </span>
        </div>

        {investigationsLoading ? (
          <div className="divide-y divide-[#E5E7EB]">
            {[1, 2, 3].map((row) => (
              <div key={row} className="px-5 py-3.5 space-y-2">
                <div className="h-4 w-44 rounded bg-neutral-200 animate-pulse" />
                <div className="h-3 w-28 rounded bg-neutral-100 animate-pulse" />
              </div>
            ))}
          </div>
        ) : investigations.length === 0 ? (
          <div className="px-5 py-8 text-center">
            <p className="text-sm font-medium text-[#141414]">
              No investigations recorded yet
            </p>
            <p className="mt-1 text-xs text-[#52525B]">
              Run your first check using a Kedai Kopi Nusantara demo preset.
            </p>
            <button
              type="button"
              onClick={() => onLoadScenario(DEMO_SCENARIOS[0])}
              className="mt-4 min-h-10 rounded-md border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-medium text-[#1E3A8A] transition-colors hover:bg-[#F8F8F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E3A8A] cursor-pointer"
            >
              Load S1 Demo Scenario
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-[#E5E7EB] max-h-[380px] overflow-y-auto">
            {investigations.map((item) => {
              const isSelected = item.id === selectedId;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onSelectInvestigation(item.id)}
                    className={`w-full min-h-10 px-5 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1E3A8A] cursor-pointer ${
                      isSelected ? "bg-[#F8F8F8]" : "bg-white hover:bg-[#F8F8F8]/70"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs font-semibold text-[#141414] truncate">
                        {item.vendor_name_extracted || "Unknown Vendor"}
                      </p>
                      <span
                        className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${RISK_BADGE_CLASSES[item.risk_level]}`}
                      >
                        {item.risk_score}/100 {item.risk_level}
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6B7280]">
                      <span className="tabular-nums">
                        {formatIDR(item.amount_idr)} &middot;{" "}
                        <span className="font-mono">
                          {item.invoice_number || "No invoice"}
                        </span>
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${INVESTIGATION_STATUS_CLASSES[item.status]}`}
                      >
                        {INVESTIGATION_STATUS_LABEL[item.status]}
                      </span>
                    </div>
                    <p className="mt-1 text-[10px] text-[#6B7280] tabular-nums">
                      {formatTimestamp(item.created_at)}
                    </p>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
