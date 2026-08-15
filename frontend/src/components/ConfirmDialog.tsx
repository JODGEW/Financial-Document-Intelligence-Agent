import { useEffect, useRef } from "react";

type ConfirmDialogProps = {
  title: string;
  body: React.ReactNode;
  confirmLabel: string;
  isBusy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Modal confirmation dialog with the focus contract the review actions need:
 * focus moves onto the dialog when it opens, Tab cycles inside it while open,
 * and focus returns to the triggering element when it closes (unmounts).
 */
export function ConfirmDialog({
  title,
  body,
  confirmLabel,
  isBusy,
  onConfirm,
  onCancel
}: ConfirmDialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    restoreFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    cancelRef.current?.focus();
    return () => {
      restoreFocusRef.current?.focus();
    };
  }, []);

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.stopPropagation();
      if (!isBusy) {
        onCancel();
      }
      return;
    }
    if (event.key !== "Tab") {
      return;
    }
    const panel = panelRef.current;
    if (!panel) {
      return;
    }
    const focusable = Array.from(
      panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
    );
    if (focusable.length === 0) {
      event.preventDefault();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || !panel.contains(active))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center p-4"
      onKeyDown={handleKeyDown}
    >
      <div
        className="fixed inset-0 bg-black/40"
        onClick={isBusy ? undefined : onCancel}
        aria-hidden="true"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        className="relative w-full max-w-md rounded-xl border border-line-strong bg-card p-5 shadow-lg"
      >
        <h2
          id="confirm-dialog-title"
          className="text-[15px] font-bold text-ink"
        >
          {title}
        </h2>
        <div className="mt-2 text-sm leading-6 text-muted">{body}</div>
        <div className="mt-5 flex justify-end gap-2">
          <button
            ref={cancelRef}
            className="h-9 rounded-lg border border-line-strong px-3.5 text-xs font-semibold text-muted hover:bg-raised hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-50"
            onClick={onCancel}
            type="button"
            disabled={isBusy}
          >
            Cancel
          </button>
          <button
            className="h-9 rounded-lg bg-accent px-3.5 text-xs font-bold text-on-accent hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-60"
            onClick={onConfirm}
            type="button"
            disabled={isBusy}
          >
            {isBusy ? "Recording decision..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ConfirmDialog;
