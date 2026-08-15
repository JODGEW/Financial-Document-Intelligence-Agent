/**
 * Citation tracing between an answer's prose and its retrieved evidence.
 *
 * There are no numbered citation markers to work with. The agent cites the way
 * governance/grounding_validator.py parses — a bare corpus filename, optionally
 * followed by a page — and the API exposes no per-claim source index. So the
 * only true link between a sentence and a chunk is the filename itself, and the
 * only filenames worth marking are the ones this answer actually retrieved.
 * Matching is built from the answer's own `sources`, never from a generic
 * "anything ending in .pdf" rule, so a filename mentioned in passing that was
 * never retrieved stays unmarked instead of implying evidence that isn't there.
 */
/**
 * The only field tracing needs. Chat sends `RetrievedSource` and the review
 * API sends `SafeReviewSource` with nullable fields, so callers narrow to this
 * shape rather than this module knowing about either payload.
 */
export type CitationSource = { source_name: string };

export type CitationChunk =
  | { kind: "text"; text: string }
  | { kind: "citation"; text: string; sourceName: string };

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * A matcher over exactly this answer's retrieved filenames, plus an adjacent
 * page reference when one directly follows. Longest name first so a filename
 * that is a prefix of another can't win the match.
 */
export function buildCitationMatcher(
  sources: CitationSource[] | undefined
): RegExp | null {
  const names = Array.from(
    new Set((sources ?? []).map((source) => source.source_name).filter(Boolean))
  ).sort((a, b) => b.length - a.length);

  if (names.length === 0) {
    return null;
  }
  const alternation = names.map(escapeRegExp).join("|");
  // The page tail is deliberately tight: only punctuation and whitespace may
  // sit between the name and "page N" / "p. N", so a mark can never swallow a
  // clause of prose the way the validator's 80-character window would.
  return new RegExp(
    `(?:${alternation})(?:\\s*[,(]?\\s*(?:page\\s+|p\\.\\s*)\\d+\\)?)?`,
    "gi"
  );
}

/** Which retrieved source a matched span refers to, in the sources' own casing. */
function resolveSourceName(matched: string, sources: CitationSource[]): string {
  const lowered = matched.toLowerCase();
  const hit = sources.find((source) =>
    lowered.startsWith(source.source_name.toLowerCase())
  );
  return hit ? hit.source_name : matched;
}

/**
 * Split one run of answer text into plain and citation spans. Returns a single
 * text chunk when nothing matches, so callers can skip the wrapping entirely.
 */
export function splitCitations(
  text: string,
  matcher: RegExp | null,
  sources: CitationSource[]
): CitationChunk[] {
  if (!matcher || !text) {
    return [{ kind: "text", text }];
  }

  const chunks: CitationChunk[] = [];
  let cursor = 0;
  // A shared /g regex carries lastIndex between calls; reset before each run.
  matcher.lastIndex = 0;

  for (
    let match = matcher.exec(text);
    match !== null;
    match = matcher.exec(text)
  ) {
    if (match.index > cursor) {
      chunks.push({ kind: "text", text: text.slice(cursor, match.index) });
    }
    chunks.push({
      kind: "citation",
      text: match[0],
      sourceName: resolveSourceName(match[0], sources)
    });
    cursor = match.index + match[0].length;
    // A zero-length match would loop forever; the pattern can't produce one
    // (every alternative is a non-empty filename), but advance defensively.
    if (match[0].length === 0) {
      matcher.lastIndex += 1;
    }
  }

  if (cursor < text.length) {
    chunks.push({ kind: "text", text: text.slice(cursor) });
  }
  return chunks;
}

/** Two source names refer to the same document. */
export function sameSource(
  a: string | null | undefined,
  b: string | null | undefined
): boolean {
  return (
    a !== null &&
    a !== undefined &&
    b !== null &&
    b !== undefined &&
    a.toLowerCase() === b.toLowerCase()
  );
}
