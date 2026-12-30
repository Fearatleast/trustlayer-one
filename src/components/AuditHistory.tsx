"use client";

import { useMemo, useState } from "react";
import type { AuditLogRow, InvestigationRow } from "@/lib/types";
import { formatTimestamp } from "@/lib/format";

interface AuditHistoryProps {
  logs: AuditLogRow[];
  investigations: InvestigationRow[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onOpenInvestigation: (investigationId: string) => void;
}

type DecisionFilter = "ALL" | "APPROVED" | "REJECTED";

/**
 * Strictly READ-ONLY immutable audit history table.
 * Deletion controls are intentionally excluded here; demo cleanup lives in the Left Case Rail.
 */
export function AuditHistory({
  logs,
  investigations,
  loading,
  error,
  onRetry,
  onOpenInvestigation,
}: AuditHistoryProps) {
  const [filter, setFilter] = useState<DecisionFilter>("ALL");

  const investigationMap = useMemo(
    () => new Map(investigations.map((i) => [i.id, i])),
    [investigations]
  );

  const filteredLogs = useMemo(() => {
    if (filter === "ALL") return logs;
    return logs.filter((log) =>
      filter === "APPROVED"
        ? log.decision.startsWith("APPROVED")
        : log.decision.startsWith("REJECTED")
    );
  }, [logs, filter]);

  return (
    <section className="rounded-2xl border border-[#E6ECF2] bg-white shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EDF1F5] px-6 py-4">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-[#14181F]">
            Immutable Audit History
          </h2>
          <p className="mt-0.5 text-xs text-[#475569]">
            Read-only record of every human approve/reject decision made in the
            HITL checkpoint.
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {(["ALL", "APPROVED", "REJECTED"] as DecisionFilter[]).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setFilter(item)}
              className={`min-h-9 rounded-full border px-3.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer ${
                filter === item
                  ? "border-[#2563EB] bg-[#2563EB] text-white"
                  : "border-[#E6ECF2] bg-white text-[#475569] hover:bg-[#F5F7FA]"
              }`}
            >
              {item === "ALL"
                ? "All"
                : item === "APPROVED"
                  ? "Approved"
                  : "Rejected"}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="m-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-xs text-[#991B1B]">
          <span>{error}</span>
          <button
            type="button"
            onClick={onRetry}
            className="min-h-10 rounded-xl border border-[#FECACA] bg-white px-3 py-1 font-medium hover:bg-[#FEE2E2] cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="p-6 space-y-3">
          {[1, 2, 3].map((row) => (
            <div
              key={row}
              className="h-11 w-full rounded-xl bg-[#F5F7FA] animate-pulse"
            />
          ))}
        </div>
      ) : filteredLogs.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <p className="text-sm font-medium text-[#14181F]">
            No audit decisions recorded
          </p>
          <p className="mt-1 text-xs text-[#475569]">
            Approve or reject a pending investigation in the Investigation
            Center to create an audit log entry.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#E6ECF2] bg-[#F8FAFC] text-[11px] font-medium uppercase tracking-[0.06em] text-[#64706B]">
                <th className="px-6 py-3">Timestamp</th>
                <th className="px-4 py-3">Vendor / Invoice / Case</th>
                <th className="px-4 py-3">Decision</th>
                <th className="px-4 py-3">Actor</th>
                <th className="px-6 py-3">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF1F5]">
              {filteredLogs.map((log) => {
                const inv = investigationMap.get(log.investigation_id);
                const isRejected = log.decision.startsWith("REJECTED");
                const isBlocked = log.decision.includes("BLOCKED_FRAUD");
                const isCleared = log.decision.includes("CLEARED_SAFE");

                const badgeClass = isRejected
                  ? "text-[#475569] bg-[#F1F5F9] border-[#E2E8F0]"
                  : isBlocked
                    ? "text-[#991B1B] bg-[#FEF2F2] border-[#FECACA]"
                    : isCleared
                      ? "text-[#166534] bg-[#F0FDF4] border-[#BBF7D0]"
                      : "text-[#92400E] bg-[#FFFBEB] border-[#FDE68A]";

                return (
                  <tr
                    key={log.id}
                    className="hover:bg-[#F8FAFC] transition-colors"
                  >
                    <td className="px-6 py-4 text-[#64706B] tabular-nums whitespace-nowrap">
                      {formatTimestamp(log.created_at)}
                    </td>
                    <td className="px-4 py-4">
                      <button
                        type="button"
                        onClick={() => onOpenInvestigation(log.investigation_id)}
                        className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-lg cursor-pointer"
                      >
                        <p className="font-semibold text-[#2563EB] hover:underline">
                          {inv?.vendor_name_extracted || "Open investigation"}
                        </p>
                        <p className="font-mono text-[11px] text-[#64706B]">
                          {inv?.invoice_number || "No invoice"} &middot;{" "}
                          {log.investigation_id.slice(0, 8)}
                        </p>
                      </button>
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`inline-flex rounded-md border px-2 py-0.5 font-mono text-[10px] font-medium ${badgeClass}`}
                      >
                        {log.decision}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-[#475569] whitespace-nowrap">
                      {log.actor}
                    </td>
                    <td className="px-6 py-4 text-[#475569] max-w-xs">
                      {log.notes || "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
