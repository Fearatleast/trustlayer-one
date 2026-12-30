"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import type {
  AppTab,
  ApprovalRow,
  AuditLogRow,
  InvestigationRow,
  ToolTraceItem,
  VendorRow,
} from "@/lib/types";
import { DEMO_SCENARIOS, type DemoScenario } from "@/lib/demo-scenarios";
import {
  INVESTIGATION_STATUS_LABEL,
  RISK_BADGE_CLASSES,
  formatIDR,
  isEnvSetupError,
} from "@/lib/format";
import { HeroRibbonSvg } from "./HeroRibbonSvg";
import { EvidencePanel } from "./EvidencePanel";
import { AiInvestigatorPanel } from "./AiInvestigatorPanel";
import { VendorRegistry } from "./VendorRegistry";
import { AuditHistory } from "./AuditHistory";

interface BannerNotice {
  kind: "success" | "error";
  text: string;
}

export function AppShell() {
  const [activeTab, setActiveTab] = useState<AppTab>("investigate");

  // Server data
  const [vendors, setVendors] = useState<VendorRow[]>([]);
  const [investigations, setInvestigations] = useState<InvestigationRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);

  const [loadingVendors, setLoadingVendors] = useState(true);
  const [loadingInvestigations, setLoadingInvestigations] = useState(true);
  const [loadingAuditLogs, setLoadingAuditLogs] = useState(true);

  const [vendorsError, setVendorsError] = useState<string | null>(null);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [envWarning, setEnvWarning] = useState<string | null>(null);
  const [notice, setNotice] = useState<BannerNotice | null>(null);

  // Investigation Center state
  const [rawMessage, setRawMessage] = useState("");
  const [submittedUrl, setSubmittedUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [selectedInvestigation, setSelectedInvestigation] =
    useState<InvestigationRow | null>(null);
  const [selectedApproval, setSelectedApproval] = useState<ApprovalRow | null>(
    null
  );
  const [activeTrace, setActiveTrace] = useState<ToolTraceItem[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [autoSelectedOnce, setAutoSelectedOnce] = useState(false);

  const fetchVendors = useCallback(async () => {
    setLoadingVendors(true);
    setVendorsError(null);
    try {
      const res = await fetch("/api/vendors", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        const msg = json?.error || "Failed to load vendors.";
        setVendorsError(msg);
        if (isEnvSetupError(res.status, msg)) setEnvWarning(msg);
        return;
      }
      setVendors(json.data ?? []);
    } catch {
      setVendorsError("Network error while loading vendors.");
    } finally {
      setLoadingVendors(false);
    }
  }, []);

  const fetchInvestigations = useCallback(async () => {
    setLoadingInvestigations(true);
    try {
      const res = await fetch("/api/investigations", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        const msg = json?.error || "Failed to load investigations.";
        if (isEnvSetupError(res.status, msg)) setEnvWarning(msg);
        return;
      }
      setInvestigations(json.data ?? []);
    } finally {
      setLoadingInvestigations(false);
    }
  }, []);

  const fetchAuditLogs = useCallback(async () => {
    setLoadingAuditLogs(true);
    setAuditError(null);
    try {
      const res = await fetch("/api/audit-logs", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        const msg = json?.error || "Failed to load audit logs.";
        setAuditError(msg);
        if (isEnvSetupError(res.status, msg)) setEnvWarning(msg);
        return;
      }
      setAuditLogs(json.data ?? []);
    } catch {
      setAuditError("Network error while loading audit logs.");
    } finally {
      setLoadingAuditLogs(false);
    }
  }, []);

  const refreshAll = useCallback(async () => {
    setEnvWarning(null);
    await Promise.all([fetchVendors(), fetchInvestigations(), fetchAuditLogs()]);
  }, [fetchVendors, fetchInvestigations, fetchAuditLogs]);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  const loadInvestigationDetail = useCallback(async (id: string) => {
    setLoadingDetail(true);
    try {
      const res = await fetch(`/api/investigations/${id}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        setNotice({
          kind: "error",
          text: json?.error || "Failed to load investigation details.",
        });
        return;
      }
      setSelectedInvestigation(json.investigation);
      setSelectedApproval(json.approval ?? null);
      setActiveTrace(json.investigation?.tool_trace ?? []);
    } catch {
      setNotice({
        kind: "error",
        text: "Network error while loading investigation details.",
      });
    } finally {
      setLoadingDetail(false);
    }
  }, []);

  // Auto-open the highest-risk (or most recent) investigation on initial load
  useEffect(() => {
    if (autoSelectedOnce || selectedInvestigation || investigations.length === 0) {
      return;
    }
    const prioritized =
      investigations.find((i) => i.risk_level === "HIGH") ?? investigations[0];
    setAutoSelectedOnce(true);
    void loadInvestigationDetail(prioritized.id);
  }, [autoSelectedOnce, investigations, selectedInvestigation, loadInvestigationDetail]);

  const summary = useMemo(() => {
    const totalInvestigations = investigations.length;
    const pendingApprovals = investigations.filter(
      (i) => i.status === "PENDING_REVIEW"
    ).length;
    const highRiskCases = investigations.filter(
      (i) => i.risk_level === "HIGH"
    ).length;
    const registeredVendors = vendors.length;

    return {
      totalInvestigations,
      pendingApprovals,
      highRiskCases,
      registeredVendors,
    };
  }, [investigations, vendors]);

  function handleLoadScenario(scenario: DemoScenario) {
    setRawMessage(scenario.raw_message);
    setSubmittedUrl(scenario.submitted_url);
    setFormError(null);
    setActiveTab("investigate");
  }

  function handleClearForm() {
    setRawMessage("");
    setSubmittedUrl("");
    setFormError(null);
  }

  async function handleRunInvestigation(e: FormEvent) {
    e.preventDefault();
    const trimmedMessage = rawMessage.trim();
    if (trimmedMessage.length < 5) {
      setFormError("Please enter at least 5 characters for the message.");
      return;
    }

    setFormError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/agent/investigate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          raw_message: trimmedMessage,
          submitted_url: submittedUrl.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        const msg = json?.error || "Investigation failed.";
        setFormError(msg);
        if (isEnvSetupError(res.status, msg)) setEnvWarning(msg);
        return;
      }

      setSelectedInvestigation(json.investigation);
      setSelectedApproval(json.approval ?? null);
      setActiveTrace(json.tool_trace ?? []);
      setNotice({
        kind: "success",
        text: `Investigation complete (${json.investigation.risk_score}/100 ${json.investigation.risk_level}). Review the HITL checkpoint before taking action.`,
      });
      await fetchInvestigations();
    } catch {
      setFormError("Network error while running Gemini investigation.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleApprove(
    approvalId: string
  ): Promise<{ conflict?: boolean }> {
    try {
      const res = await fetch(`/api/approvals/${approvalId}/approve`, {
        method: "POST",
      });
      const json = await res.json();
      if (res.status === 409) {
        if (selectedInvestigation) {
          await loadInvestigationDetail(selectedInvestigation.id);
        }
        await refreshAll();
        return { conflict: true };
      }
      if (!res.ok) {
        setNotice({
          kind: "error",
          text: json?.error || "Failed to approve action.",
        });
        return {};
      }
      setSelectedApproval(json.approval);
      setSelectedInvestigation(json.investigation);
      setNotice({
        kind: "success",
        text: `Approved & executed (${json.investigation.status}). Audit log entry saved.`,
      });
      await Promise.all([fetchInvestigations(), fetchAuditLogs()]);
      return {};
    } catch {
      setNotice({
        kind: "error",
        text: "Network error while approving action.",
      });
      return {};
    }
  }

  async function handleReject(
    approvalId: string,
    reason?: string
  ): Promise<{ conflict?: boolean }> {
    try {
      const res = await fetch(`/api/approvals/${approvalId}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      });
      const json = await res.json();
      if (res.status === 409) {
        if (selectedInvestigation) {
          await loadInvestigationDetail(selectedInvestigation.id);
        }
        await refreshAll();
        return { conflict: true };
      }
      if (!res.ok) {
        setNotice({
          kind: "error",
          text: json?.error || "Failed to reject action.",
        });
        return {};
      }
      setSelectedApproval(json.approval);
      setSelectedInvestigation(json.investigation);
      setNotice({
        kind: "success",
        text: "Investigation dismissed and logged in Audit History.",
      });
      await Promise.all([fetchInvestigations(), fetchAuditLogs()]);
      return {};
    } catch {
      setNotice({
        kind: "error",
        text: "Network error while rejecting action.",
      });
      return {};
    }
  }

  async function handleCreateVendor(input: {
    name: string;
    official_bank: string;
    official_account_number: string;
    official_account_name: string;
    official_domain: string;
    verified_phone: string;
  }): Promise<{ ok: boolean; error?: string }> {
    try {
      const res = await fetch("/api/vendors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const json = await res.json();
      if (!res.ok) {
        return { ok: false, error: json?.error || "Failed to add vendor." };
      }
      setNotice({
        kind: "success",
        text: `Official vendor "${input.name}" added to registry.`,
      });
      await fetchVendors();
      return { ok: true };
    } catch {
      return { ok: false, error: "Network error while creating vendor." };
    }
  }

  function handleOpenInvestigationFromAudit(investigationId: string) {
    setActiveTab("investigate");
    void loadInvestigationDetail(investigationId);
  }

  const tabs: Array<{ id: AppTab; label: string; count?: number }> = [
    {
      id: "investigate",
      label: "Investigation Center",
      count: investigations.length,
    },
    { id: "vendors", label: "Vendor Registry", count: vendors.length },
    { id: "audit", label: "Audit History", count: auditLogs.length },
  ];

  const kpiCards = [
    {
      label: "Total Investigations",
      value: summary.totalInvestigations,
      loading: loadingInvestigations,
      suffix: "cases",
    },
    {
      label: "Pending Approvals",
      value: summary.pendingApprovals,
      loading: loadingInvestigations,
      suffix: "awaiting",
      badge:
        summary.pendingApprovals > 0
          ? {
              text: "Action needed",
              className:
                "text-[#92400E] bg-[#FFFBEB] border-[#FDE68A]",
            }
          : undefined,
    },
    {
      label: "High Risk Cases",
      value: summary.highRiskCases,
      loading: loadingInvestigations,
      suffix: "flagged",
      tone: summary.highRiskCases > 0 ? "text-[#991B1B]" : "text-[#111816]",
    },
    {
      label: "Registered Vendors",
      value: summary.registeredVendors,
      loading: loadingVendors,
      suffix: "verified",
    },
  ];

  return (
    <div className="min-h-screen bg-[#F2F4F3] px-4 py-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[1400px] space-y-4">
        {/* Floating Glass Top Bar (ONLY backdrop-blur-md surface) */}
        <header className="sticky top-3 z-30 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/80 bg-white/75 px-4 py-2.5 shadow-[0_1px_2px_rgba(15,23,20,0.04)] backdrop-blur-md">
          {/* Left: Minimal Geometric Brand Mark + Wordmark */}
          <div className="flex items-center gap-2.5">
            <svg
              width="28"
              height="28"
              viewBox="0 0 28 28"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect width="28" height="28" rx="8" fill="#0F3D2E" />
              <path
                d="M14 6.5L20 9.2V14.2C20 17.8 17.4 20.6 14 21.8C10.6 20.6 8 17.8 8 14.2V9.2L14 6.5Z"
                stroke="#FFFFFF"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <path
                d="M11.5 14.2L13.3 16L16.8 12.5"
                stroke="#FFFFFF"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="font-heading text-sm font-semibold tracking-tight text-[#111816]">
              TrustLayer One
            </span>
          </div>

          {/* Center: 3 Real Tab Pills */}
          <nav
            aria-label="Workspace views"
            className="flex items-center gap-1 overflow-x-auto"
          >
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-10 shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D2E] cursor-pointer ${
                    isActive
                      ? "bg-[#111816] text-white font-semibold"
                      : "text-[#4A5752] hover:bg-[#F2F4F3] hover:text-[#111816]"
                  }`}
                >
                  {tab.label}
                  {typeof tab.count === "number" && (
                    <span
                      className={`ml-1.5 font-mono text-[11px] tabular-nums ${
                        isActive ? "text-white/75" : "text-[#64706B]"
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right: Workspace Chip */}
          <div className="flex items-center gap-2">
            <span className="hidden md:inline-flex items-center rounded-xl bg-[#111816] px-3 py-1.5 text-[11px] font-medium text-white">
              Kedai Kopi Nusantara &middot; Live Demo
            </span>
            <button
              type="button"
              onClick={() => void refreshAll()}
              className="min-h-10 rounded-xl border border-[#E4E8E6] bg-white px-3 py-1.5 text-xs font-medium text-[#111816] transition-colors hover:bg-[#F7F9F8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D2E] cursor-pointer"
            >
              Refresh
            </button>
          </div>
        </header>

        {/* Missing env setup banner */}
        {envWarning && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] px-5 py-3.5 text-xs text-[#92400E]">
            <p>
              <strong>Environment setup required:</strong> {envWarning} Copy{" "}
              <code className="font-mono">.env.example</code> to{" "}
              <code className="font-mono">.env.local</code>, add your Supabase
              &amp; Gemini keys, run{" "}
              <code className="font-mono">supabase/schema.sql</code> +{" "}
              <code className="font-mono">supabase/seed.sql</code>, then click
              Retry.
            </p>
            <button
              type="button"
              onClick={() => void refreshAll()}
              className="min-h-10 shrink-0 rounded-xl border border-[#FDE68A] bg-white px-3.5 py-1.5 text-xs font-medium text-[#92400E] hover:bg-[#FEF3C7] cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* Inline action feedback */}
        {notice && (
          <div
            role="status"
            className={`flex items-center justify-between gap-4 rounded-2xl border px-5 py-3 text-xs ${
              notice.kind === "success"
                ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]"
                : "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]"
            }`}
          >
            <span>{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="min-h-10 px-2 text-[11px] font-medium underline underline-offset-2 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* TAB 1: INVESTIGATION CENTER — EXECUTIVE BENTO GRID */}
        {activeTab === "investigate" && (
          <main className="space-y-4">
            {/* Editorial Hero Header Band with Sculptural Emerald SVG Accent */}
            <section className="relative overflow-hidden rounded-2xl border border-[#E4E8E6] bg-white px-6 py-7 sm:px-8 sm:py-8 shadow-[0_1px_2px_rgba(15,23,20,0.04)]">
              <div className="pointer-events-none select-none absolute inset-y-0 right-0 w-[62%] max-w-[680px] hidden sm:block">
                <HeroRibbonSvg />
              </div>
              <div className="relative z-10 max-w-xl">
                <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#0F3D2E] mb-2">
                  Tech League 2026 &middot; GDGoC IPB
                </p>
                <h1 className="font-heading font-light text-4xl lg:text-[52px] leading-[1.05] tracking-[-0.03em] text-[#111816]">
                  Verify before
                  <br />
                  you trust
                </h1>
                <p className="mt-3 text-sm text-[#4A5752]">
                  AI-assisted payment fraud screening with deterministic risk
                  scoring and human approval.
                </p>
              </div>
            </section>

            {/* Main Desktop Bento Grid (8 + 4) */}
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-12 items-start">
              {/* Left + Center Area (8 cols) */}
              <div className="xl:col-span-8 flex flex-col gap-4">
                {/* 4-Column Live KPI Row */}
                <section
                  aria-label="Live metrics"
                  className="grid grid-cols-2 lg:grid-cols-4 gap-3"
                >
                  {kpiCards.map((stat) => (
                    <div
                      key={stat.label}
                      className="min-h-[112px] rounded-2xl border border-[#E4E8E6] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,20,0.04)] flex flex-col justify-between"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#64706B]">
                          {stat.label}
                        </p>
                        {stat.badge && (
                          <span
                            className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${stat.badge.className}`}
                          >
                            {stat.badge.text}
                          </span>
                        )}
                      </div>

                      {stat.loading ? (
                        <div className="h-9 w-16 rounded-lg bg-[#F2F4F3] animate-pulse" />
                      ) : (
                        <div className="flex items-baseline gap-1.5">
                          <span
                            className={`font-heading font-normal text-3xl lg:text-4xl tracking-tight tabular-nums ${
                              stat.tone ?? "text-[#111816]"
                            }`}
                          >
                            {stat.value}
                          </span>
                          <span className="text-xs text-[#64706B]">
                            {stat.suffix}
                          </span>
                        </div>
                      )}
                    </div>
                  ))}
                </section>

                {/* Lower Split: Needs Attention (4) + Evidence Workspace (8) */}
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
                  {/* Needs Attention Queue */}
                  <section className="lg:col-span-4 rounded-2xl border border-[#E4E8E6] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,20,0.04)]">
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <h2 className="text-sm font-semibold tracking-tight text-[#111816]">
                        Needs Attention
                      </h2>
                      <span className="font-mono text-[11px] text-[#64706B] tabular-nums">
                        {investigations.length}
                      </span>
                    </div>

                    {loadingInvestigations ? (
                      <div className="space-y-2.5">
                        {[1, 2, 3].map((row) => (
                          <div
                            key={row}
                            className="h-20 rounded-xl bg-[#F2F4F3] animate-pulse"
                          />
                        ))}
                      </div>
                    ) : investigations.length === 0 ? (
                      <div className="rounded-xl bg-[#F7F9F8] px-4 py-8 text-center">
                        <p className="text-xs font-medium text-[#111816]">
                          No investigations yet
                        </p>
                        <p className="mt-1 text-[11px] text-[#64706B]">
                          Load a quick scenario in the AI Investigator panel.
                        </p>
                        <button
                          type="button"
                          onClick={() => handleLoadScenario(DEMO_SCENARIOS[0])}
                          className="mt-3 min-h-10 rounded-xl bg-[#0F3D2E] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#16523E] cursor-pointer"
                        >
                          Load S1 Preset
                        </button>
                      </div>
                    ) : (
                      <ul className="space-y-2 max-h-[540px] overflow-y-auto pr-0.5">
                        {investigations.map((item) => {
                          const isSelected =
                            item.id === selectedInvestigation?.id;
                          return (
                            <li key={item.id}>
                              <button
                                type="button"
                                onClick={() =>
                                  void loadInvestigationDetail(item.id)
                                }
                                className={`w-full min-h-11 rounded-xl p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D2E] cursor-pointer ${
                                  isSelected
                                    ? "bento-priority-surface text-white"
                                    : "bg-[#F7F9F8] text-[#111816] hover:bg-[#EFF3F1]"
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <p
                                    className={`text-xs font-semibold truncate ${
                                      isSelected
                                        ? "text-white"
                                        : "text-[#111816]"
                                    }`}
                                  >
                                    {item.vendor_name_extracted ||
                                      "Unknown Vendor"}
                                  </p>
                                  <span
                                    className={`shrink-0 rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${
                                      isSelected
                                        ? "border-white/25 bg-white/15 text-white"
                                        : RISK_BADGE_CLASSES[item.risk_level]
                                    }`}
                                  >
                                    {item.risk_score}
                                  </span>
                                </div>

                                <div
                                  className={`mt-1.5 flex items-center justify-between gap-2 text-[11px] tabular-nums ${
                                    isSelected
                                      ? "text-white/80"
                                      : "text-[#64706B]"
                                  }`}
                                >
                                  <span className="truncate font-mono">
                                    {item.invoice_number || "No invoice"}
                                  </span>
                                  <span>{item.risk_level}</span>
                                </div>

                                <div
                                  className={`mt-1 flex items-center justify-between gap-2 text-[11px] tabular-nums ${
                                    isSelected
                                      ? "text-white/70"
                                      : "text-[#64706B]"
                                  }`}
                                >
                                  <span>{formatIDR(item.amount_idr)}</span>
                                  <span className="truncate">
                                    {INVESTIGATION_STATUS_LABEL[item.status]}
                                  </span>
                                </div>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </section>

                  {/* Center Evidence & Verification Workspace */}
                  <div className="lg:col-span-8">
                    {submitting ? (
                      <section className="rounded-2xl border border-[#E4E8E6] bg-white px-6 py-16 text-center shadow-[0_1px_2px_rgba(15,23,20,0.04)] space-y-3">
                        <p className="text-sm font-semibold text-[#111816]">
                          Running Gemini investigation &amp; backend checks...
                        </p>
                        <p className="mx-auto max-w-md text-xs text-[#4A5752]">
                          Extracting invoice fields, querying the official
                          vendor directory, inspecting URL indicators, and
                          computing the deterministic risk score.
                        </p>
                        <div className="mx-auto max-w-sm space-y-2 pt-2">
                          <div className="h-3 w-full rounded bg-[#F2F4F3] animate-pulse" />
                          <div className="h-3 w-4/5 mx-auto rounded bg-[#F2F4F3] animate-pulse" />
                        </div>
                      </section>
                    ) : loadingDetail ? (
                      <section className="rounded-2xl border border-[#E4E8E6] bg-white p-6 space-y-4 shadow-[0_1px_2px_rgba(15,23,20,0.04)]">
                        <div className="h-7 w-48 rounded-lg bg-[#F2F4F3] animate-pulse" />
                        <div className="h-4 w-full rounded bg-[#F2F4F3] animate-pulse" />
                        <div className="h-40 w-full rounded-xl bg-[#F2F4F3] animate-pulse" />
                      </section>
                    ) : !selectedInvestigation ? (
                      <section className="rounded-2xl border border-[#E4E8E6] bg-white px-6 py-16 text-center shadow-[0_1px_2px_rgba(15,23,20,0.04)]">
                        <h2 className="text-base font-semibold text-[#111816]">
                          No investigation selected
                        </h2>
                        <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#4A5752]">
                          Load one of the Kedai Kopi Nusantara quick scenarios
                          on the right or click a saved case in Needs Attention
                          to inspect structured evidence and score breakdown.
                        </p>
                        <button
                          type="button"
                          onClick={() => handleLoadScenario(DEMO_SCENARIOS[0])}
                          className="mt-5 min-h-10 rounded-xl bg-[#0F3D2E] px-4 py-2 text-xs font-semibold text-white hover:bg-[#16523E] cursor-pointer"
                        >
                          Load S1 Demo Scenario
                        </button>
                      </section>
                    ) : (
                      <EvidencePanel
                        investigation={selectedInvestigation}
                        trace={activeTrace}
                      />
                    )}
                  </div>
                </div>
              </div>

              {/* Right Full-Height Panel: AI Investigator & HITL Approval Gate (4 cols) */}
              <div className="xl:col-span-4 xl:sticky xl:top-20">
                <AiInvestigatorPanel
                  investigation={selectedInvestigation}
                  approval={selectedApproval}
                  rawMessage={rawMessage}
                  submittedUrl={submittedUrl}
                  submitting={submitting}
                  formError={formError}
                  onChangeRawMessage={setRawMessage}
                  onChangeSubmittedUrl={setSubmittedUrl}
                  onLoadScenario={handleLoadScenario}
                  onClear={handleClearForm}
                  onSubmit={handleRunInvestigation}
                  onApprove={handleApprove}
                  onReject={handleReject}
                />
              </div>
            </div>
          </main>
        )}

        {/* TAB 2: VENDOR REGISTRY */}
        {activeTab === "vendors" && (
          <main>
            <VendorRegistry
              vendors={vendors}
              loading={loadingVendors}
              error={vendorsError}
              onRetry={() => void fetchVendors()}
              onCreateVendor={handleCreateVendor}
            />
          </main>
        )}

        {/* TAB 3: AUDIT HISTORY */}
        {activeTab === "audit" && (
          <main>
            <AuditHistory
              logs={auditLogs}
              investigations={investigations}
              loading={loadingAuditLogs}
              error={auditError}
              onRetry={() => void fetchAuditLogs()}
              onOpenInvestigation={handleOpenInvestigationFromAudit}
            />
          </main>
        )}
      </div>
    </div>
  );
}
