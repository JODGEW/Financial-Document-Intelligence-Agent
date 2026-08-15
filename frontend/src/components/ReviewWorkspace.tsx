import { useCallback, useEffect, useRef, useState } from "react";
import { Check, TriangleAlert, X } from "lucide-react";
import type { ReviewDetail, ReviewStatusFilter, ReviewSummary } from "../types";
import {
  ReviewApiError,
  deliveryState,
  fetchReviewDetail,
  fetchReviewList,
  resolveReview
} from "../lib/reviews";
import ConfirmDialog from "./ConfirmDialog";
import ReviewDetailPanel from "./ReviewDetailPanel";
import ReviewList from "./ReviewList";

type ReviewWorkspaceProps = {
  /**
   * A specific item to open on entry, set when the reviewer arrived from a
   * held answer in chat. The filter opens on "all" in that case so the row is
   * visible whatever status the item already has.
   */
  initialReviewId?: string | null;
  /** Refresh the header's pending badge after a decision lands. */
  onQueueChanged?: () => void;
};

type PendingAction = {
  action: "approve" | "reject";
  note: string | null;
};

function errorMessage(error: unknown): string {
  return error instanceof Error && error.message
    ? error.message
    : "The request failed.";
}

/**
 * Reviewer workspace: queue list on the left, item detail on the right.
 * Plain local state and fetch, same as the chat workspace. Approve/reject
 * records the decision only; nothing is delivered to the original requester.
 *
 * The note field and the two decision buttons are pinned to the bottom of the
 * detail column rather than living at the end of it — a reviewer should never
 * have to scroll past the evidence to record what they concluded from it.
 */
export function ReviewWorkspace({
  initialReviewId = null,
  onQueueChanged
}: ReviewWorkspaceProps) {
  const [filter, setFilter] = useState<ReviewStatusFilter>(
    initialReviewId ? "all" : "pending"
  );
  const [items, setItems] = useState<ReviewSummary[]>([]);
  const [listState, setListState] = useState<"loading" | "error" | "ready">(
    "loading"
  );
  const [listError, setListError] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(initialReviewId);
  const [detail, setDetail] = useState<ReviewDetail | null>(null);
  const [detailState, setDetailState] = useState<
    "idle" | "loading" | "error" | "notfound" | "ready"
  >(initialReviewId ? "loading" : "idle");
  const [detailError, setDetailError] = useState<string | null>(null);

  const [note, setNote] = useState("");
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // Guard against out-of-order responses when the filter or selection changes
  // while an earlier request is still in flight.
  const listRequestRef = useRef(0);
  const detailRequestRef = useRef(0);
  // Entry auto-open is armed once per mount; the first pending list load or
  // any manual filter change disarms it. Arriving with an explicit item to
  // open means the auto-open never applies.
  const autoSelectRef = useRef(initialReviewId === null);

  const loadList = useCallback(async (target: ReviewStatusFilter) => {
    const requestId = ++listRequestRef.current;
    setListState("loading");
    setListError(null);
    try {
      const data = await fetchReviewList(target);
      if (requestId !== listRequestRef.current) {
        return;
      }
      setItems(data);
      setListState("ready");
    } catch (error) {
      if (requestId !== listRequestRef.current) {
        return;
      }
      setListError(errorMessage(error));
      setListState("error");
    }
  }, []);

  const loadDetail = useCallback(
    async (reviewId: string) => {
      const requestId = ++detailRequestRef.current;
      setDetailState("loading");
      setDetailError(null);
      try {
        const data = await fetchReviewDetail(reviewId);
        if (requestId !== detailRequestRef.current) {
          return;
        }
        setDetail(data);
        setDetailState("ready");
      } catch (error) {
        if (requestId !== detailRequestRef.current) {
          return;
        }
        if (error instanceof ReviewApiError && error.status === 404) {
          setDetail(null);
          setDetailState("notfound");
          void loadList(filter);
        } else {
          setDetailError(errorMessage(error));
          setDetailState("error");
        }
      }
    },
    [filter, loadList]
  );

  useEffect(() => {
    void loadList(filter);
  }, [filter, loadList]);

  // Open the item the caller named, once, on entry.
  useEffect(() => {
    if (initialReviewId) {
      void loadDetail(initialReviewId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Open the oldest pending item on workspace entry so review work starts
  // without an extra click. Pinned conditions: only the pending filter, only
  // with nothing selected, and only the first pending list load of this
  // mount. Filter switches and post-action refreshes never re-trigger it;
  // an empty pending queue keeps the idle copy.
  useEffect(() => {
    if (!autoSelectRef.current || listState !== "ready" || filter !== "pending") {
      return;
    }
    autoSelectRef.current = false;
    if (items.length > 0 && selectedId === null) {
      selectItem(items[0].reviewId);
    }
  }, [listState, items, filter, selectedId]);

  // A new item means a fresh decision; never carry a draft note across items.
  useEffect(() => {
    setNote("");
  }, [detail?.reviewId]);

  function changeFilter(next: ReviewStatusFilter) {
    // Manual navigation ends the entry auto-open window.
    autoSelectRef.current = false;
    setFilter(next);
  }

  function selectItem(reviewId: string) {
    if (reviewId === selectedId && detailState === "ready") {
      return;
    }
    setSelectedId(reviewId);
    setActionNotice(null);
    void loadDetail(reviewId);
  }

  async function runPendingAction() {
    if (!pendingAction || !detail) {
      return;
    }
    setIsSubmitting(true);
    setActionNotice(null);
    try {
      const updated = await resolveReview(
        detail.reviewId,
        pendingAction.action,
        pendingAction.note
      );
      // The POST response is the full final item; no second GET needed.
      setDetail(updated);
      setDetailState("ready");
      setPendingAction(null);
      void loadList(filter);
      onQueueChanged?.();
    } catch (error) {
      setPendingAction(null);
      if (error instanceof ReviewApiError && error.status === 409) {
        // Someone else resolved it first. Show the server's decision;
        // never overwrite it client-side.
        setActionNotice("This review has already been resolved.");
        if (selectedId) {
          void loadDetail(selectedId);
        }
        void loadList(filter);
        onQueueChanged?.();
      } else if (error instanceof ReviewApiError && error.status === 404) {
        setDetail(null);
        setDetailState("notfound");
        void loadList(filter);
        onQueueChanged?.();
      } else {
        setActionNotice(
          `The decision was not recorded: ${errorMessage(error)}`
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  const dialogTitle =
    pendingAction?.action === "approve" ? "Approve review" : "Reject review";
  const trimmedNote = note.trim();
  const showActionBar =
    detailState === "ready" && detail?.reviewStatus === "pending";

  function requestAction(action: "approve" | "reject") {
    setPendingAction({ action, note: trimmedNote ? trimmedNote : null });
  }

  return (
    <div className="flex min-h-0 flex-1">
      <section className="hidden w-[320px] shrink-0 flex-col border-r border-line bg-surface md:flex xl:w-[352px]">
        <ReviewList
          filter={filter}
          onFilterChange={changeFilter}
          items={items}
          state={listState}
          error={listError}
          selectedId={selectedId}
          onSelect={selectItem}
          onRetry={() => void loadList(filter)}
        />
      </section>

      <section className="flex min-w-0 flex-1 flex-col">
        <div
          className="flex shrink-0 items-center gap-2 border-b border-held/30 bg-held-bg px-4 py-2 text-[11.5px] font-semibold text-held sm:px-6"
          role="note"
        >
          <TriangleAlert size={13} className="shrink-0" />
          Local demo · no authentication · decisions are recorded, not delivered
        </div>

        {/* The list is a drawer-less column below md, so give the filter row a
            home on narrow screens rather than stranding the queue. */}
        <div className="shrink-0 border-b border-line bg-surface md:hidden">
          <ReviewList
            filter={filter}
            onFilterChange={changeFilter}
            items={items}
            state={listState}
            error={listError}
            selectedId={selectedId}
            onSelect={selectItem}
            onRetry={() => void loadList(filter)}
          />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-4xl px-4 py-5 sm:px-6">
            <ReviewDetailPanel
              detail={detail}
              state={detailState}
              error={detailError}
              actionNotice={actionNotice}
              onRetry={() => {
                if (selectedId) {
                  void loadDetail(selectedId);
                }
              }}
            />
          </div>
        </div>

        {showActionBar && detail && (
          <div className="shrink-0 border-t border-line bg-surface px-4 py-3 sm:px-6">
            <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center gap-2.5">
              <input
                className="h-9 min-w-0 flex-1 rounded-lg border border-line-strong bg-card px-3.5 text-[13px] text-ink placeholder:text-faint focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15 disabled:cursor-not-allowed disabled:opacity-60"
                type="text"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                disabled={isSubmitting}
                aria-label="Reviewer note for the audit trail"
                placeholder="Reviewer note for the audit trail (optional)"
              />
              <button
                className="inline-flex h-9 items-center gap-2 rounded-lg bg-accent px-4 text-[13.5px] font-bold text-on-accent hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-60"
                onClick={() => requestAction("approve")}
                type="button"
                disabled={isSubmitting}
              >
                <Check size={15} />
                Approve
              </button>
              <button
                className="inline-flex h-9 items-center gap-2 rounded-lg border border-line-strong bg-card px-4 text-[13.5px] font-semibold text-ink hover:bg-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-50"
                onClick={() => requestAction("reject")}
                type="button"
                disabled={isSubmitting}
              >
                <X size={15} />
                Reject
              </button>
            </div>
            <p className="mx-auto mt-2 w-full max-w-4xl text-[11px] leading-normal text-faint">
              {deliveryState(detail.wasWithheld).caption}
            </p>
          </div>
        )}
      </section>

      {pendingAction && detail && (
        <ConfirmDialog
          title={dialogTitle}
          body={
            <>
              <p>
                This marks the review as{" "}
                {pendingAction.action === "approve" ? "approved" : "rejected"}{" "}
                and records it in the queue.
              </p>
              <p className="mt-2">
                {pendingAction.note
                  ? `Reviewer note: "${pendingAction.note}"`
                  : "No reviewer note added."}
              </p>
            </>
          }
          confirmLabel={dialogTitle}
          isBusy={isSubmitting}
          onConfirm={() => void runPendingAction()}
          onCancel={() => {
            if (!isSubmitting) {
              setPendingAction(null);
            }
          }}
        />
      )}
    </div>
  );
}

export default ReviewWorkspace;
