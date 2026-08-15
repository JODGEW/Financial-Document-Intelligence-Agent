import type { RetrievedSource } from "../types";

type SourceBadgeProps = {
  source: RetrievedSource;
  isExpanded: boolean;
  onToggle: () => void;
};

/**
 * A numbered citation chip. Clicking it expands the retrieved snippet
 * below the chip row (see SourceList). The number is retrieval rank, matching
 * the badge on the same chunk's card in the evidence rail.
 */
export function SourceBadge({ source, isExpanded, onToggle }: SourceBadgeProps) {
  return (
    <button
      className={`inline-flex max-w-full items-center gap-1.5 rounded-md border px-2 py-1 text-xs leading-4 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
        isExpanded
          ? "border-accent bg-raised text-ink"
          : "border-line-strong bg-card text-muted hover:border-accent hover:text-ink"
      }`}
      onClick={onToggle}
      type="button"
      aria-expanded={isExpanded}
      title={source.source_path}
    >
      <span className="font-mono font-bold tabular-nums text-accent">
        {source.rank}
      </span>
      <span className="min-w-0 truncate font-semibold">{source.source_name}</span>
      {source.page !== null && (
        <span className="shrink-0 font-mono tabular-nums text-faint">
          p.{source.page}
        </span>
      )}
    </button>
  );
}

export default SourceBadge;
