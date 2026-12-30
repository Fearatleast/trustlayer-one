"use client";

import { useState } from "react";
import type { ToolTraceItem } from "@/lib/types";

interface ToolTracePanelProps {
  trace: ToolTraceItem[];
}

export function ToolTracePanel({ trace }: ToolTracePanelProps) {
  const [openStepIndex, setOpenStepIndex] = useState<number | null>(null);

  if (!trace || trace.length === 0) {
    return (
      <div className="py-8 text-center">
        <p className="text-sm font-medium text-[#111816]">
          No tool execution trace recorded
        </p>
        <p className="mt-1 text-xs text-[#64706B]">
          Run a live investigation to inspect all 4 Gemini function-calling steps.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-xs text-[#4A5752]">
          Real backend tool calls recorded from Gemini native function calling.
        </p>
        <span className="font-mono text-[11px] text-[#64706B] tabular-nums">
          {trace.length} steps
        </span>
      </div>

      <ol className="divide-y divide-[#E4E8E6] rounded-xl border border-[#E4E8E6] bg-[#F7F9F8]/40">
        {trace.map((step, idx) => {
          const detailOpen = openStepIndex === idx;
          const statusClass =
            step.status === "completed"
              ? "text-[#166534] bg-[#F0FDF4] border-[#BBF7D0]"
              : step.status === "pending_approval"
                ? "text-[#92400E] bg-[#FFFBEB] border-[#FDE68A]"
                : "text-[#991B1B] bg-[#FEF2F2] border-[#FECACA]";

          return (
            <li key={`${step.tool_name}-${idx}`} className="px-4 py-2.5">
              <button
                type="button"
                aria-expanded={detailOpen}
                onClick={() => setOpenStepIndex(detailOpen ? null : idx)}
                className="flex w-full min-h-10 flex-wrap items-center justify-between gap-2 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D2E] cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="font-mono text-xs text-[#64706B] tabular-nums">
                    {idx + 1}.
                  </span>
                  <code className="font-mono text-xs font-semibold text-[#111816] truncate">
                    {step.tool_name}
                  </code>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-[11px] text-[#64706B] tabular-nums">
                    {step.duration_ms} ms
                  </span>
                  <span
                    className={`rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase ${statusClass}`}
                  >
                    {step.status === "pending_approval"
                      ? "pending"
                      : step.status}
                  </span>
                  <span className="font-mono text-xs text-[#64706B] w-4 text-center">
                    {detailOpen ? "−" : "+"}
                  </span>
                </div>
              </button>

              {detailOpen && (
                <div className="mt-2.5 grid grid-cols-1 gap-3 border-t border-[#E4E8E6] pt-2.5 lg:grid-cols-2">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#64706B] mb-1">
                      Inputs
                    </p>
                    <pre className="overflow-x-auto rounded-lg border border-[#E4E8E6] bg-white p-2.5 font-mono text-[11px] leading-relaxed text-[#111816]">
                      {JSON.stringify(step.inputs, null, 2)}
                    </pre>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[#64706B] mb-1">
                      Outputs
                    </p>
                    <pre className="overflow-x-auto rounded-lg border border-[#E4E8E6] bg-white p-2.5 font-mono text-[11px] leading-relaxed text-[#111816]">
                      {JSON.stringify(step.outputs, null, 2)}
                    </pre>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
