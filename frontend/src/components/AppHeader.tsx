import { Menu, PanelRight } from "lucide-react";
import type { CorpusStatus } from "../types";
import ThemeToggle from "./ThemeToggle";

type AppHeaderProps = {
  /** The Chat / Review Queue workspace switcher. */
  workspaceNav: React.ReactNode;
  documentCount: number;
  corpusStatus: CorpusStatus;
  /** Sidebar control, chat workspace only. */
  isSidebarOpen?: boolean;
  onOpenSidebar?: () => void;
  /**
   * The evidence toggle appears only once the current thread has an answer
   * with retrieved sources.
   */
  showEvidenceToggle?: boolean;
  isContextPanelOpen?: boolean;
  onToggleContextPanel?: () => void;
};

/** What the corpus API actually told us, including when it told us nothing. */
function corpusLine(status: CorpusStatus, count: number): string {
  if (status === "loading") {
    return "loading corpus…";
  }
  if (status === "error") {
    return "corpus unavailable";
  }
  return `${count} ${count === 1 ? "doc" : "docs"}`;
}

/**
 * The one header both workspaces share: identity on the left, the workspace
 * switcher beside it, and the standing facts about this session on the right.
 *
 * The right cluster is deliberately thin. The mock also carried an index size
 * and a last-ingest time; neither exists in the API (/api/documents returns
 * name, path, type and url only), and a governance tool that invents a
 * freshness claim has spent the credibility the rest of the UI is arguing for.
 */
export function AppHeader({
  workspaceNav,
  documentCount,
  corpusStatus,
  isSidebarOpen = true,
  onOpenSidebar,
  showEvidenceToggle = false,
  isContextPanelOpen = false,
  onToggleContextPanel
}: AppHeaderProps) {
  return (
    <header className="flex h-[58px] shrink-0 items-stretch justify-between border-b border-line bg-surface">
      <div className="flex min-w-0 items-stretch">
        {!isSidebarOpen && onOpenSidebar && (
          <button
            className="grid w-11 shrink-0 place-items-center text-ink hover:bg-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/50"
            onClick={onOpenSidebar}
            type="button"
            aria-label="Open sidebar"
          >
            <Menu size={18} />
          </button>
        )}

        <div className="flex items-center gap-2.5 border-r border-line px-4">
          <span
            className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-accent font-display text-[15px] leading-none text-on-accent"
            aria-hidden="true"
          >
            F
          </span>
          <div className="min-w-0">
            <div className="truncate text-[13px] font-bold tracking-tight text-ink">
              Financial Document Intelligence
            </div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.1em] text-faint">
              Governance layer
            </div>
          </div>
        </div>

        {workspaceNav}
      </div>

      <div className="flex shrink-0 items-center gap-3 px-3 sm:px-4">
        <span className="hidden whitespace-nowrap font-mono text-[10.5px] text-faint lg:inline">
          {corpusLine(corpusStatus, documentCount)}
        </span>

        <div
          className="hidden items-center gap-2 whitespace-nowrap rounded-md border border-line-strong bg-card px-2.5 py-1.5 text-[11.5px] font-semibold text-grounded md:flex"
          title="Answers cite retrieved corpus evidence; external context is labeled separately."
        >
          <span className="h-[7px] w-[7px] rounded-full bg-grounded-dot" />
          Evidence-grounded
        </div>

        {showEvidenceToggle && onToggleContextPanel && (
          <button
            className={`flex h-8 items-center gap-1.5 rounded-md border px-2.5 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
              isContextPanelOpen
                ? "border-line-strong bg-raised text-ink"
                : "border-line-strong bg-card text-muted hover:text-ink"
            }`}
            onClick={onToggleContextPanel}
            type="button"
            aria-label={
              isContextPanelOpen
                ? "Hide retrieved sources"
                : "Show retrieved sources"
            }
            aria-pressed={isContextPanelOpen}
            title="Retrieved sources for the latest answer"
          >
            <PanelRight size={15} />
            <span className="hidden sm:inline">Evidence</span>
          </button>
        )}

        <ThemeToggle />
      </div>
    </header>
  );
}

export default AppHeader;
