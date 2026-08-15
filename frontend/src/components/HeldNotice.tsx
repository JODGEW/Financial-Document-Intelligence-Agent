import { ClipboardCheck, ShieldAlert } from "lucide-react";
import { heldReasons, reviewIdForAudit, TONE_DOT, TONE_TEXT } from "../lib/governance";
import type { GovernanceReport } from "./GovernanceReport";

type HeldNoticeProps = {
  report: GovernanceReport;
  /** Opens the matching item in the review workspace, when the caller can. */
  onOpenReview?: (reviewId: string) => void;
};

/**
 * What a reviewer-gated answer looks like to the person who asked.
 *
 * The framing is deliberate: a hold is the system working, not failing, so the
 * card explains the gate rather than apologising for it. Each reason carries
 * the measurement that triggered it, read back off the same report — a reason
 * and its evidence can't drift apart.
 *
 * Two things the mock showed are absent because the API doesn't carry them:
 * how long the item has been queued, and its queue status. Both live on the
 * review item, which this side never fetches.
 */
export function HeldNotice({ report, onOpenReview }: HeldNoticeProps) {
  const reasons = heldReasons(report);
  const reviewId = reviewIdForAudit(report.auditId);

  return (
    <div className="overflow-hidden rounded-lg border border-line-strong bg-card">
      <div className="flex items-center gap-3 border-b border-line bg-held-bg px-4 py-3.5">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-held/15 text-held">
          <ShieldAlert size={15} />
        </span>
        <div className="min-w-0">
          <h3 className="text-[15px] font-bold leading-tight text-ink">
            Held for human review
          </h3>
          <p className="mt-0.5 text-[12.5px] leading-snug text-held">
            The governance layer routed this answer to a reviewer on purpose —
            nothing failed.
          </p>
        </div>
      </div>

      {reasons.length > 0 && (
        <div className="px-4 py-3.5">
          <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-faint">
            Why it was held
          </div>
          <div className="mt-2.5 flex flex-col gap-2.5">
            {reasons.map((reason) => (
              <div className="flex items-start gap-2.5" key={reason.code}>
                <span
                  className={`mt-[7px] h-[7px] w-[7px] shrink-0 rounded-full ${TONE_DOT[reason.tone]}`}
                />
                <span className="min-w-0 flex-1 text-[13.5px] leading-normal text-ink">
                  {reason.text}
                </span>
                {reason.value && (
                  <span
                    className={`shrink-0 whitespace-nowrap font-mono text-xs font-bold ${TONE_TEXT[reason.tone]}`}
                  >
                    {reason.value}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line bg-raised px-4 py-3.5">
        <div className="min-w-0">
          <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-faint">
            What happens next
          </div>
          <div className="mt-1 text-[13px] leading-normal text-ink">
            A reviewer approves or rejects it.{" "}
            {reviewId ? (
              <>
                The decision is recorded against{" "}
                <span className="break-all font-mono text-xs">{reviewId}</span>.
              </>
            ) : (
              "The decision is recorded in the review queue."
            )}
          </div>
        </div>
        {reviewId && onOpenReview && (
          <button
            className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg bg-accent px-4 text-[13px] font-bold text-on-accent hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2 focus-visible:ring-offset-raised"
            onClick={() => onOpenReview(reviewId)}
            type="button"
          >
            <ClipboardCheck size={15} />
            Open review item
          </button>
        )}
      </div>
    </div>
  );
}

export default HeldNotice;
