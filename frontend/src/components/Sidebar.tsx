import { ExternalLink, PanelLeftClose, Plus } from "lucide-react";
import type { ArchivedSession, CorpusDocument, CorpusStatus } from "../types";
import { documentViewUrl, sourceFileType } from "../lib/answer";
import { decisionLabel, decisionTone, TONE_DOT } from "../lib/governance";
import EmptyCorpusState from "./EmptyCorpusState";

type SidebarProps = {
  isOpen: boolean;
  onClose: () => void;
  documents: CorpusDocument[];
  corpusStatus: CorpusStatus;
  sessions: ArchivedSession[];
  /** The filed session currently loaded in the main panel, if any. */
  activeSessionId: string | null;
  isLoading: boolean;
  onNewAnalysis: () => void;
  onOpenSession: (id: string) => void;
};

function SectionHeader({
  label,
  count,
  title
}: {
  label: string;
  count?: number;
  title?: string;
}) {
  return (
    <div
      className="flex items-baseline justify-between px-1 pb-2.5"
      title={title}
    >
      <span className="text-[10.5px] font-bold uppercase tracking-[0.08em] text-faint">
        {label}
      </span>
      {count !== undefined && (
        <span className="font-mono text-[10.5px] tabular-nums text-faint">
          {count}
        </span>
      )}
    </div>
  );
}

/**
 * How a filed session ended, read off the last answer it contains. The
 * decision is a real governance field, so a session row can report its outcome
 * without the sidebar guessing at one; sessions from before a report existed
 * (or that never got an answer) simply show their turn count.
 */
function sessionOutcome(session: ArchivedSession) {
  for (let i = session.messages.length - 1; i >= 0; i -= 1) {
    const report = session.messages[i].governance_report;
    if (report) {
      return {
        label: decisionLabel(report.decision).toLowerCase(),
        tone: decisionTone(report.decision)
      };
    }
  }
  return null;
}

export function Sidebar({
  isOpen,
  onClose,
  documents,
  corpusStatus,
  sessions,
  activeSessionId,
  isLoading,
  onNewAnalysis,
  onOpenSession
}: SidebarProps) {
  return (
    <>
      {/* Backdrop for the mobile drawer */}
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 md:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[248px] shrink-0 flex-col border-r border-line bg-surface transition-transform duration-200 md:static md:z-auto md:transition-none ${
          isOpen ? "translate-x-0" : "-translate-x-full md:hidden"
        }`}
      >
        <div className="flex shrink-0 items-center gap-2 border-b border-line p-3">
          <button
            className="flex h-9 flex-1 items-center justify-center gap-2 rounded-lg bg-accent px-3 text-[13px] font-bold text-on-accent hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
            onClick={onNewAnalysis}
            type="button"
            title={
              isLoading
                ? "Stops the current answer and files the thread"
                : undefined
            }
          >
            <Plus size={15} />
            New analysis
          </button>
          <button
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-raised hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 md:hidden"
            onClick={onClose}
            type="button"
            aria-label="Close sidebar"
          >
            <PanelLeftClose size={17} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          <section>
            <SectionHeader
              label="Corpus"
              count={corpusStatus === "ready" ? documents.length : undefined}
              title="Files in the corpus folder. Retrieval uses the last ingested index."
            />
            {documents.length > 0 ? (
              <div className="flex flex-col">
                {documents.map((document) => (
                  <a
                    className="group flex min-h-8 items-center gap-2 rounded-md px-2 py-1.5 text-ink hover:bg-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
                    href={documentViewUrl(document)}
                    key={document.path}
                    rel="noreferrer"
                    target="_blank"
                    title={document.path}
                  >
                    <span className="grid h-[18px] w-[26px] shrink-0 place-items-center rounded border border-line-strong bg-card text-[9px] font-bold tracking-[0.04em] text-muted">
                      {sourceFileType(document.path) ?? "DOC"}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-xs leading-tight">
                      {document.name}
                    </span>
                    <ExternalLink
                      size={11}
                      className="shrink-0 text-faint opacity-0 transition-opacity group-hover:opacity-100"
                    />
                  </a>
                ))}
              </div>
            ) : (
              <EmptyCorpusState status={corpusStatus} />
            )}
          </section>

          {sessions.length > 0 && (
            <section className="mt-6">
              <SectionHeader
                label="Sessions"
                count={sessions.length}
                title="Sessions are kept in this tab only and clear on reload."
              />
              <div className="flex flex-col">
                {sessions.map((session) => {
                  const isActive = session.id === activeSessionId;
                  const outcome = sessionOutcome(session);
                  const turns = Math.ceil(session.messages.length / 2);
                  return (
                    <button
                      className={`rounded-r-md border-l-2 px-2.5 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-not-allowed disabled:opacity-50 ${
                        isActive
                          ? "border-l-accent bg-raised"
                          : "border-l-transparent hover:bg-raised"
                      }`}
                      key={session.id}
                      onClick={() => onOpenSession(session.id)}
                      type="button"
                      disabled={isLoading}
                      aria-current={isActive ? "true" : undefined}
                      title={
                        isLoading
                          ? "Wait for the current answer to finish"
                          : isActive
                            ? "This session is open"
                            : "Reopen this session"
                      }
                    >
                      <div className="truncate text-xs leading-tight text-ink">
                        {session.title}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5">
                        {outcome && (
                          <span
                            className={`h-[5px] w-[5px] shrink-0 rounded-full ${TONE_DOT[outcome.tone]}`}
                          />
                        )}
                        <span className="truncate text-[11px] text-faint">
                          {turns} {turns === 1 ? "turn" : "turns"}
                          {outcome ? ` · ${outcome.label}` : ""}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      </aside>
    </>
  );
}

export default Sidebar;
