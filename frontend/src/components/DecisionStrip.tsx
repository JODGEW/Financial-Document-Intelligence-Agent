import {
  decisionCells,
  governanceMetrics,
  TONE_DOT,
  TONE_METER,
  TONE_TEXT
} from "../lib/governance";
import type { GovernanceReport } from "./GovernanceReport";

type DecisionStripProps = {
  report: GovernanceReport;
  /**
   * Queue state for a held item, known only inside the review workspace. The
   * chat side leaves it out: it can see that review is required, not where the
   * item stands in the queue.
   */
  reviewStatus?: string | null;
  children?: React.ReactNode;
};

/**
 * The governance verdict, above the answer rather than folded beneath it.
 *
 * Reading order is the decision, then the signals it rests on, then (via the
 * caller's children, usually the collapsible report) the full policy trail.
 * Every figure comes from lib/governance derivations over the report payload;
 * a metric with no honest denominator renders as a bare count with no meter.
 */
export function DecisionStrip({
  report,
  reviewStatus,
  children
}: DecisionStripProps) {
  const cells = decisionCells(report, reviewStatus);
  const metrics = governanceMetrics(report);

  return (
    <div className="overflow-hidden rounded-lg border border-line-strong bg-card">
      {/* Hairline grid: the gap is the divider, so the cells read as one
          instrument panel instead of five separate boxes. Column counts divide
          the five cells evenly at every breakpoint — a leftover empty cell
          would show the divider colour as a solid block. */}
      <div className="grid gap-px bg-line sm:grid-cols-2 lg:grid-cols-5">
        {cells.map((cell, index) => (
          <div
            className={`flex flex-col gap-1.5 bg-card px-3.5 py-3 ${
              index === cells.length - 1 ? "sm:col-span-2 lg:col-span-1" : ""
            }`}
            key={cell.label}
            title={cell.hint}
          >
            <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-faint">
              {cell.label}
            </div>
            <div className="flex min-h-[19px] items-start gap-2">
              {cell.dot && (
                <span
                  className={`mt-[5px] h-2 w-2 shrink-0 rounded-full ${TONE_DOT[cell.tone]}`}
                  aria-hidden="true"
                />
              )}
              {/* Decisions and risk levels wrap rather than clip: a verdict cut
                  to "RETURNED WIT…" is not a verdict. */}
              <span
                className={`min-w-0 font-bold leading-tight ${
                  cell.clip ? "truncate" : "break-words"
                } ${
                  cell.mono
                    ? "font-mono text-[12.5px] tracking-[0.04em]"
                    : "text-[13px]"
                } ${TONE_TEXT[cell.tone]}`}
              >
                {cell.value}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-x-6 gap-y-4 border-t border-line px-4 py-3.5 sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map((metric) => (
          <div className="min-w-0" key={metric.label}>
            <div className="flex items-baseline justify-between gap-2">
              <span className="min-w-0 truncate text-[10px] font-bold uppercase tracking-[0.06em] text-faint">
                {metric.label}
              </span>
              <span
                className={`shrink-0 font-mono text-sm font-bold tabular-nums ${TONE_TEXT[metric.tone]}`}
              >
                {metric.value}
              </span>
            </div>
            {/* No track for a signal without a denominator — an unsupported
                claim count has no total to fill against. */}
            {metric.fill !== null && (
              <div className="mt-2 h-[3px] overflow-hidden rounded-sm bg-raised">
                <div
                  className={`h-full rounded-sm ${TONE_METER[metric.tone]}`}
                  style={{ width: `${Math.round(metric.fill * 100)}%` }}
                />
              </div>
            )}
            {metric.note && (
              // Drop reasons are policy codes and can be long; wrap them rather
              // than letting one run past the card edge.
              <div
                className={`break-words text-[11px] leading-snug text-muted ${
                  metric.fill === null ? "mt-2.5" : "mt-1.5"
                }`}
              >
                {metric.note}
              </div>
            )}
          </div>
        ))}
      </div>

      {children}
    </div>
  );
}

export default DecisionStrip;
