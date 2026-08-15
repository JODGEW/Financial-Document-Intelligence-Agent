import {
  CheckCircle2,
  Clock,
  CornerUpLeft,
  EyeOff,
  HelpCircle,
  Loader2,
  XCircle
} from "lucide-react";
import type { ReviewStatus, ReviewStatusFilter, ReviewSummary } from "../types";
import {
  REVIEW_FILTERS,
  REVIEW_STATUS_LABELS,
  deliveryState,
  formatTimestamp,
  riskReasonLabel
} from "../lib/reviews";
import { riskTone, TONE_METER, TONE_TEXT } from "../lib/governance";

type ReviewListProps = {
  filter: ReviewStatusFilter;
  onFilterChange: (filter: ReviewStatusFilter) => void;
  items: ReviewSummary[];
  state: "loading" | "error" | "ready";
  error: string | null;
  selectedId: string | null;
  onSelect: (reviewId: string) => void;
  onRetry: () => void;
};

const EMPTY_COPY: Record<ReviewStatusFilter, string> = {
  pending: "No pending reviews.",
  approved: "No approved reviews.",
  rejected: "No rejected reviews.",
  all: "No review items."
};

/** Status is always icon + text, never color alone. */
export function StatusTag({ status }: { status: ReviewStatus }) {
  const label = REVIEW_STATUS_LABELS[status];
  if (status === "approved") {
    return (
      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-grounded">
        <CheckCircle2 size={12} />
        {label}
      </span>
    );
  }
  if (status === "rejected") {
    return (
      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-blocked">
        <XCircle size={12} />
        {label}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.06em] text-held">
      <Clock size={12} />
      {label}
    </span>
  );
}

/** Delivery snapshot for a list row: icon plus short text from wasWithheld. */
function DeliveryTag({ wasWithheld }: { wasWithheld: boolean | null }) {
  const { short } = deliveryState(wasWithheld);
  const Icon =
    wasWithheld === true
      ? EyeOff
      : wasWithheld === false
        ? CornerUpLeft
        : HelpCircle;
  return (
    <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-muted">
      <Icon size={11} />
      {short}
    </span>
  );
}

function reasonsLine(reasons: string[]): string | null {
  if (reasons.length === 0) {
    return null;
  }
  const shown = reasons.slice(0, 2).map(riskReasonLabel).join(" · ");
  const extra = reasons.length - 2;
  return extra > 0 ? `${shown} · +${extra} more` : shown;
}

/**
 * Left column of the review workspace: status filters plus the queue rows.
 *
 * Only the active filter shows a count, because only the active filter has
 * been fetched — labelling all four would mean either three more requests or
 * three invented numbers. The server orders each status list; rows render in
 * response order and are never re-sorted here.
 */
export function ReviewList({
  filter,
  onFilterChange,
  items,
  state,
  error,
  selectedId,
  onSelect,
  onRetry
}: ReviewListProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 border-b border-line px-4 pb-3.5 pt-4">
        <h2 className="text-[17px] font-bold leading-tight tracking-tight text-ink">
          Review queue
        </h2>
        <p className="mt-1 text-xs leading-normal text-muted">
          Held answers await an approve or reject decision.
        </p>

        <div
          className="mt-3 flex gap-px overflow-hidden rounded-lg border border-line-strong bg-line-strong"
          role="group"
          aria-label="Filter reviews by status"
        >
          {REVIEW_FILTERS.map(({ id, label }) => {
            const isActive = filter === id;
            return (
              <button
                className={`flex-1 px-1 py-1.5 text-[11.5px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/60 ${
                  isActive
                    ? "bg-ink text-bg"
                    : "bg-card text-muted hover:bg-raised hover:text-ink"
                }`}
                key={id}
                onClick={() => onFilterChange(id)}
                type="button"
                aria-pressed={isActive}
              >
                {label}
              </button>
            );
          })}
        </div>

        {state === "ready" && (
          <p className="mt-2 text-[11px] text-faint">
            {items.length} {items.length === 1 ? "item" : "items"}
          </p>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {state === "loading" ? (
          <div className="flex items-center gap-2 px-4 py-3.5 text-xs text-muted">
            <Loader2 size={14} className="animate-spin text-accent" />
            Loading reviews...
          </div>
        ) : state === "error" ? (
          <div className="px-4 py-3.5 text-xs leading-5">
            <p className="text-blocked">
              The review list could not be loaded: {error}
            </p>
            <button
              className="mt-2 rounded-lg border border-line-strong px-2.5 py-1.5 font-semibold text-muted hover:bg-raised hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
              onClick={onRetry}
              type="button"
            >
              Retry
            </button>
          </div>
        ) : items.length === 0 ? (
          <p className="px-4 py-3.5 text-xs text-muted">{EMPTY_COPY[filter]}</p>
        ) : (
          <>
            {items.map((item) => {
              const isSelected = item.reviewId === selectedId;
              const reasons = reasonsLine(item.riskReasons);
              const tone = riskTone(item.riskLevel);
              return (
                <button
                  className={`block w-full border-b border-l-[3px] border-b-line px-4 py-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/50 ${
                    isSelected
                      ? "border-l-accent bg-bg"
                      : "border-l-transparent hover:bg-raised"
                  }`}
                  key={item.reviewId}
                  onClick={() => onSelect(item.reviewId)}
                  type="button"
                  aria-current={isSelected ? "true" : undefined}
                >
                  <div className="flex items-center justify-between gap-2">
                    <StatusTag status={item.reviewStatus} />
                    <span
                      className="shrink-0 font-mono text-[10px] tabular-nums text-faint"
                      title={item.createdAt}
                    >
                      {formatTimestamp(item.createdAt)}
                    </span>
                  </div>

                  <p className="mt-2.5 line-clamp-2 text-[13.5px] font-semibold leading-normal text-ink">
                    {item.question}
                  </p>

                  <div className="mt-2.5 flex items-center gap-2.5">
                    <span className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-faint">
                      Risk
                    </span>
                    <span
                      className={`font-mono text-[11.5px] font-bold tabular-nums ${TONE_TEXT[tone]}`}
                    >
                      {item.riskScore.toFixed(2)}
                    </span>
                    <span className="h-[3px] flex-1 overflow-hidden rounded-sm bg-line">
                      <span
                        className={`block h-full rounded-sm ${TONE_METER[tone]}`}
                        style={{
                          width: `${Math.round(item.riskScore * 100)}%`
                        }}
                      />
                    </span>
                    <DeliveryTag wasWithheld={item.wasWithheld} />
                  </div>

                  {reasons && (
                    <p className="mt-2 line-clamp-1 text-[11.5px] leading-normal text-faint">
                      {reasons}
                    </p>
                  )}
                </button>
              );
            })}
            <p className="px-4 py-3.5 text-[11px] leading-normal text-faint">
              Server order is authoritative — this list is never re-sorted here.
            </p>
          </>
        )}
      </div>
    </div>
  );
}

export default ReviewList;
