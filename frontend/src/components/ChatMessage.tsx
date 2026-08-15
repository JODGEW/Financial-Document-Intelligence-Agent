import type { ChatMessage } from "../types";
import { hasResultSummary } from "../lib/answer";
import AnswerSections from "./AnswerSections";
import DecisionStrip from "./DecisionStrip";
import GovernanceReportPanel from "./GovernanceReport";
import HeldNotice from "./HeldNotice";
import LoadingIndicator from "./LoadingIndicator";
import SourceList from "./SourceList";
import type { GovernanceReport } from "./GovernanceReport";

type ChatMessageViewProps = {
  message: ChatMessage;
  /** True while this message is the one currently streaming. */
  isStreaming: boolean;
  streamingStatus: string | null;
  activeSource: string | null;
  onHoverSource: (sourceName: string | null) => void;
  onOpenReview: (reviewId: string) => void;
};

/** Decisions where an answer legitimately carries no retrieved sources. */
const NO_SOURCE_DECISIONS = new Set(["blocked", "held_for_review"]);

/** Counts for the internal origin bar, or null when there is nothing to count. */
function internalMeta(report: GovernanceReport | null): string | null {
  if (!report || report.sourceUsage.internalSourcesUsed === 0) {
    return null;
  }
  const { internalSourcesUsed, documentVersionsUsed } = report.sourceUsage;
  const documents = `${documentVersionsUsed} ${
    documentVersionsUsed === 1 ? "document" : "documents"
  }`;
  return `${documents} · ${internalSourcesUsed} ${
    internalSourcesUsed === 1 ? "chunk" : "chunks"
  }`;
}

function externalMeta(report: GovernanceReport | null): string | null {
  if (!report || report.sourceUsage.externalSourcesUsed === 0) {
    return null;
  }
  const count = report.sourceUsage.externalSourcesUsed;
  return `${count} web ${count === 1 ? "result" : "results"} · not corpus evidence`;
}

export function ChatMessageView({
  message,
  isStreaming,
  streamingStatus,
  activeSource,
  onHoverSource,
  onOpenReview
}: ChatMessageViewProps) {
  if (message.role === "user") {
    return (
      <article className="flex justify-end">
        <div className="min-w-0 max-w-[85%] rounded-[10px_10px_3px_10px] border border-line bg-raised px-4 py-2.5 text-[14.5px] leading-normal text-ink sm:max-w-[80%]">
          <p className="whitespace-pre-wrap break-words">{message.content}</p>
        </div>
      </article>
    );
  }

  const report = message.governance_report ?? null;
  const decision = report?.decision ?? null;
  // In hold mode the answer text IS the hold notice, so the notice card
  // replaces it; in flag mode the real answer came back and the card sits
  // beneath it, reporting that the item was queued anyway.
  const isHoldNotice =
    decision === "held_for_review" && !hasResultSummary(message.content);
  const showNoSourceNotice =
    !isStreaming &&
    message.content.length > 0 &&
    (message.sources?.length ?? 0) === 0 &&
    (decision === null || !NO_SOURCE_DECISIONS.has(decision));

  if (!message.content) {
    return (
      <article className="flex justify-start">
        <div className="w-full min-w-0">
          {isStreaming ? (
            <LoadingIndicator status={streamingStatus} />
          ) : (
            <div className="text-sm text-muted">
              No answer text was returned for this query.
            </div>
          )}
        </div>
      </article>
    );
  }

  return (
    <article className="flex flex-col gap-3.5">
      {report && (
        <DecisionStrip report={report}>
          <GovernanceReportPanel report={report} />
        </DecisionStrip>
      )}

      {decision === "held_for_review" && report && (
        <HeldNotice report={report} onOpenReview={onOpenReview} />
      )}

      {!isHoldNotice && (
        <div className="overflow-hidden rounded-lg border border-line-strong bg-card text-ink">
          <AnswerSections
            content={message.content}
            sources={message.sources}
            activeSource={activeSource}
            onHoverSource={onHoverSource}
            internalMeta={internalMeta(report)}
            externalMeta={externalMeta(report)}
          />
        </div>
      )}

      {/* The evidence rail is a permanent column at xl and a drawer below it,
          so the inline chips exist to keep evidence reachable on the narrow
          layouts where the rail is hidden. */}
      {message.sources && message.sources.length > 0 && (
        <div className="xl:hidden">
          <SourceList sources={message.sources} />
        </div>
      )}

      {showNoSourceNotice && (
        <div className="text-[11.5px] text-faint">
          No source metadata returned for this answer.
        </div>
      )}

      {!report && message.audit_id && (
        <div className="break-all font-mono text-[11px] text-faint">
          Audit ID: {message.audit_id}
        </div>
      )}
    </article>
  );
}

export default ChatMessageView;
