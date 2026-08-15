import { MessageSquareText } from "lucide-react";
import type { WorkspaceId } from "../types";

type WorkspaceNavProps = {
  active: WorkspaceId;
  onSelect: (workspace: WorkspaceId) => void;
  /**
   * Pending review count, read from GET /api/reviews?status=pending. Null while
   * the count is unknown or the request failed — the badge disappears rather
   * than showing a placeholder number.
   */
  pendingReviews: number | null;
};

/**
 * Top-level workspace switcher: local state only, no routing.
 *
 * Tabs are seated in the header rather than floating in a pill, so the active
 * workspace reads as the plane you are standing on. The pending badge is the
 * one number here that changes on its own, so it gets the held signal colour —
 * it is queued work, not a notification count.
 */
export function WorkspaceNav({
  active,
  onSelect,
  pendingReviews
}: WorkspaceNavProps) {
  return (
    <nav aria-label="Workspace" className="flex items-stretch">
      <button
        className={`flex items-center gap-2 border-b-2 px-3 text-[13px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/50 sm:px-4 ${
          active === "chat"
            ? "border-accent text-ink"
            : "border-transparent text-muted hover:text-ink"
        }`}
        onClick={() => onSelect("chat")}
        type="button"
        aria-current={active === "chat" ? "page" : undefined}
      >
        <MessageSquareText size={14} />
        Chat
      </button>

      <button
        className={`flex items-center gap-2 whitespace-nowrap border-b-2 px-3 text-[13px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent/50 sm:px-4 ${
          active === "review"
            ? "border-accent text-ink"
            : "border-transparent text-muted hover:text-ink"
        }`}
        onClick={() => onSelect("review")}
        type="button"
        aria-current={active === "review" ? "page" : undefined}
      >
        Review queue
        {pendingReviews !== null && pendingReviews > 0 && (
          <span
            className="inline-flex items-center gap-1.5 rounded border border-held/35 bg-held-bg px-1.5 py-px font-mono text-[10px] font-bold tabular-nums text-held"
            title={`${pendingReviews} pending ${
              pendingReviews === 1 ? "review" : "reviews"
            }`}
          >
            <span className="h-[5px] w-[5px] rounded-full bg-held-dot" />
            {pendingReviews}
          </span>
        )}
      </button>
    </nav>
  );
}

export default WorkspaceNav;
