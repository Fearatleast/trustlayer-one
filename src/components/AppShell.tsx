"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import type {
  AppTab,
  ApprovalRow,
  AuditLogRow,
  InvestigationRow,
  ToolTraceItem,
  VendorRow,
} from "@/lib/types";
import type { DemoScenario } from "@/lib/demo-scenarios";
import { isEnvSetupError } from "@/lib/format";
import { CaseRail } from "./CaseRail";
import { MainStage } from "./MainStage";
import { TimelineRail } from "./TimelineRail";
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

  // Composer & active case state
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

  // Reset Demo confirmation modal
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetting, setResetting] = useState(false);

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

  function handleNewInvestigation() {
    setSelectedInvestigation(null);
    setSelectedApproval(null);
    setActiveTrace([]);
    setFormError(null);
    setActiveTab("investigate");
  }

  function handleLoadScenario(scenario: DemoScenario) {
    setSelectedInvestigation(null);
    setSelectedApproval(null);
    setActiveTrace([]);
    setRawMessage(scenario.raw_message);
    setSubmittedUrl(scenario.submitted_url);
    setFormError(null);
    setActiveTab("investigate");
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
      setRawMessage("");
      setSubmittedUrl("");
      setNotice({
        kind: "success",
        text: `Investigation complete (${json.investigation.risk_score}/100 ${json.investigation.risk_level}). Review the HITL checkpoint before deciding.`,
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

  async function handleDeleteCase(id: string) {
    try {
      const res = await fetch(`/api/investigations/${id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        setNotice({
          kind: "error",
          text: json?.error || "Failed to delete case.",
        });
        return;
      }

      if (selectedInvestigation?.id === id) {
        handleNewInvestigation();
      }
      setNotice({
        kind: "success",
        text: "Demo investigation deleted and removed from audit logs.",
      });
      await Promise.all([fetchInvestigations(), fetchAuditLogs()]);
    } catch {
      setNotice({
        kind: "error",
        text: "Network error while deleting investigation.",
      });
    }
  }

  async function handleResetDemo() {
    setResetting(true);
    try {
      const res = await fetch("/api/investigations", { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) {
        setNotice({
          kind: "error",
          text: json?.error || "Failed to reset demo data.",
        });
        return;
      }
      handleNewInvestigation();
      setShowResetModal(false);
      setNotice({
        kind: "success",
        text: "Demo history cleared. Official vendors remain intact.",
      });
      await Promise.all([fetchInvestigations(), fetchAuditLogs(), fetchVendors()]);
    } catch {
      setNotice({
        kind: "error",
        text: "Network error while resetting demo data.",
      });
    } finally {
      setResetting(false);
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

  return (
    <div className="min-h-screen bg-[#F5F7FA] px-3 py-3 sm:px-5">
      <div className="mx-auto max-w-[1440px] space-y-3">
        {/* Top Navigation */}
        <header className="flex flex-wrap items-center justify-between gap-3 px-1">
          {/* Left: Brand */}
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
              <rect width="28" height="28" rx="8" fill="#14181F" />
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
            <span className="font-heading text-sm font-semibold tracking-tight text-[#14181F]">
              TrustLayer One
            </span>
          </div>

          {/* Center: Floating White Pill Nav (3 real tabs only) */}
          <nav
            aria-label="Workspace views"
            className="flex items-center gap-1 rounded-full border border-[#E6ECF2] bg-white p-1 shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-x-auto"
          >
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-9 shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer ${
                    isActive
                      ? "bg-[#14181F] text-white font-semibold"
                      : "text-[#475569] hover:bg-[#F5F7FA] hover:text-[#14181F]"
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

          {/* Right: Quiet Workspace Pill + Refresh */}
          <div className="flex items-center gap-2">
            <span className="hidden md:inline-flex items-center rounded-full border border-[#E6ECF2] bg-white px-3 py-1.5 text-[11px] font-medium text-[#475569]">
              Kedai Kopi Nusantara
            </span>
            <button
              type="button"
              onClick={() => void refreshAll()}
              className="min-h-9 rounded-full border border-[#E6ECF2] bg-white px-3 py-1.5 text-xs font-medium text-[#14181F] hover:bg-[#F8FAFC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer"
            >
              Refresh
            </button>
          </div>
        </header>

        {/* Missing env setup banner */}
        {envWarning && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-[#FDE68A] bg-[#FFFBEB] px-5 py-3 text-xs text-[#92400E]">
            <p>
              <strong>Environment setup required:</strong> {envWarning} Copy{" "}
              <code className="font-mono">.env.example</code> to{" "}
              <code className="font-mono">.env.local</code>, add your Supabase
              &amp; Gemini keys, then click Retry.
            </p>
            <button
              type="button"
              onClick={() => void refreshAll()}
              className="min-h-9 shrink-0 rounded-xl border border-[#FDE68A] bg-white px-3 py-1 text-xs font-medium text-[#92400E] hover:bg-[#FEF3C7] cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {/* Inline action feedback */}
        {notice && (
          <div
            role="status"
            className={`flex items-center justify-between gap-4 rounded-2xl border px-4 py-2.5 text-xs ${
              notice.kind === "success"
                ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]"
                : "border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]"
            }`}
          >
            <span>{notice.text}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              className="min-h-8 px-2 text-[11px] font-medium underline underline-offset-2 cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* TAB 1: AIRY 3-COLUMN AI-NATIVE WORKSPACE */}
        {activeTab === "investigate" && (
          <main className="rounded-[24px] border border-[#E2EAF4] bg-[#EDF3FC]/60 p-3 grid grid-cols-1 gap-3 xl:grid-cols-12 min-h-[calc(100vh-96px)]">
            <div className="xl:col-span-2">
              <CaseRail
                investigations={investigations}
                loading={loadingInvestigations}
                selectedId={selectedInvestigation?.id ?? null}
                onSelectCase={(id) => void loadInvestigationDetail(id)}
                onNewInvestigation={handleNewInvestigation}
                onDeleteCase={handleDeleteCase}
                onOpenResetModal={() => setShowResetModal(true)}
              />
            </div>

            <div className="xl:col-span-7">
              <MainStage
                investigation={selectedInvestigation}
                approval={selectedApproval}
                loadingDetail={loadingDetail}
                submitting={submitting}
                rawMessage={rawMessage}
                submittedUrl={submittedUrl}
                formError={formError}
                onChangeRawMessage={setRawMessage}
                onChangeSubmittedUrl={setSubmittedUrl}
                onLoadScenario={handleLoadScenario}
                onSubmit={handleRunInvestigation}
                onNewInvestigation={handleNewInvestigation}
                onApprove={handleApprove}
                onReject={handleReject}
              />
            </div>

            <div className="xl:col-span-3">
              <TimelineRail
                investigation={selectedInvestigation}
                trace={activeTrace}
              />
            </div>
          </main>
        )}

        {/* TAB 2: VENDOR REGISTRY */}
        {activeTab === "vendors" && (
          <main className="rounded-[24px] border border-[#E2EAF4] bg-[#EDF3FC]/60 p-3">
            <VendorRegistry
              vendors={vendors}
              loading={loadingVendors}
              error={vendorsError}
              onRetry={() => void fetchVendors()}
              onCreateVendor={handleCreateVendor}
            />
          </main>
        )}

        {/* TAB 3: AUDIT HISTORY (STRICTLY READ-ONLY) */}
        {activeTab === "audit" && (
          <main className="rounded-[24px] border border-[#E2EAF4] bg-[#EDF3FC]/60 p-3">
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

      {/* Reset Demo Confirmation Modal */}
      {showResetModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-demo-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14181F]/35 px-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#E6ECF2] bg-white p-6 shadow-xl space-y-4">
            <div className="space-y-1.5">
              <h3
                id="reset-demo-title"
                className="text-base font-semibold tracking-tight text-[#14181F]"
              >
                Reset demo history?
              </h3>
              <p className="text-xs leading-relaxed text-[#475569]">
                This permanently clears all demo{" "}
                <strong className="text-[#14181F]">investigations</strong>,{" "}
                <strong className="text-[#14181F]">approvals</strong>, and{" "}
                <strong className="text-[#14181F]">audit logs</strong> so you
                can start a clean walkthrough. Your 2 official vendors (
                <code className="font-mono">PT Kopi Gayo Makmur</code> and{" "}
                <code className="font-mono">PT Susu Segar Nusantara</code>) will
                remain <strong>100% intact</strong>.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={resetting}
                onClick={() => setShowResetModal(false)}
                className="min-h-10 rounded-xl border border-[#E6ECF2] bg-white px-4 py-2 text-xs font-medium text-[#475569] hover:bg-[#F5F7FA] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={resetting}
                onClick={() => void handleResetDemo()}
                className="min-h-10 rounded-xl bg-[#991B1B] px-4 py-2 text-xs font-semibold text-white hover:bg-[#7F1D1D] disabled:opacity-50 cursor-pointer"
              >
                {resetting ? "Resetting..." : "Clear Demo Data"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
