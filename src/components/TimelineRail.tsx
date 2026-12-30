"use client";

import { useState } from "react";
import type {
  InvestigationEvidence,
  InvestigationRow,
  ToolTraceItem,
} from "@/lib/types";

type TimelineFilter = "all" | "tools" | "rules";

interface TimelineRailProps {
  investigation: InvestigationRow | null;
  trace: ToolTraceItem[];
}

export function TimelineRail({ investigation, trace }: TimelineRailProps) {
  const [filter, setFilter] = useState<TimelineFilter>("all");
  const [openToolIndex, setOpenToolIndex] = useState<number | null>(null);

  const evidence = (investigation?.evidence ?? {}) as InvestigationEvidence;
  const rules = evidence.score_breakdown ?? [];

  const showTools = filter === "all" || filter === "tools";
  const showRules = filter === "all" || filter === "rules";

  return (
    <aside className="flex flex-col rounded-2xl border border-[#E6ECF2] bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] min-h-[300px] xl:min-h-[calc(100vh-116px)] xl:max-h-[calc(100vh-116px)]">
      <div className="space-y-3 pb-3 border-b border-[#EDF1F5]">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold tracking-tight text-[#14181F]">
            Investigation Timeline
          </h2>
          {investigation && (
            <span className="font-mono text-[11px] font-semibold text-[#14181F] tabular-nums">
              {investigation.risk_score}/100
            </span>
          )}
        </div>

        {/* Filter Pills (Cobalt Blue active) */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {(
            [
              { id: "all", label: "All" },
              { id: "tools", label: "Tool Trace" },
              { id: "rules", label: "Score Rules" },
            ] as Array<{ id: TimelineFilter; label: string }>
          ).map((pill) => {
            const active = filter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setFilter(pill.id)}
                className={`min-h-8 rounded-full px-3 py-1 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer ${
                  active
                    ? "bg-[#2563EB] text-white"
                    : "bg-[#F5F7FA] text-[#475569] hover:bg-[#E6ECF2]"
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Stacked Event Cards */}
      <div className="flex-1 overflow-y-auto py-3 space-y-2.5">
        {!investigation ? (
          <p className="px-2 py-10 text-center text-xs text-[#64706B]">
            Run or select an investigation to inspect the 4-tool execution trace
            and deterministic score rules.
          </p>
        ) : (
          <>
            {showTools && (
              <div className="space-y-2">
                {trace.length === 0 ? (
                  <p className="text-xs text-[#64706B] px-1">
                    No tool calls recorded.
                  </p>
                ) : (
                  trace.map((step, idx) => {
                    const expanded = openToolIndex === idx;
                    const statusStyle =
                      step.status === "completed"
                        ? "text-[#166534] bg-[#F0FDF4] border-[#BBF7D0]"
                        : step.status === "pending_approval"
                          ? "text-[#92400E] bg-[#FFFBEB] border-[#FDE68A]"
                          : "text-[#991B1B] bg-[#FEF2F2] border-[#FECACA]";

                    return (
                      <div
                        key={`${step.tool_name}-${idx}`}
                        className="rounded-xl border border-[#E6ECF2] bg-[#F8FAFC] p-3"
                      >
                        <button
                          type="button"
                          aria-expanded={expanded}
                          onClick={() =>
                            setOpenToolIndex(expanded ? null : idx)
                          }
                          className="flex w-full items-start justify-between gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded-lg cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="font-mono text-[11px] font-semibold text-[#14181F] truncate">
                              {idx + 1}. {step.tool_name}
                            </p>
                            <p className="mt-0.5 font-mono text-[10px] text-[#64706B] tabular-nums">
                              {step.duration_ms} ms
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <span
                              className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-medium uppercase ${statusStyle}`}
                            >
                              {step.status === "pending_approval"
                                ? "hitl"
                                : step.status}
                            </span>
                            <span className="font-mono text-[11px] text-[#64706B]">
                              {expanded ? "−" : "+"}
                            </span>
                          </div>
                        </button>

                        {expanded && (
                          <div className="mt-2.5 space-y-2 border-t border-[#E6ECF2] pt-2">
                            <div>
                              <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#64706B] mb-1">
                                Inputs
                              </p>
                              <pre className="overflow-x-auto rounded-lg border border-[#E6ECF2] bg-white p-2 font-mono text-[10px] leading-relaxed text-[#14181F]">
                                {JSON.stringify(step.inputs, null, 2)}
                              </pre>
                            </div>
                            <div>
                              <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#64706B] mb-1">
                                Outputs
                              </p>
                              <pre className="overflow-x-auto rounded-lg border border-[#E6ECF2] bg-white p-2 font-mono text-[10px] leading-relaxed text-[#14181F]">
                                {JSON.stringify(step.outputs, null, 2)}
                              </pre>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {showRules && (
              <div className="space-y-2 pt-1">
                {showTools && (
                  <p className="px-1 pt-2 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#64706B]">
                    Score Rules &middot; floor 12 / cap 100
                  </p>
                )}

                {rules.length === 0 ? (
                  <div className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] p-3 text-xs text-[#166534]">
                    No risk rules triggered. Baseline floor{" "}
                    <strong className="font-mono tabular-nums">12/100</strong>{" "}
                    applied.
                  </div>
                ) : (
                  rules.map((rule) => (
                    <div
                      key={rule.rule}
                      className="rounded-xl border border-[#E6ECF2] bg-white p-3 space-y-1"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <code className="font-mono text-[10px] font-semibold text-[#14181F] break-all">
                          {rule.rule}
                        </code>
                        <span className="shrink-0 font-mono text-[11px] font-semibold text-[#991B1B] tabular-nums">
                          +{rule.points}
                        </span>
                      </div>
                      <p className="text-[11px] leading-snug text-[#475569]">
                        {rule.reason}
                      </p>
                    </div>
                  ))
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Footer Model Label */}
      <div className="pt-2.5 border-t border-[#EDF1F5] flex justify-end">
        <span className="font-mono text-[10px] text-[#64706B]">
          gemini-3.5-flash-lite
        </span>
      </div>
    </aside>
  );
}
