import { ArrowUpRight } from "lucide-react";
import type { RetrievedSource } from "../types";
import { sourceDocumentUrl, sourceFileType, sourceLocator } from "../lib/answer";
import { sameSource } from "../lib/citations";

type EvidenceCardProps = {
  source: RetrievedSource;
  activeSource: string | null;
  onHoverSource: (sourceName: string | null) => void;
};

/**
 * One retrieved chunk in the evidence rail.
 *
 * The rank badge is the chunk's retrieval order, which is the only ordering
 * signal the API sends — the similarity score never leaves the retriever
 * (tools.py renders chunks as `[Source N: …]` headers with no score, and
 * audit.py reconstructs sources by parsing exactly that), so this card shows
 * position, not confidence, and draws no meter it would have to invent.
 */
export function EvidenceCard({
  source,
  activeSource,
  onHoverSource
}: EvidenceCardProps) {
  const isActive = sameSource(activeSource, source.source_name);
  const fileType = sourceFileType(source.source_path);
  const locator = sourceLocator(source.section_title, source.page);

  return (
    <div
      className={`border-b border-l-[3px] border-b-line px-4 py-3.5 transition-colors ${
        isActive ? "border-l-accent bg-card" : "border-l-transparent bg-bg"
      }`}
      onMouseEnter={() => onHoverSource(source.source_name)}
      onMouseLeave={() => onHoverSource(null)}
    >
      <div className="flex items-center gap-2.5">
        <span
          className={`grid h-5 w-5 shrink-0 place-items-center rounded border font-mono text-[10.5px] font-bold tabular-nums ${
            isActive
              ? "border-accent bg-accent text-on-accent"
              : "border-line-strong bg-surface text-muted"
          }`}
          title={`Retrieval rank ${source.rank}`}
        >
          {source.rank}
        </span>
        <span
          className="min-w-0 flex-1 truncate text-[12.5px] font-bold leading-tight text-ink"
          title={source.source_path}
        >
          {source.source_name}
        </span>
        {fileType && (
          <span className="shrink-0 text-[10px] font-bold tracking-[0.04em] text-faint">
            {fileType}
          </span>
        )}
      </div>

      {locator && (
        <div className="mt-2 truncate text-[11.5px] text-muted" title={locator}>
          {locator}
        </div>
      )}

      {source.excerpt && (
        <p className="mt-2 line-clamp-3 text-[12.5px] leading-relaxed text-muted">
          {source.excerpt}
        </p>
      )}

      <div className="mt-2.5 flex justify-end">
        <a
          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-[11.5px] font-semibold text-accent hover:text-accent-hover hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
          href={sourceDocumentUrl(source.source_path)}
          rel="noreferrer"
          target="_blank"
        >
          Open source
          <ArrowUpRight size={12} />
        </a>
      </div>
    </div>
  );
}

export default EvidenceCard;
