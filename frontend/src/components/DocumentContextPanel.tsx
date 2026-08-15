import { ClipboardCheck, Lock, X } from "lucide-react";
import type { ChatMessage } from "../types";
import { reviewIdForAudit, TONE_DOT, TONE_TEXT } from "../lib/governance";
import type { SignalTone } from "../lib/governance";
import EvidenceCard from "./EvidenceCard";

type DocumentContextPanelProps = {
  isOpen: boolean;
  onClose: () => void;
  messages: ChatMessage[];
  isLoading: boolean;
  activeSource: string | null;
  onHoverSource: (sourceName: string | null) => void;
  onOpenReview?: (reviewId: string) => void;
};

/** The most recent assistant answer, if any. */
function latestAnswer(messages: ChatMessage[]): ChatMessage | null {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i];
    if (message.role === "assistant") {
      return message;
    }
  }
  return null;
}

/** Decisions where an answer legitimately carries no retrieved sources. */
const NO_SOURCE_DECISIONS = new Set(["blocked", "held_for_review"]);

/**
 * The four places the governance layer can land an answer. These are the real
 * decision values from governance/governance_report.py, shown before the first
 * question so the signal vocabulary is learned once rather than decoded later.
 */
const DECISION_LEGEND: {
  label: string;
  decision: string;
  tone: SignalTone;
  text: string;
}[] = [
  {
    label: "Grounded",
    decision: "returned",
    tone: "grounded",
    text: "Claims trace to retrieved corpus chunks. Returned to you with its audit id."
  },
  {
    label: "External",
    decision: "returned_with_warning",
    tone: "external",
    text: "Web context is answered in its own block and never counted as corpus evidence."
  },
  {
    label: "Held",
    decision: "held_for_review",
    tone: "held",
    text: "Grounding below the review floor sends the draft to a reviewer instead of to you."
  },
  {
    label: "Blocked",
    decision: "blocked",
    tone: "blocked",
    text: "A guardrail hit — PII, prohibited advice — stops the answer before it is drafted."
  }
];

function RailHeader({
  title,
  count,
  subtitle,
  onClose
}: {
  title: string;
  count: string | null;
  subtitle: string;
  onClose: () => void;
}) {
  return (
    <div className="shrink-0 border-b border-line bg-surface px-4 py-3.5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[17px] font-bold leading-tight tracking-tight text-ink">
          {title}
        </h2>
        <div className="flex shrink-0 items-center gap-2">
          {count && (
            <span className="font-mono text-[10.5px] tabular-nums text-muted">
              {count}
            </span>
          )}
          <button
            className="grid h-7 w-7 place-items-center rounded-md text-muted hover:bg-raised hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 xl:hidden"
            onClick={onClose}
            type="button"
            aria-label="Close sources panel"
          >
            <X size={15} />
          </button>
        </div>
      </div>
      <p className="mt-1 text-[11.5px] leading-normal text-muted">{subtitle}</p>
    </div>
  );
}

/**
 * Right-hand evidence rail. Three states, each an honest report of what the
 * server sent for the latest answer:
 *
 * - before any question, the decision legend;
 * - after a returned answer, the admitted chunks;
 * - after a held or blocked answer, an explanation plus the counts the report
 *   still carries. The API deliberately withholds the chunks themselves in
 *   that case, so there is nothing to list — but "nothing to list" is not the
 *   same as "no evidence existed", and the panel says which one it is.
 *
 * Static column on xl screens, overlay drawer below that.
 */
export function DocumentContextPanel({
  isOpen,
  onClose,
  messages,
  isLoading,
  activeSource,
  onHoverSource,
  onOpenReview
}: DocumentContextPanelProps) {
  const answer = latestAnswer(messages);
  const report = answer?.governance_report ?? null;
  const evidence = answer?.sources ?? [];
  const decision = report?.decision ?? null;
  const withheldByPolicy = decision !== null && NO_SOURCE_DECISIONS.has(decision);
  const context = report?.contextPolicy;
  const retrieved = context
    ? context.selectedChunks + context.droppedChunks
    : null;
  const reviewId = reviewIdForAudit(report?.auditId);

  const mode = answer === null ? "legend" : withheldByPolicy ? "withheld" : "evidence";

  const header =
    mode === "legend"
      ? {
          title: "Answer states",
          count: `${DECISION_LEGEND.length} states`,
          subtitle: "Where the governance layer can land an answer."
        }
      : mode === "withheld"
        ? {
            title: decision === "blocked" ? "Answer blocked" : "Evidence withheld",
            count: report ? `${report.sourceUsage.internalSourcesUsed} held` : null,
            subtitle:
              decision === "blocked"
                ? "A guardrail stopped this answer before drafting."
                : "Attached to the review item, not returned here."
          }
        : {
            title: "Evidence",
            // Counts what this list shows, and nothing else. The context
            // policy's selected/dropped totals cover internal AND external
            // chunks, while `sources` carries only the internal ones, so
            // "N of M admitted" here would silently mix two denominators
            // whenever web search ran. The full admission breakdown lives in
            // the footer below, where each number is labelled.
            count:
              evidence.length > 0
                ? `${evidence.length} ${evidence.length === 1 ? "chunk" : "chunks"}`
                : null,
            subtitle:
              evidence.length > 0
                ? "In retrieval order · hover a cited filename to trace it here."
                : "Retrieved corpus chunks for the latest answer."
          };

  return (
    <>
      {/* Backdrop for the drawer below xl */}
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 xl:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 right-0 z-40 flex w-[340px] shrink-0 flex-col border-l border-line bg-bg transition-transform duration-200 xl:static xl:z-auto xl:w-[368px] xl:transition-none ${
          isOpen ? "translate-x-0" : "translate-x-full xl:hidden"
        }`}
        aria-label="Retrieved sources"
      >
        <RailHeader {...header} onClose={onClose} />

        <div className="min-h-0 flex-1 overflow-y-auto">
          {mode === "legend" && (
            <div>
              {DECISION_LEGEND.map((entry) => (
                <div
                  className="border-b border-b-line px-4 py-3.5"
                  key={entry.decision}
                >
                  <div className="flex items-baseline gap-2.5">
                    <span
                      className={`h-[7px] w-[7px] shrink-0 translate-y-[-1px] rounded-full ${TONE_DOT[entry.tone]}`}
                    />
                    <span
                      className={`text-[11px] font-bold uppercase tracking-[0.06em] ${TONE_TEXT[entry.tone]}`}
                    >
                      {entry.label}
                    </span>
                    <span className="font-mono text-[10.5px] text-faint">
                      {entry.decision}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
                    {entry.text}
                  </p>
                </div>
              ))}
              <p className="px-4 py-3.5 text-[11.5px] leading-relaxed text-faint">
                Signals come from the governance layer, not the model — grounding,
                citation coverage and guardrail outcome are all computed after
                the answer is drafted.
              </p>
            </div>
          )}

          {mode === "withheld" && report && (
            <div>
              <div className="border-b border-line bg-held-bg px-4 py-3.5">
                <div className="flex items-start gap-2.5">
                  <Lock size={13} className="mt-0.5 shrink-0 text-held" />
                  <p className="text-[12.5px] leading-relaxed text-held">
                    {decision === "blocked"
                      ? "The guardrail stopped this answer before it was drafted, so no evidence was assembled."
                      : "The evidence exists and is intact. It is attached to the review item and readable by the reviewer — it is not returned here."}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2 px-4 py-3.5 text-xs">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-muted">Internal chunks used</span>
                  <span className="font-mono font-bold tabular-nums text-ink">
                    {report.sourceUsage.internalSourcesUsed}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-muted">External results used</span>
                  <span className="font-mono font-bold tabular-nums text-external">
                    {report.sourceUsage.externalSourcesUsed}
                  </span>
                </div>
                {context && (
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-muted">Chunks admitted</span>
                    <span className="font-mono font-bold tabular-nums text-ink">
                      {context.selectedChunks} / {retrieved}
                    </span>
                  </div>
                )}
              </div>

              {decision === "held_for_review" && onOpenReview && reviewId && (
                <div className="px-4 pb-4">
                  <button
                    className="inline-flex h-8 items-center gap-2 rounded-lg border border-line-strong bg-card px-3.5 text-[12.5px] font-bold text-ink hover:bg-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
                    onClick={() => onOpenReview(reviewId)}
                    type="button"
                  >
                    <ClipboardCheck size={14} />
                    Inspect as reviewer
                  </button>
                </div>
              )}
            </div>
          )}

          {mode === "evidence" && (
            <div>
              {isLoading ? (
                <p className="px-4 py-3.5 text-[12.5px] leading-relaxed text-faint">
                  Waiting for the answer to finish…
                </p>
              ) : evidence.length === 0 ? (
                <p className="px-4 py-3.5 text-[12.5px] leading-relaxed text-faint">
                  No source metadata returned for the latest answer.
                </p>
              ) : (
                evidence.map((source) => (
                  <EvidenceCard
                    key={`${source.rank}-${source.source_path}-${source.page ?? "n/a"}`}
                    source={source}
                    activeSource={activeSource}
                    onHoverSource={onHoverSource}
                  />
                ))
              )}

              {context && (
                // Context-policy totals span internal and external retrieval
                // together — that is what the policy budgets — so they are
                // reported here as their own labelled block rather than as a
                // ratio over the internal chunks listed above.
                <div className="break-words px-4 py-3.5 font-mono text-[10px] leading-relaxed text-faint">
                  context policy · retrieved {retrieved} · admitted{" "}
                  {context.selectedChunks} · dropped {context.droppedChunks}
                  {context.droppedChunks > 0 && context.dropReasons.length > 0
                    ? ` (${context.dropReasons.join(", ")})`
                    : ""}
                  <br />
                  {context.internalTokens} internal + {context.externalTokens}{" "}
                  external = {context.totalPromptTokens} prompt tokens
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    </>
  );
}

export default DocumentContextPanel;
