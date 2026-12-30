"use client";

import { useMemo, useState } from "react";
import {
  INVESTIGATION_STATUS_LABEL,
  RISK_BADGE_CLASSES,
} from "@/lib/format";
import type { InvestigationRow } from "@/lib/types";

interface CaseRailProps {
  investigations: InvestigationRow[];
  loading: boolean;
  selectedId: string | null;
  onSelectCase: (id: string) => void;
  onNewInvestigation: () => void;
  onDeleteCase: (id: string) => Promise<void>;
  onOpenResetModal: () => void;
}

export function CaseRail({
  investigations,
  loading,
  selectedId,
  onSelectCase,
  onNewInvestigation,
  onDeleteCase,
  onOpenResetModal,
}: CaseRailProps) {
  const [search, setSearch] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return investigations;
    return investigations.filter((item) => {
      return (
        (item.vendor_name_extracted ?? "").toLowerCase().includes(q) ||
        (item.invoice_number ?? "").toLowerCase().includes(q) ||
        item.risk_level.toLowerCase().includes(q) ||
        item.status.toLowerCase().includes(q)
      );
    });
  }, [investigations, search]);

  async function handleConfirmDelete(id: string) {
    setDeletingId(id);
    try {
      await onDeleteCase(id);
    } finally {
      setDeletingId(null);
      setConfirmDeleteId(null);
    }
  }

  return (
    <aside className="flex flex-col rounded-2xl border border-[#E6ECF2] bg-[#F8FAFC] p-3 min-h-[320px] xl:min-h-[calc(100vh-116px)] xl:max-h-[calc(100vh-116px)]">
      {/* Top Controls */}
      <div className="space-y-2 pb-3 border-b border-[#E6ECF2]">
        <button
          type="button"
          onClick={onNewInvestigation}
          className="flex w-full min-h-10 items-center justify-center gap-1.5 rounded-xl bg-[#14181F] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2563EB] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer"
        >
          <span>+</span>
          <span>New Investigation</span>
        </button>

        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search vendor or invoice..."
          aria-label="Search investigations"
          className="w-full min-h-9 rounded-xl border border-[#E6ECF2] bg-white px-3 py-1.5 text-xs text-[#14181F] placeholder:text-[#64706B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
        />
      </div>

      {/* Scrollable Case List */}
      <div className="flex-1 overflow-y-auto py-3 space-y-1.5">
        <div className="flex items-center justify-between px-1 mb-1">
          <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#64706B]">
            Case Queue
          </span>
          <span className="font-mono text-[10px] text-[#64706B] tabular-nums">
            {filtered.length}
          </span>
        </div>

        {loading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-14 rounded-xl bg-[#E6ECF2]/60 animate-pulse"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <p className="px-2 py-6 text-center text-xs text-[#64706B]">
            {investigations.length === 0
              ? "No cases yet."
              : "No matching cases."}
          </p>
        ) : (
          <ul className="space-y-1.5">
            {filtered.map((item) => {
              const active = item.id === selectedId;
              const confirming = confirmDeleteId === item.id;

              return (
                <li
                  key={item.id}
                  className={`group relative rounded-xl border transition-colors ${
                    active
                      ? "border-[#D8E2EE] bg-white shadow-[0_1px_3px_rgba(15,23,42,0.05)]"
                      : "border-transparent bg-transparent hover:bg-white/70 hover:border-[#E6ECF2]"
                  }`}
                >
                  {confirming ? (
                    <div className="p-2.5 space-y-2">
                      <p className="text-[11px] font-medium text-[#14181F]">
                        Delete this case &amp; its log?
                      </p>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={deletingId === item.id}
                          onClick={() => void handleConfirmDelete(item.id)}
                          className="min-h-8 flex-1 rounded-lg bg-[#991B1B] px-2 py-1 text-[11px] font-semibold text-white hover:bg-[#7F1D1D] disabled:opacity-50 cursor-pointer"
                        >
                          {deletingId === item.id ? "..." : "Delete"}
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === item.id}
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-8 rounded-lg border border-[#E6ECF2] bg-white px-2 py-1 text-[11px] font-medium text-[#475569] hover:bg-[#F5F7FA] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-1 p-2.5">
                      <button
                        type="button"
                        onClick={() => onSelectCase(item.id)}
                        className="min-w-0 flex-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-lg cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <p className="text-xs font-semibold text-[#14181F] truncate">
                            {item.vendor_name_extracted || "Unknown Vendor"}
                          </p>
                          <span
                            className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${RISK_BADGE_CLASSES[item.risk_level]}`}
                          >
                            {item.risk_score}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-[#64706B] truncate">
                          {INVESTIGATION_STATUS_LABEL[item.status]}
                        </p>
                      </button>

                      <button
                        type="button"
                        aria-label="Delete case"
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmDeleteId(item.id);
                        }}
                        className="shrink-0 min-h-8 min-w-8 flex items-center justify-center rounded-lg text-[#64706B] opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-[#FEF2F2] hover:text-[#991B1B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] transition-colors cursor-pointer"
                        title="Delete case"
                      >
                        <svg
                          width="13"
                          height="13"
                          viewBox="0 0 16 16"
                          fill="none"
                          aria-hidden="true"
                        >
                          <path
                            d="M2.5 4.25H13.5M6.25 2.5H9.75M4 4.25L4.6 12.6C4.64 13.11 5.06 13.5 5.57 13.5H10.43C10.94 13.5 11.36 13.11 11.4 12.6L12 4.25"
                            stroke="currentColor"
                            strokeWidth="1.3"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Pinned Footer */}
      <div className="pt-3 border-t border-[#E6ECF2] flex items-center justify-between gap-2 text-[11px]">
        <span className="text-[#64706B] truncate">
          Kedai Kopi Nusantara &middot; Demo
        </span>
        <button
          type="button"
          onClick={onOpenResetModal}
          disabled={investigations.length === 0}
          className="shrink-0 text-xs font-medium text-[#64706B] hover:text-[#991B1B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          Reset Demo
        </button>
      </div>
    </aside>
  );
}
