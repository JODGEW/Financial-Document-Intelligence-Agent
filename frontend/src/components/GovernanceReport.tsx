import { useState } from "react";
import { ChevronDown, ChevronRight, ShieldCheck } from "lucide-react";
import { ratioPercent, titleCase } from "../lib/governance";

export type GovernanceReport = {
  auditId: string | null;
  model: string;
  promptPolicyId: string;
  contextPolicyId: string;
  /**
   * The two human-review gates as configured in policies/risk_thresholds.yaml.
   * Optional: reports written before the field existed omit it, and the UI
   * drops the labels that would cite it rather than restating the numbers.
   */
  policyThresholds?: {
    groundingReviewFloor: number;
    riskReviewAtOrAbove: number;
  };
  contextPolicy?: {
    id: string;
    selectedChunks: number;
    droppedChunks: number;
    dropReasons: string[];
    internalTokens: number;
    externalTokens: number;
    totalPromptTokens: number;
  };
  sourceUsage: {
    internalSourcesUsed: number;
    externalSourcesUsed: number;
    documentVersionsUsed: number;
    expiredDocumentsUsed: number;
  };
  validation: {
    citationCoverage: number | null;
    groundingScore: number | null;
    unsupportedClaims: number;
    guardrailOutcome: string;
    piiDetected: boolean;
  };
  risk: {
    riskScore: number;
    riskLevel: string;
    // Absent on reports written before the riskReasons field existed.
    riskReasons?: string[];
    humanReviewRequired: boolean;
  };
  decision: string;
};

type ReportRow = { key: string; value: string };
type ReportSection = { title: string; rows: ReportRow[] };

/**
 * The full policy trail behind the decision strip: what was retrieved, what
 * the context policy admitted, what validation measured, and which policy
 * versions produced the outcome. Everything is a verbatim field — this panel
 * computes only the two ratios its own labels name.
 */
function buildSections(report: GovernanceReport): ReportSection[] {
  const sections: ReportSection[] = [
    {
      title: "Source usage",
      rows: [
        { key: "Internal sources", value: `${report.sourceUsage.internalSourcesUsed}` },
        { key: "External sources", value: `${report.sourceUsage.externalSourcesUsed}` },
        { key: "Document versions", value: `${report.sourceUsage.documentVersionsUsed}` },
        { key: "Expired documents", value: `${report.sourceUsage.expiredDocumentsUsed}` }
      ]
    }
  ];

  const context = report.contextPolicy;
  if (context) {
    const retrieved = context.selectedChunks + context.droppedChunks;
    sections.push({
      title: "Context policy",
      rows: [
        { key: "Policy", value: context.id },
        { key: "Chunks selected", value: `${context.selectedChunks} / ${retrieved}` },
        {
          key: "Dropped",
          value:
            context.droppedChunks === 0
              ? "0"
              : `${context.droppedChunks} · ${context.dropReasons.join(", ") || "policy"}`
        },
        {
          key: "Tokens",
          value: `${context.internalTokens} + ${context.externalTokens} = ${context.totalPromptTokens}`
        }
      ]
    });
  }

  sections.push({
    title: "Validation",
    rows: [
      { key: "Citation coverage", value: ratioPercent(report.validation.citationCoverage) },
      {
        key: "Grounding score",
        value:
          report.validation.groundingScore === null
            ? "N/A"
            : report.validation.groundingScore.toFixed(2)
      },
      { key: "Unsupported claims", value: `${report.validation.unsupportedClaims}` },
      { key: "Guardrail outcome", value: report.validation.guardrailOutcome.toLowerCase() },
      { key: "PII detected", value: report.validation.piiDetected ? "yes" : "no" }
    ]
  });

  sections.push({
    title: "Decision trail",
    rows: [
      { key: "Outcome", value: report.decision },
      {
        key: "Risk score",
        value: `${report.risk.riskScore.toFixed(2)} · ${report.risk.riskLevel.toLowerCase()}`
      },
      { key: "Model", value: report.model },
      { key: "Prompt policy", value: report.promptPolicyId },
      { key: "Context policy id", value: report.contextPolicyId }
    ]
  });

  return sections;
}

export function GovernanceReport({ report }: { report?: GovernanceReport | null }) {
  const [isOpen, setIsOpen] = useState(false);

  if (!report) {
    return (
      <div className="flex items-center gap-2 border-t border-line bg-raised px-4 py-2.5 text-[11.5px] text-faint">
        <ShieldCheck size={13} />
        Governance report unavailable for this answer
      </div>
    );
  }

  const sections = buildSections(report);

  return (
    <>
      <button
        className="flex w-full items-center gap-2 border-t border-line bg-raised px-4 py-2.5 text-left text-[11.5px] font-bold tracking-[0.03em] text-muted hover:bg-line/60 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/50"
        onClick={() => setIsOpen((open) => !open)}
        type="button"
        aria-expanded={isOpen}
      >
        {isOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        {isOpen
          ? "Hide governance report"
          : "Governance report — policy, context budget, validation"}
      </button>

      {isOpen && (
        <div className="grid gap-px border-t border-line bg-line sm:grid-cols-2">
          {sections.map((section, index) => (
            // An odd section count would leave one empty cell showing the
            // divider colour as a block; the last card spans it instead.
            <div
              className={`bg-card px-4 py-3.5 ${
                index === sections.length - 1 && sections.length % 2 === 1
                  ? "sm:col-span-2"
                  : ""
              }`}
              key={section.title}
            >
              <div className="text-[10px] font-bold uppercase tracking-[0.08em] text-faint">
                {titleCase(section.title)}
              </div>
              <div className="mt-2.5 flex flex-col gap-1.5">
                {section.rows.map((row) => (
                  <div
                    className="flex items-start justify-between gap-3 text-xs leading-5"
                    key={row.key}
                  >
                    <span className="shrink-0 text-muted">{row.key}</span>
                    <span className="min-w-0 break-all text-right font-mono font-semibold text-ink">
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

export default GovernanceReport;
