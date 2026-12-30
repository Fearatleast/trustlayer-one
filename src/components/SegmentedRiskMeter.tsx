import { RISK_BAR_FILL } from "@/lib/format";
import type { RiskLevel } from "@/lib/types";

interface SegmentedRiskMeterProps {
  score: number;
  level: RiskLevel;
  totalTicks?: number;
}

export function SegmentedRiskMeter({
  score,
  level,
  totalTicks = 30,
}: SegmentedRiskMeterProps) {
  const clampedScore = Math.min(100, Math.max(0, Math.round(score)));
  const filledCount = Math.round((clampedScore / 100) * totalTicks);
  const fillClass = RISK_BAR_FILL[level];

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#64706B]">
          Deterministic Risk Meter
        </span>
        <span className="font-mono text-xs font-semibold text-[#14181F] tabular-nums">
          {clampedScore}/100 &middot; {level}
        </span>
      </div>

      <div
        role="meter"
        aria-label={`Risk score ${clampedScore} out of 100 (${level})`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={clampedScore}
        className="flex items-center gap-[3px]"
      >
        {Array.from({ length: totalTicks }).map((_, idx) => {
          const active = idx < filledCount;
          return (
            <span
              key={idx}
              className={`h-4 w-1.5 flex-1 rounded-[2px] ${
                active ? fillClass : "bg-[#E6ECF2]"
              }`}
            />
          );
        })}
      </div>
    </div>
  );
}
