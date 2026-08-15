import { Children, type ComponentProps, type ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { normalizeAnswerMarkdown, parseAnswerSections } from "../lib/answer";
import type { AnswerSection } from "../lib/answer";
import { buildCitationMatcher, sameSource, splitCitations } from "../lib/citations";
import type { CitationSource } from "../lib/citations";

type TraceContext = {
  matcher: RegExp | null;
  sources: CitationSource[];
  activeSource: string | null;
  onHoverSource: (sourceName: string | null) => void;
};

/**
 * A filename the answer cites that this answer actually retrieved. Hovering it
 * raises the matching evidence card; it carries no information of its own, so
 * it stays out of the tab order and everything it points at is reachable in
 * the evidence rail regardless.
 */
function CitationMark({
  text,
  sourceName,
  trace
}: {
  text: string;
  sourceName: string;
  trace: TraceContext;
}) {
  return (
    <span
      className="citation-ref"
      data-active={sameSource(trace.activeSource, sourceName)}
      onMouseEnter={() => trace.onHoverSource(sourceName)}
      onMouseLeave={() => trace.onHoverSource(null)}
      title={`Retrieved evidence: ${sourceName}`}
    >
      {text}
    </span>
  );
}

/** Wrap citation filenames in this node's own text runs, leaving elements be. */
function decorate(children: ReactNode, trace: TraceContext): ReactNode {
  if (!trace.matcher) {
    return children;
  }
  return Children.map(children, (child) => {
    if (typeof child !== "string") {
      return child;
    }
    const parts = splitCitations(child, trace.matcher, trace.sources);
    if (parts.length === 1) {
      return child;
    }
    return parts.map((part, index) =>
      part.kind === "text" ? (
        part.text
      ) : (
        <CitationMark
          key={index}
          text={part.text}
          sourceName={part.sourceName}
          trace={trace}
        />
      )
    );
  });
}

function markdownComponents(trace: TraceContext): Components {
  // Each of these decorates only its own direct text runs. Nesting is safe: a
  // <strong> inside a <p> reaches the <p> mapper as an element and is passed
  // through untouched, then decorates its own text when React renders it.
  return {
    p: ({ children, ...rest }: ComponentProps<"p">) => (
      <p {...rest}>{decorate(children, trace)}</p>
    ),
    li: ({ children, ...rest }: ComponentProps<"li">) => (
      <li {...rest}>{decorate(children, trace)}</li>
    ),
    strong: ({ children, ...rest }: ComponentProps<"strong">) => (
      <strong {...rest}>{decorate(children, trace)}</strong>
    ),
    em: ({ children, ...rest }: ComponentProps<"em">) => (
      <em {...rest}>{decorate(children, trace)}</em>
    ),
    td: ({ children, ...rest }: ComponentProps<"td">) => (
      <td {...rest}>{decorate(children, trace)}</td>
    ),
    table: (props: ComponentProps<"table">) => (
      <div className="md-table-wrap">
        <table {...props} />
      </div>
    ),
    // Link text is left alone: a web result's title is external context, not a
    // corpus citation, even when it happens to contain a filename.
    a: (props: ComponentProps<"a">) => (
      <a target="_blank" rel="noreferrer" {...props} />
    )
  };
}

function Markdown({ children, trace }: { children: string; trace: TraceContext }) {
  return (
    <div className="markdown-answer">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={markdownComponents(trace)}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}

/**
 * Provenance is a banner, not a margin note. Each origin gets a labeled bar
 * with its own signal dot, so an answer that mixes corpus evidence with web
 * context can never be read as one undifferentiated block.
 */
const ORIGIN_STYLES = {
  internal: { dot: "bg-grounded-dot", label: "text-grounded" },
  external: { dot: "bg-external-dot", label: "text-external" },
  unused: { dot: "bg-line-strong", label: "text-muted" }
} as const;

function OriginBar({
  origin,
  label,
  status,
  meta
}: {
  origin: keyof typeof ORIGIN_STYLES;
  label: string;
  status?: string | null;
  meta?: string | null;
}) {
  const styles = ORIGIN_STYLES[origin];
  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 border-y border-line bg-raised px-4 py-2.5 first:border-t-0">
      <span className={`h-[7px] w-[7px] shrink-0 rounded-full ${styles.dot}`} />
      <span
        className={`text-[11px] font-bold uppercase tracking-[0.06em] ${styles.label}`}
      >
        {label}
      </span>
      {status && <span className="text-xs text-muted">{status}</span>}
      {meta && (
        <span className="ml-auto text-[11.5px] text-faint">{meta}</span>
      )}
    </div>
  );
}

/**
 * An external section that reported nothing usable: no body and an
 * availability status of "unavailable"/"not available".
 */
function isUnusedExternal(section: AnswerSection) {
  return (
    section.body === "" &&
    section.status !== null &&
    /^(unavailable|not available)\b/i.test(section.status)
  );
}

type AnswerSectionsProps = {
  content: string;
  /** Retrieved evidence for this answer; drives citation tracing. */
  sources?: CitationSource[];
  activeSource?: string | null;
  onHoverSource?: (sourceName: string | null) => void;
  /** Counts for the origin bars, derived by the caller from the report. */
  internalMeta?: string | null;
  externalMeta?: string | null;
};

/**
 * Renders an assistant answer. Answers in the mandated Result Summary shape
 * split into labeled internal-evidence and external-context blocks; anything
 * else (guardrail blocks, held-for-review notices, partial streams) renders
 * as plain markdown.
 */
export function AnswerSections({
  content,
  sources,
  activeSource = null,
  onHoverSource,
  internalMeta,
  externalMeta
}: AnswerSectionsProps) {
  const parsed = parseAnswerSections(normalizeAnswerMarkdown(content));
  const resolvedSources = sources ?? [];
  const trace: TraceContext = {
    matcher: buildCitationMatcher(resolvedSources),
    sources: resolvedSources,
    activeSource,
    onHoverSource: onHoverSource ?? (() => undefined)
  };

  if (!parsed.internal && !parsed.external) {
    return (
      <div className="px-4 py-4 text-[14.5px] leading-[1.7]">
        <Markdown trace={trace}>{parsed.preamble}</Markdown>
      </div>
    );
  }

  return (
    <div>
      {parsed.preamble && (
        <div className="px-4 pb-1 pt-4 text-[14.5px] leading-[1.7]">
          <Markdown trace={trace}>{parsed.preamble}</Markdown>
        </div>
      )}

      {parsed.internal && (
        <>
          <OriginBar
            origin="internal"
            label="Internal corpus answer"
            status={parsed.internal.status}
            meta={internalMeta}
          />
          {parsed.internal.body && (
            <div className="px-4 py-4 text-[14.5px] leading-[1.7]">
              <Markdown trace={trace}>{parsed.internal.body}</Markdown>
            </div>
          )}
        </>
      )}

      {parsed.external && (
        <>
          <OriginBar
            origin={isUnusedExternal(parsed.external) ? "unused" : "external"}
            label="External context"
            status={parsed.external.status}
            meta={isUnusedExternal(parsed.external) ? null : externalMeta}
          />
          {parsed.external.body && (
            <div className="px-4 py-4 text-[14.5px] leading-[1.7]">
              <Markdown trace={trace}>{parsed.external.body}</Markdown>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default AnswerSections;
