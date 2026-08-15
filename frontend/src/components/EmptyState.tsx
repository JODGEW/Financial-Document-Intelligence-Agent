import type { SignalTone } from "../lib/governance";
import { TONE_CHIP } from "../lib/governance";

type StarterPrompt = {
  /** Analysis category tag shown on the card. */
  tag: string;
  prompt: string;
};

/**
 * Starter prompts are editable scaffolds — clicking one fills the input so
 * the analyst can name the document, company, or period before sending.
 */
const STARTER_PROMPTS: StarterPrompt[] = [
  {
    tag: "Summary",
    prompt: "Summarize <filing> with the cited source section for each point."
  },
  {
    tag: "Metrics",
    prompt:
      "Extract revenue, margin, and EPS trends with the source for each figure."
  },
  {
    tag: "Risk",
    prompt: "Find key risk factors and material changes, citing each source."
  },
  {
    tag: "Compare",
    prompt: "Compare management commentary across periods, citing each source."
  }
];

/**
 * The stages every answer passes through, named the way the code names them.
 * This is documentation of a fixed pipeline, not a live readout — nothing here
 * reports on the current session.
 */
const PIPELINE: { title: string; body: string; tone: SignalTone }[] = [
  {
    title: "Retrieve",
    body: "Vector search over the indexed corpus returns ranked chunks.",
    tone: "grounded"
  },
  {
    title: "Admit",
    body: "The context policy drops chunks past the token budget and records why.",
    tone: "grounded"
  },
  {
    title: "Answer",
    body: "Internal evidence and external web context are drafted separately.",
    tone: "external"
  },
  {
    title: "Validate",
    body: "Grounding, citation coverage and guardrails are scored after drafting.",
    tone: "held"
  },
  {
    title: "Decide",
    body: "Return, warn, hold or block — always with an audit id.",
    tone: "neutral"
  }
];

type EmptyStateProps = {
  onUsePrompt: (prompt: string) => void;
};

function Label({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-faint">
      {children}
    </div>
  );
}

export function EmptyState({ onUsePrompt }: EmptyStateProps) {
  return (
    // my-auto centers when there is spare height but stays scrollable when the
    // cards overflow small viewports (justify-center would clip the top).
    <section className="mx-auto my-auto w-full py-6">
      <h2 className="max-w-[17ch] font-display text-[30px] leading-[1.14] tracking-tight text-ink sm:text-[32px]">
        Every answer, traced to the page it came from.
      </h2>
      <p className="mt-3.5 max-w-[60ch] text-pretty text-[14.5px] leading-relaxed text-muted">
        Ask across filings, policies and research notes. Internal corpus
        evidence and external web context are answered separately, scored for
        grounding, then returned, held for a human, or blocked — always with an
        audit id.
      </p>

      <div className="mt-7">
        <Label>Pipeline</Label>
        <div className="mt-3 grid gap-px overflow-hidden rounded-lg border border-line-strong bg-line sm:grid-cols-2 lg:grid-cols-5">
          {PIPELINE.map((stage, index) => (
            // Five stages over two columns leaves one empty cell, which would
            // show the divider colour as a block; the last card spans it.
            <div
              className={`bg-card p-3.5 ${
                index === PIPELINE.length - 1 ? "sm:col-span-2 lg:col-span-1" : ""
              }`}
              key={stage.title}
            >
              <div className="flex items-center gap-2">
                <span
                  className={`grid h-5 w-5 shrink-0 place-items-center rounded border font-mono text-[10.5px] font-bold ${TONE_CHIP[stage.tone]}`}
                >
                  {index + 1}
                </span>
                <span className="text-[13px] font-bold text-ink">
                  {stage.title}
                </span>
              </div>
              <p className="mt-2.5 text-[11.5px] leading-relaxed text-muted">
                {stage.body}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="mt-7">
        <Label>Start with</Label>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
          {STARTER_PROMPTS.map((starter) => (
            <button
              className="flex flex-col gap-2.5 rounded-lg border border-line-strong bg-card p-4 text-left transition-colors hover:border-accent hover:bg-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
              key={starter.prompt}
              onClick={() => onUsePrompt(starter.prompt)}
              type="button"
            >
              <span className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-faint">
                {starter.tag}
              </span>
              <span className="text-[13.5px] leading-normal text-ink">
                {starter.prompt}
              </span>
            </button>
          ))}
        </div>
        <p className="mt-3 text-[11.5px] text-faint">
          Starter prompts fill the input so you can name the document, company,
          or period before sending.
        </p>
      </div>
    </section>
  );
}

export default EmptyState;
