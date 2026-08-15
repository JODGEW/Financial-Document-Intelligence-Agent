import { useEffect, useState } from "react";
import { CornerUpLeft, ExternalLink, EyeOff, HelpCircle, Loader2 } from "lucide-react";
import type { ReviewDetail, SafeReviewSource } from "../types";
import { sameSource } from "../lib/citations";
import type { CitationSource } from "../lib/citations";
import {
  deliveryState,
  formatTimestamp,
  riskLine,
  riskReasonLabel
} from "../lib/reviews";
import { sourceLocator } from "../lib/answer";
import { decisionTone, TONE_CHIP } from "../lib/governance";
import AnswerSections from "./AnswerSections";
import DecisionStrip from "./DecisionStrip";
import GovernanceReportPanel from "./GovernanceReport";
import { StatusTag } from "./ReviewList";

type ReviewDetailPanelProps = {
  detail: ReviewDetail | null;
  state: "idle" | "loading" | "error" | "notfound" | "ready";
  error: string | null;
  /** Outcome message from the last action attempt (409, write failure). */
  actionNotice: string | null;
  onRetry: () => void;
};

function Label({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-faint">
      {children}
    </div>
  );
}

function Section({
  title,
  children
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-5">
      <Label>{title}</Label>
      <div className="mt-2.5">{children}</div>
    </section>
  );
}

function DeliveryLine({ wasWithheld }: { wasWithheld: boolean | null }) {
  const { full } = deliveryState(wasWithheld);
  const Icon =
    wasWithheld === true
      ? EyeOff
      : wasWithheld === false
        ? CornerUpLeft
        : HelpCircle;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted">
      <Icon size={12} />
      {full}
    </span>
  );
}

function IdRow({ label, value, title }: { label: string; value: string; title?: string }) {
  return (
    <div className="flex gap-3">
      <span className="w-[86px] shrink-0 text-muted">{label}</span>
      <span className="min-w-0 break-all font-mono text-ink" title={title}>
        {value}
      </span>
    </div>
  );
}

/**
 * Corpus filenames the review payload actually carries, for tracing the draft
 * back to its evidence. SafeReviewSource makes every field nullable, so rows
 * without a name simply can't be traced rather than being matched loosely.
 */
function citationSources(sources: SafeReviewSource[]): CitationSource[] {
  return sources
    .filter((source): source is SafeReviewSource & { sourceName: string } =>
      Boolean(source.sourceName)
    )
    .map((source) => ({ source_name: source.sourceName }));
}

function SourceCard({
  source,
  isActive,
  onHoverSource
}: {
  source: SafeReviewSource;
  isActive: boolean;
  onHoverSource: (sourceName: string | null) => void;
}) {
  const name = source.sourceName ?? source.sourcePath ?? "Unnamed source";
  const locator = sourceLocator(source.sectionTitle, source.page);
  return (
    <div
      className={`rounded-md border-y border-r border-l-[3px] border-line p-3 text-xs leading-5 transition-colors ${
        isActive ? "border-l-accent bg-raised" : "border-l-line-strong bg-card"
      }`}
      onMouseEnter={() => onHoverSource(source.sourceName)}
      onMouseLeave={() => onHoverSource(null)}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="min-w-0 font-semibold text-ink">
          {source.rank !== null && (
            <span className="font-mono text-accent">{source.rank}. </span>
          )}
          {source.documentUrl ? (
            <a
              className="inline-flex items-center gap-1 text-accent hover:underline"
              href={source.documentUrl}
              rel="noreferrer"
              target="_blank"
              title={`Open ${name}`}
            >
              {name}
              <ExternalLink size={11} className="shrink-0" />
            </a>
          ) : (
            <span>{name}</span>
          )}
        </span>
        {source.sourcePath && (
          <span className="break-all font-mono text-[11px] text-faint">
            {source.sourcePath}
          </span>
        )}
      </div>
      {locator && (
        <div className="mt-1 text-[11px] text-muted">
          {locator}
          {source.sectionTitle && source.page !== null && (
            <span className="font-mono tabular-nums">
              {" "}
              · metadata page {source.page} · 0-based
            </span>
          )}
        </div>
      )}
      {source.excerpt && <p className="mt-1.5 text-muted">{source.excerpt}</p>}
    </div>
  );
}

/**
 * Right column of the review workspace: the whole case file for one item, in
 * the order a reviewer needs it — what the governance layer decided and on
 * what signals, then the draft, then the evidence, then the identifiers that
 * tie the decision back to the audit log.
 *
 * The approve/reject controls are not here. They live in the workspace's
 * pinned action bar so a decision never depends on how far the reviewer has
 * scrolled.
 */
export function ReviewDetailPanel({
  detail,
  state,
  error,
  actionNotice,
  onRetry
}: ReviewDetailPanelProps) {
  // Same trace as the chat side: hovering a cited filename in the draft raises
  // the evidence card it points at, and hovering a card marks its mentions.
  const [activeSource, setActiveSource] = useState<string | null>(null);

  useEffect(() => {
    setActiveSource(null);
  }, [detail?.reviewId]);

  if (state === "idle") {
    return (
      <p className="text-sm text-muted">
        Select a review item from the queue to see its full context.
      </p>
    );
  }

  if (state === "loading") {
    return (
      <div className="flex items-center gap-2 text-sm text-muted">
        <Loader2 size={15} className="animate-spin text-accent" />
        Loading review...
      </div>
    );
  }

  if (state === "error") {
    return (
      <div className="text-sm leading-6">
        <p className="text-blocked">The review could not be loaded: {error}</p>
        <button
          className="mt-2 rounded-lg border border-line-strong px-3 py-1.5 text-xs font-semibold text-muted hover:bg-raised hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
          onClick={onRetry}
          type="button"
        >
          Retry
        </button>
      </div>
    );
  }

  if (state === "notfound") {
    return (
      <p className="text-sm text-muted">
        This review item was not found. The queue list has been refreshed.
      </p>
    );
  }

  if (!detail) {
    return null;
  }

  const report = detail.governanceReport;
  const reasonTone = report ? decisionTone(report.decision) : "held";

  const riskReasonStrip = detail.riskReasons.length > 0 && (
    <div className="flex flex-wrap items-center gap-2 border-t border-line bg-raised px-4 py-2.5">
      <Label>Risk reasons</Label>
      {detail.riskReasons.map((reason) => (
        <span
          className={`rounded-md border px-2.5 py-0.5 text-[11.5px] font-semibold ${TONE_CHIP[reasonTone]}`}
          key={reason}
        >
          {riskReasonLabel(reason)}
        </span>
      ))}
    </div>
  );

  return (
    <div>
      <Label>
        {detail.wasWithheld === true ? "Held answer · withheld" : "Held answer"}
      </Label>
      <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-5 gap-y-1">
        <h2 className="text-xl font-bold leading-tight tracking-tight text-ink">
          {detail.question}
        </h2>
        <span
          className="shrink-0 font-mono text-[11px] text-faint"
          title={detail.createdAt}
        >
          {formatTimestamp(detail.createdAt)}
        </span>
      </div>

      {actionNotice && (
        <div className="mt-3 rounded-lg border border-held/30 bg-held-bg px-3.5 py-2.5 text-xs text-held">
          {actionNotice}
        </div>
      )}

      <div className="mt-4">
        {report ? (
          <DecisionStrip report={report} reviewStatus={detail.reviewStatus}>
            {riskReasonStrip}
            <GovernanceReportPanel report={report} />
          </DecisionStrip>
        ) : (
          // Items enqueued before governance reports were persisted still have
          // their scorer fields; show those rather than an empty panel.
          <div className="overflow-hidden rounded-lg border border-line-strong bg-card">
            <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 px-4 py-3.5">
              <StatusTag status={detail.reviewStatus} />
              <span className="text-xs font-semibold text-muted">
                {riskLine(detail.riskLevel, detail.riskScore)}
              </span>
              <DeliveryLine wasWithheld={detail.wasWithheld} />
            </div>
            {riskReasonStrip}
            <div className="border-t border-line bg-raised px-4 py-2.5 text-[11.5px] text-faint">
              Governance report unavailable for this item.
            </div>
          </div>
        )}
      </div>

      <Section title="Draft answer · reviewer view">
        <div className="overflow-hidden rounded-lg border border-line-strong bg-card text-ink">
          <AnswerSections
            content={detail.draftAnswer}
            sources={citationSources(detail.retrievedSources)}
            activeSource={activeSource}
            onHoverSource={setActiveSource}
          />
        </div>
      </Section>

      <Section title="Retrieved context">
        {detail.retrievedSources.length === 0 ? (
          <p className="text-xs text-muted">
            No retrieved context was captured for this item.
          </p>
        ) : (
          <div className="space-y-2">
            {detail.retrievedSources.map((source, index) => (
              <SourceCard
                key={`${source.rank ?? index}-${source.sourcePath ?? index}`}
                source={source}
                isActive={sameSource(activeSource, source.sourceName)}
                onHoverSource={setActiveSource}
              />
            ))}
          </div>
        )}
      </Section>

      <Section title="Identifiers">
        <div className="grid gap-2 rounded-lg border border-line-strong bg-card px-4 py-3.5 text-xs sm:grid-cols-2 sm:gap-x-7">
          <IdRow label="Review ID" value={detail.reviewId} />
          {detail.auditId && <IdRow label="Audit ID" value={detail.auditId} />}
          {report && <IdRow label="Model" value={report.model} />}
          {report && <IdRow label="Prompt policy" value={report.promptPolicyId} />}
          <IdRow
            label="Created at"
            value={formatTimestamp(detail.createdAt) ?? "Unknown"}
            title={detail.createdAt}
          />
          {detail.reviewedAt && (
            <IdRow
              label="Reviewed at"
              value={formatTimestamp(detail.reviewedAt) ?? detail.reviewedAt}
              title={detail.reviewedAt}
            />
          )}
        </div>
      </Section>

      {detail.reviewerNote && (
        <Section title="Reviewer note">
          <p className="rounded-lg border border-line-strong bg-card px-3.5 py-2.5 text-sm leading-6 text-ink">
            {detail.reviewerNote}
          </p>
        </Section>
      )}

      {detail.reviewStatus !== "pending" && (
        <p className="mt-5 text-xs leading-5 text-faint">
          {deliveryState(detail.wasWithheld).caption}
        </p>
      )}
    </div>
  );
}

export default ReviewDetailPanel;
