/**
 * Derivations over one governance report.
 *
 * The rule this module exists to enforce: every number rendered anywhere in
 * the UI is a field the backend actually sent, or arithmetic over such fields
 * with a real denominator. Nothing here invents a total, a target, or a
 * percentage. Where a signal has no denominator (an unsupported-claim count)
 * it renders as a bare count with no meter; where a policy value is missing
 * from the payload the label that would have cited it is omitted rather than
 * restated from memory. A fabricated figure in a governance tool costs the
 * whole auditability claim, so "coarser but true" wins every time.
 */
import type { GovernanceReport } from "../components/GovernanceReport";

export type SignalTone = "grounded" | "external" | "held" | "blocked" | "neutral";

/** Text/dot/wash classes for one governance tone. */
export const TONE_TEXT: Record<SignalTone, string> = {
  grounded: "text-grounded",
  external: "text-external",
  held: "text-held",
  blocked: "text-blocked",
  neutral: "text-ink"
};

export const TONE_DOT: Record<SignalTone, string> = {
  grounded: "bg-grounded-dot",
  external: "bg-external-dot",
  held: "bg-held-dot",
  blocked: "bg-blocked-dot",
  neutral: "bg-line-strong"
};

export const TONE_METER: Record<SignalTone, string> = {
  grounded: "bg-grounded-dot",
  external: "bg-external-dot",
  held: "bg-held-dot",
  blocked: "bg-blocked-dot",
  neutral: "bg-line-strong"
};

export const TONE_CHIP: Record<SignalTone, string> = {
  grounded: "border-grounded/30 bg-grounded-bg text-grounded",
  external: "border-external/30 bg-external-bg text-external",
  held: "border-held/30 bg-held-bg text-held",
  blocked: "border-blocked/30 bg-blocked-bg text-blocked",
  neutral: "border-line-strong bg-raised text-muted"
};

const DECISION_LABELS: Record<string, string> = {
  returned: "Returned",
  returned_with_warning: "Returned with warning",
  held_for_review: "Held",
  requires_review: "Requires review",
  blocked: "Blocked"
};

const DECISION_TONES: Record<string, SignalTone> = {
  returned: "grounded",
  returned_with_warning: "external",
  held_for_review: "held",
  requires_review: "held",
  blocked: "blocked"
};

const RISK_TONES: Record<string, SignalTone> = {
  low: "grounded",
  medium: "held",
  high: "blocked"
};

export function decisionLabel(decision: string): string {
  return DECISION_LABELS[decision] ?? titleCase(decision.replace(/_/g, " "));
}

export function decisionTone(decision: string): SignalTone {
  return DECISION_TONES[decision] ?? "neutral";
}

export function riskTone(riskLevel: string): SignalTone {
  return RISK_TONES[riskLevel.toLowerCase()] ?? "neutral";
}

export function titleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

/** Percent for a 0..1 ratio; "N/A" for the nulls a blocked answer reports. */
export function ratioPercent(value: number | null | undefined): string {
  return value === null || value === undefined
    ? "N/A"
    : `${Math.round(value * 100)}%`;
}

/**
 * The review queue keys items `review_<auditId>` for 1:1 traceability
 * (see agent.py `_build_review_item`), so a held chat answer can name its own
 * review item without a second request.
 */
export function reviewIdForAudit(auditId: string | null | undefined): string | null {
  return auditId ? `review_${auditId}` : null;
}

export type DecisionCell = {
  label: string;
  value: string;
  tone: SignalTone;
  /** Render a status dot before the value. */
  dot?: boolean;
  mono?: boolean;
  /**
   * Clip to one line instead of wrapping. Only for values that stay
   * identifiable when cut — an audit id, not a decision.
   */
  clip?: boolean;
  /** Longer explanation for the cell's title attribute. */
  hint?: string;
};

/**
 * The five-cell header over an answer: what the governance layer decided, and
 * the signals it decided on.
 *
 * `reviewStatus` is passed only from the review workspace, which is the one
 * place that knows a held item's queue state; the chat side reports whether
 * review is required and stops there.
 */
export function decisionCells(
  report: GovernanceReport,
  reviewStatus?: string | null
): DecisionCell[] {
  const level = report.risk.riskLevel.toLowerCase();
  const { groundingScore, citationCoverage } = report.validation;

  const grounding =
    groundingScore === null
      ? "N/A"
      : `${groundingScore.toFixed(2)} · coverage ${ratioPercent(citationCoverage)}`;

  const review = report.risk.humanReviewRequired
    ? reviewStatus
      ? `Required · ${reviewStatus}`
      : "Required"
    : "Not required";

  return [
    {
      label: "Decision",
      value: decisionLabel(report.decision).toUpperCase(),
      tone: decisionTone(report.decision),
      dot: true,
      mono: true
    },
    {
      label: "Risk",
      value: `${level.toUpperCase()} · ${report.risk.riskScore.toFixed(2)}`,
      tone: riskTone(level),
      mono: true
    },
    {
      label: "Grounding",
      value: grounding,
      tone: "neutral",
      hint: "Grounding score, then the share of the answer's citations that matched retrieved source metadata."
    },
    {
      label: "Review",
      value: review,
      tone: report.risk.humanReviewRequired ? "held" : "neutral"
    },
    {
      label: "Audit ID",
      value: report.auditId ?? "—",
      tone: "neutral",
      mono: true,
      // A uuid stays recognisable from its head, and the full value is on the
      // title attribute and in the review item's identifiers.
      clip: true,
      hint: report.auditId ?? undefined
    }
  ];
}

export type GovernanceMetric = {
  label: string;
  value: string;
  /** 0..1 fill, or null when the signal has no honest denominator. */
  fill: number | null;
  tone: SignalTone;
  note: string | null;
};

/** Fill tone from a 0..1 quality ratio, using the same bands as risk. */
function qualityTone(value: number | null): SignalTone {
  if (value === null) {
    return "neutral";
  }
  if (value >= 0.75) {
    return "grounded";
  }
  return value >= 0.5 ? "held" : "blocked";
}

/**
 * The meter row under the decision cells. Between three and four entries:
 * context admission is dropped when the report carries no admission summary
 * (an answer that never reached the context policy), and no entry is padded
 * to keep the row square.
 */
export function governanceMetrics(report: GovernanceReport): GovernanceMetric[] {
  const { groundingScore, citationCoverage, unsupportedClaims, guardrailOutcome } =
    report.validation;
  const floor = report.policyThresholds?.groundingReviewFloor;

  const metrics: GovernanceMetric[] = [
    {
      label: "Grounding score",
      value: groundingScore === null ? "N/A" : groundingScore.toFixed(2),
      fill: groundingScore,
      tone: qualityTone(groundingScore),
      // The floor is the mandatory-review gate from policies/risk_thresholds.yaml,
      // sent with the report. Absent payload means no label — never a literal.
      note: floor === undefined ? null : `review floor ${floor.toFixed(2)}`
    },
    {
      label: "Citation coverage",
      value: ratioPercent(citationCoverage),
      fill: citationCoverage,
      tone: qualityTone(citationCoverage),
      note: "citations matched to retrieved metadata"
    },
    {
      label: "Unsupported claims",
      value: `${unsupportedClaims}`,
      // A count, not a ratio: there is no total-claims field, so there is no
      // bar to draw. Rendering one would be inventing the denominator.
      fill: null,
      tone: unsupportedClaims > 0 ? "blocked" : "grounded",
      note: `guardrail ${guardrailOutcome.toLowerCase()}`
    }
  ];

  const context = report.contextPolicy;
  if (context) {
    const retrieved = context.selectedChunks + context.droppedChunks;
    metrics.push({
      label: "Context admitted",
      value: `${context.selectedChunks}/${retrieved}`,
      fill: retrieved > 0 ? context.selectedChunks / retrieved : null,
      tone: "neutral",
      note:
        retrieved === 0
          ? "no chunks retrieved"
          : context.droppedChunks === 0
            ? "no chunks dropped"
            : `${context.droppedChunks} dropped · ${
                context.dropReasons.join(", ") || "policy"
              }`
    });
  }

  return metrics;
}

export type HeldReason = {
  code: string;
  text: string;
  /** The measurement behind the reason, when the report carries one. */
  value: string | null;
  tone: SignalTone;
};

/**
 * Why an answer was held, in the reviewer's language. The codes come from the
 * scorer (governance/risk_scorer.py); each one's number is read back off the
 * same report, so a reason and its evidence can never disagree.
 */
export function heldReasons(report: GovernanceReport): HeldReason[] {
  const codes = report.risk.riskReasons ?? [];
  const { groundingScore } = report.validation;
  const floor = report.policyThresholds?.groundingReviewFloor;
  const riskGate = report.policyThresholds?.riskReviewAtOrAbove;
  const grounding = groundingScore === null ? null : groundingScore.toFixed(2);

  return codes.map((code) => {
    switch (code) {
      case "grounding_below_review_floor":
        return {
          code,
          text: "Grounding fell below the mandatory review floor.",
          value:
            grounding === null
              ? null
              : floor === undefined
                ? grounding
                : `${grounding} < ${floor.toFixed(2)}`,
          tone: "blocked" as const
        };
      case "grounding_score_below_target":
        return {
          code,
          text: "Grounding scored below the policy target.",
          value: grounding,
          tone: "blocked" as const
        };
      case "risk_score_at_or_above_review_threshold":
        return {
          code,
          text: "Weighted risk reached the review threshold.",
          value:
            riskGate === undefined
              ? report.risk.riskScore.toFixed(2)
              : `${report.risk.riskScore.toFixed(2)} ≥ ${riskGate.toFixed(2)}`,
          tone: "blocked" as const
        };
      case "external_context_used":
        return {
          code,
          text: "The draft leaned on external web context, which is never corpus evidence.",
          value: `${report.sourceUsage.externalSourcesUsed} results`,
          tone: "external" as const
        };
      case "guardrail_blocked":
        return {
          code,
          text: "A guardrail stopped the answer before it could be returned.",
          value: null,
          tone: "blocked" as const
        };
      case "pii_anonymized":
        return {
          code,
          text: "The guardrail anonymized personal information in the answer.",
          value: null,
          tone: "held" as const
        };
      default:
        return {
          code,
          text: titleCase(code.replace(/_/g, " ")) + ".",
          value: null,
          tone: "held" as const
        };
    }
  });
}
