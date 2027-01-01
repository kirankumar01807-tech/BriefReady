import { useEffect, useRef } from 'react';

const HIGHLIGHT_STYLES = {
  CONFIRMED:
    'bg-emerald-200/85 text-emerald-950 ring-2 ring-emerald-500/70 dark:bg-emerald-500/30 dark:text-emerald-50 dark:ring-emerald-400/80',
  UNCLEAR:
    'bg-amber-200/90 text-amber-950 ring-2 ring-amber-500/70 dark:bg-amber-500/30 dark:text-amber-50 dark:ring-amber-400/80',
  MISSING:
    'bg-slate-200 text-slate-900 ring-2 ring-slate-400 dark:bg-slate-600/50 dark:text-slate-100 dark:ring-slate-400',
  VAGUE:
    'bg-blue-200/85 text-navy-950 ring-2 ring-blue-500/70 dark:bg-blue-500/30 dark:text-blue-50 dark:ring-blue-400/80',
};

const EVIDENCE_BADGES = {
  VERIFIED_EXACT: {
    label: 'Exact Match',
    cls: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-300',
  },
  VERIFIED_NORMALIZED: {
    label: 'Normalized Match',
    cls: 'border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-500/35 dark:bg-blue-500/15 dark:text-blue-300',
  },
  UNVERIFIED: {
    label: 'Evidence Unverified',
    cls: 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-300',
  },
  NOT_APPLICABLE: {
    label: 'No Quote Expected',
    cls: 'border-slate-200 bg-slate-100 text-slate-700 dark:border-[#293449] dark:bg-[#111827] dark:text-slate-300',
  },
};

function renderHighlightedText(sourceText, activeSpan, innerTermSpan, toneClass, markRef) {
  if (
    !activeSpan ||
    typeof activeSpan.start !== 'number' ||
    typeof activeSpan.end !== 'number' ||
    activeSpan.start < 0 ||
    activeSpan.end > sourceText.length ||
    activeSpan.start >= activeSpan.end
  ) {
    return <span>{sourceText}</span>;
  }

  const before = sourceText.slice(0, activeSpan.start);
  const after = sourceText.slice(activeSpan.end);

  const hasValidInnerTerm =
    innerTermSpan &&
    typeof innerTermSpan.start === 'number' &&
    typeof innerTermSpan.end === 'number' &&
    innerTermSpan.start >= activeSpan.start &&
    innerTermSpan.end <= activeSpan.end &&
    innerTermSpan.start < innerTermSpan.end;

  if (hasValidInnerTerm) {
    const sentBeforeTerm = sourceText.slice(activeSpan.start, innerTermSpan.start);
    const termText = sourceText.slice(innerTermSpan.start, innerTermSpan.end);
    const sentAfterTerm = sourceText.slice(innerTermSpan.end, activeSpan.end);

    return (
      <>
        <span>{before}</span>
        <mark ref={markRef} className={`rounded-sm px-0.5 ${toneClass}`}>
          {sentBeforeTerm}
          <strong className="rounded-xs bg-blue-600/20 px-0.5 font-bold underline decoration-blue-700 decoration-2 underline-offset-2 dark:bg-blue-400/30 dark:decoration-blue-300">
            {termText}
          </strong>
          {sentAfterTerm}
        </mark>
        <span>{after}</span>
      </>
    );
  }

  const match = sourceText.slice(activeSpan.start, activeSpan.end);

  return (
    <>
      <span>{before}</span>
      <mark
        ref={markRef}
        className={`rounded-sm px-0.5 font-medium ${toneClass}`}
      >
        {match}
      </mark>
      <span>{after}</span>
    </>
  );
}

export default function SourceEvidencePanel({
  sourceText,
  selectedRequirement,
  selectedOccurrenceIndex,
  onChangeOccurrence,
  selectedVagueTerm,
  onClearSelection,
}) {
  const markRef = useRef(null);

  let activeSpan = null;
  let allSpans = [];
  let toneKey = 'CONFIRMED';
  let statusBadge = null;
  let warningMessage = null;
  let selectionTitle = null;

  if (selectedVagueTerm) {
    toneKey = 'VAGUE';
    selectionTitle = `Vague term: "${selectedVagueTerm.term}"`;
    if (selectedVagueTerm.sentenceSpan) {
      activeSpan = selectedVagueTerm.sentenceSpan;
      allSpans = [selectedVagueTerm.sentenceSpan];
      statusBadge = {
        label: 'Exact Sentence',
        cls: 'border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-500/35 dark:bg-blue-500/15 dark:text-blue-300',
      };
    } else {
      warningMessage =
        'Could not locate this vague expression verbatim in the original request.';
    }
  } else if (selectedRequirement) {
    toneKey = selectedRequirement.effectiveStatus;
    selectionTitle = `#${selectedRequirement.id} ${selectedRequirement.title}`;
    statusBadge =
      EVIDENCE_BADGES[selectedRequirement.evidenceStatus] ??
      EVIDENCE_BADGES.UNVERIFIED;

    allSpans =
      selectedRequirement.evidenceSpans?.length > 0
        ? selectedRequirement.evidenceSpans
        : selectedRequirement.evidenceSpan
          ? [selectedRequirement.evidenceSpan]
          : [];

    if (selectedRequirement.status === 'MISSING') {
      activeSpan = null;
      warningMessage =
        'This requirement was classified as Missing — there is no supporting quotation in the original client request.';
    } else if (selectedRequirement.evidenceVerified && allSpans.length > 0) {
      const clampedIndex = Math.min(
        Math.max(0, selectedOccurrenceIndex),
        allSpans.length - 1,
      );
      activeSpan = allSpans[clampedIndex];
    } else {
      activeSpan = null;
      warningMessage =
        'Supporting evidence could not be located verbatim in the original client request. Do not treat this item as verified fact without manual review.';
    }
  }

  useEffect(() => {
    if (activeSpan && markRef.current) {
      markRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [activeSpan?.start, activeSpan?.end]);

  const toneClass = HIGHLIGHT_STYLES[toneKey] ?? HIGHLIGHT_STYLES.CONFIRMED;
  const hasMultipleMatches = allSpans.length > 1;
  const innerTermSpan = selectedVagueTerm?.termSpan ?? null;

  return (
    <div className="flex flex-1 flex-col p-5">
      {/* Selection indicator bar */}
      {selectionTitle ? (
        <div className="br-fade-in mb-3 rounded-xl border border-slate-200/90 bg-slate-50/80 px-3.5 py-2.5 dark:border-[#293449] dark:bg-[#111827]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-navy-900 dark:text-slate-100">
                {selectionTitle}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {statusBadge && (
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusBadge.cls}`}
                >
                  {statusBadge.label}
                </span>
              )}
              <button
                type="button"
                onClick={onClearSelection}
                className="rounded px-1.5 py-0.5 text-[11px] font-medium text-slate-500 hover:bg-slate-200/70 hover:text-navy-900 dark:text-slate-400 dark:hover:bg-[#293449] dark:hover:text-slate-100"
              >
                Clear
              </button>
            </div>
          </div>

          {hasMultipleMatches && (
            <div className="mt-2 flex items-center justify-between border-t border-slate-200/70 pt-2 text-[11px] text-slate-600 dark:border-[#293449] dark:text-slate-400">
              <span>
                Match {selectedOccurrenceIndex + 1} of {allSpans.length} in source
              </span>
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    onChangeOccurrence(
                      (selectedOccurrenceIndex - 1 + allSpans.length) %
                        allSpans.length,
                    )
                  }
                  className="rounded border border-slate-300 bg-white px-2 py-0.5 font-medium text-slate-700 hover:bg-slate-100 dark:border-[#293449] dark:bg-[#172033] dark:text-slate-200 dark:hover:bg-[#1e2a42]"
                >
                  Prev
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChangeOccurrence(
                      (selectedOccurrenceIndex + 1) % allSpans.length,
                    )
                  }
                  className="rounded border border-slate-300 bg-white px-2 py-0.5 font-medium text-slate-700 hover:bg-slate-100 dark:border-[#293449] dark:bg-[#172033] dark:text-slate-200 dark:hover:bg-[#1e2a42]"
                >
                  Next
                </button>
              </div>
            </div>
          )}

          {warningMessage && (
            <p
              role="alert"
              className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] leading-relaxed text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200"
            >
              {warningMessage}
            </p>
          )}
        </div>
      ) : (
        <p className="mb-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-600 dark:border-[#293449] dark:bg-[#111827]/70 dark:text-slate-400">
          Click any{' '}
          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
            Confirmed
          </span>{' '}
          or{' '}
          <span className="font-semibold text-amber-700 dark:text-amber-400">
            Unclear
          </span>{' '}
          requirement — or a vague expression — on the right to highlight its exact quotation here.
        </p>
      )}

      {/* Read-only original client request */}
      <div
        aria-label="Original client request source text"
        className="br-scroll max-h-[440px] min-h-[240px] flex-1 overflow-y-auto whitespace-pre-wrap break-words rounded-xl border border-slate-200/90 bg-slate-50/50 p-4 text-sm leading-7 text-slate-800 dark:border-[#293449] dark:bg-[#111827] dark:text-slate-200"
      >
        {renderHighlightedText(sourceText, activeSpan, innerTermSpan, toneClass, markRef)}
      </div>

      <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
        <span>Read-only snapshot ({sourceText.length.toLocaleString()} chars)</span>
        <span>Original text is never auto-modified</span>
      </div>
    </div>
  );
}
