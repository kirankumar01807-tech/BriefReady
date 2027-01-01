import { useMemo, useState } from 'react';
import StatusIcon from './StatusIcon.jsx';

const STATUS_META = {
  CONFIRMED: {
    label: 'Confirmed',
    badge:
      'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/35',
    quoteBorder:
      'border-emerald-300 bg-emerald-50/40 dark:border-emerald-500/60 dark:bg-emerald-500/10',
    activeRing:
      'border-emerald-500 ring-2 ring-emerald-500/20 bg-emerald-50/15 dark:border-emerald-400 dark:ring-emerald-400/25 dark:bg-emerald-500/10',
  },
  UNCLEAR: {
    label: 'Unclear',
    badge:
      'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/35',
    quoteBorder:
      'border-amber-300 bg-amber-50/40 dark:border-amber-500/60 dark:bg-amber-500/10',
    activeRing:
      'border-amber-500 ring-2 ring-amber-500/20 bg-amber-50/15 dark:border-amber-400 dark:ring-amber-400/25 dark:bg-amber-500/10',
  },
  MISSING: {
    label: 'Missing',
    badge:
      'bg-slate-100 text-slate-700 border-slate-300 dark:bg-[#111827] dark:text-slate-300 dark:border-slate-600',
    quoteBorder:
      'border-slate-200 bg-slate-50 dark:border-[#293449] dark:bg-[#111827]',
    activeRing:
      'border-slate-500 ring-2 ring-slate-400/25 bg-slate-50/50 dark:border-slate-400 dark:ring-slate-400/20 dark:bg-[#1e2a42]/60',
  },
};

const EVIDENCE_BADGES = {
  VERIFIED_EXACT: {
    label: 'Verified · Exact',
    cls: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-300',
  },
  VERIFIED_NORMALIZED: {
    label: 'Verified · Normalized',
    cls: 'border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-500/35 dark:bg-blue-500/15 dark:text-blue-300',
  },
  UNVERIFIED: {
    label: 'Unverified Evidence',
    cls: 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-300',
  },
  NOT_APPLICABLE: {
    label: 'No Evidence (Missing)',
    cls: 'border-slate-200 bg-slate-100 text-slate-600 dark:border-[#293449] dark:bg-[#111827] dark:text-slate-400',
  },
};

const CATEGORY_LABELS = {
  feature: 'Feature',
  deliverable: 'Deliverable',
  technical: 'Technical',
  design: 'Design',
  deadline: 'Deadline',
  responsibility: 'Responsibility',
  constraint: 'Constraint',
  other: 'General',
};

const FILTER_TABS = ['ALL', 'CONFIRMED', 'UNCLEAR', 'MISSING', 'REVIEW'];

function LoadingState() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-1 flex-col justify-center gap-5 px-6 py-10"
    >
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
          <svg
            className="h-5 w-5 animate-spin"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
            />
          </svg>
        </div>
        <div>
          <p className="text-sm font-semibold text-navy-900 dark:text-slate-100">
            Analysing client request…
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Extracting requirements, verifying verbatim quotes, and detecting contextual vague terms.
          </p>
        </div>
      </div>

      <div className="space-y-3 animate-pulse">
        <div className="h-16 rounded-xl bg-slate-100 dark:bg-[#111827]" />
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="h-14 rounded-xl bg-slate-100 dark:bg-[#111827]" />
          <div className="h-14 rounded-xl bg-slate-100 dark:bg-[#111827]" />
          <div className="h-14 rounded-xl bg-slate-100 dark:bg-[#111827]" />
          <div className="h-14 rounded-xl bg-slate-100 dark:bg-[#111827]" />
        </div>
        <div className="h-24 rounded-xl bg-slate-100 dark:bg-[#111827]" />
        <div className="h-24 rounded-xl bg-slate-100 dark:bg-[#111827]" />
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-navy-100 bg-navy-50 text-blue-600 dark:border-blue-500/25 dark:bg-blue-500/10 dark:text-blue-400">
        <svg
          width="26"
          height="26"
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            d="M9 5H7C5.89543 5 5 5.89543 5 7V19C5 20.1046 5.89543 21 7 21H17C18.1046 21 19 20.1046 19 19V7C19 5.89543 18.1046 5 17 5H15"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
          <rect
            x="9"
            y="3"
            width="6"
            height="4"
            rx="1.2"
            stroke="currentColor"
            strokeWidth="1.7"
          />
          <path
            d="M9 12H15M9 16H13"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      </div>

      <h3 className="mt-5 text-base font-semibold text-navy-900 dark:text-slate-100">
        No brief generated yet
      </h3>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-slate-600 dark:text-slate-400">
        Paste a client request on the left and click{' '}
        <span className="font-medium text-navy-900 dark:text-slate-200">
          Analyse Request
        </span>{' '}
        to extract verified facts, unclear terms, and missing decisions.
      </p>

      <div className="mt-7 grid w-full max-w-md grid-cols-1 gap-2.5 text-left sm:grid-cols-3">
        <div className="rounded-xl border border-dashed border-emerald-200 bg-emerald-50/40 px-3 py-2.5 dark:border-emerald-500/35 dark:bg-emerald-500/10">
          <p className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
            <StatusIcon status="CONFIRMED" className="h-3 w-3" />
            Confirmed
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Exact quote verified
          </p>
        </div>
        <div className="rounded-xl border border-dashed border-amber-200 bg-amber-50/40 px-3 py-2.5 dark:border-amber-500/35 dark:bg-amber-500/10">
          <p className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">
            <StatusIcon status="UNCLEAR" className="h-3 w-3" />
            Unclear
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Needs clarification
          </p>
        </div>
        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-3 py-2.5 dark:border-[#293449] dark:bg-[#111827]">
          <p className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
            <StatusIcon status="MISSING" className="h-3 w-3" />
            Missing
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Unaddressed decision
          </p>
        </div>
      </div>
    </div>
  );
}

function ErrorBanner({ error, onRetry, canRetry, isLoading }) {
  return (
    <div
      role="alert"
      className="br-fade-in mx-5 mt-5 rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-3.5 text-left sm:mx-6 dark:border-rose-500/35 dark:bg-rose-500/15"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-rose-900 dark:text-rose-200">
            {error.title}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-rose-800 dark:text-rose-200/90">
            {error.message}
          </p>
          {error.code && (
            <p className="mt-1.5 font-mono text-[11px] text-rose-600 dark:text-rose-300/80">
              Code: {error.code}
            </p>
          )}
        </div>

        {canRetry && (
          <button
            type="button"
            onClick={onRetry}
            disabled={isLoading}
            className="shrink-0 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-800 shadow-xs transition-colors hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-rose-400/40 dark:bg-[#111827] dark:text-rose-200 dark:hover:bg-rose-500/20"
          >
            Retry
          </button>
        )}
      </div>
    </div>
  );
}

function RequirementCard({
  item,
  effectiveStatus,
  effectiveDescription,
  needsReview,
  isEdited,
  isSelected,
  onSelect,
  onUpdateReview,
  onResetReview,
}) {
  const [isEditingDesc, setIsEditingDesc] = useState(false);
  const [draftDesc, setDraftDesc] = useState(effectiveDescription);

  const meta = STATUS_META[effectiveStatus] ?? STATUS_META.UNCLEAR;
  const evidenceBadge =
    EVIDENCE_BADGES[item.evidenceStatus] ?? EVIDENCE_BADGES.UNVERIFIED;
  const categoryLabel = CATEGORY_LABELS[item.category] ?? CATEGORY_LABELS.other;
  const matchCount = item.evidenceSpans?.length ?? (item.evidenceSpan ? 1 : 0);

  function startEdit(event) {
    event.stopPropagation();
    setDraftDesc(effectiveDescription);
    setIsEditingDesc(true);
  }

  function saveEdit(event) {
    event.stopPropagation();
    const cleaned = draftDesc.trim();
    if (cleaned) {
      onUpdateReview(item.id, { description: cleaned });
    }
    setIsEditingDesc(false);
  }

  function cancelEdit(event) {
    event.stopPropagation();
    setDraftDesc(effectiveDescription);
    setIsEditingDesc(false);
  }

  return (
    <article
      onClick={() => onSelect(item)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(item);
        }
      }}
      role="button"
      tabIndex={0}
      aria-pressed={isSelected}
      className={`br-card-interactive cursor-pointer rounded-xl border p-4 text-left focus:outline-none focus:ring-2 focus:ring-blue-500/35 ${
        isSelected
          ? meta.activeRing
          : 'border-slate-200/90 bg-white dark:border-[#293449] dark:bg-[#111827]/75'
      }`}
    >
      {/* Card header */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] font-semibold text-slate-400 dark:text-slate-500">
              #{item.id}
            </span>
            <h4 className="text-sm font-semibold text-navy-900 dark:text-slate-100">
              {item.title}
            </h4>
            {isEdited && (
              <span className="rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 dark:border-blue-500/35 dark:bg-blue-500/15 dark:text-blue-300">
                Human Edited
              </span>
            )}
            {effectiveStatus !== item.status && (
              <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:border-[#293449] dark:bg-[#172033] dark:text-slate-300">
                AI draft: {STATUS_META[item.status]?.label ?? item.status}
              </span>
            )}
            {needsReview && (
              <span className="rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-300">
                Needs Review
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:border-[#293449] dark:bg-[#172033] dark:text-slate-400">
            {categoryLabel}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.badge}`}
          >
            <StatusIcon status={effectiveStatus} className="h-3 w-3 shrink-0" />
            {meta.label}
          </span>
        </div>
      </div>

      {/* Description (editable draft) */}
      {isEditingDesc ? (
        <div
          className="mt-2.5 space-y-2"
          onClick={(e) => e.stopPropagation()}
        >
          <textarea
            value={draftDesc}
            onChange={(e) => setDraftDesc(e.target.value)}
            rows={3}
            aria-label={`Edit description for requirement ${item.id}`}
            className="w-full rounded-lg border border-blue-400 bg-white px-3 py-2 text-xs leading-relaxed text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/25 dark:border-blue-500/70 dark:bg-[#0B1120] dark:text-slate-100"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={saveEdit}
              className="rounded-md bg-navy-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-navy-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              Save
            </button>
            <button
              type="button"
              onClick={cancelEdit}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 dark:border-[#293449] dark:bg-[#172033] dark:text-slate-300 dark:hover:bg-[#1e2a42]"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <p className="mt-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
          {effectiveDescription}
        </p>
      )}

      {/* Evidence block & verification status */}
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <span
          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${evidenceBadge.cls}`}
        >
          {evidenceBadge.label}
        </span>
        {matchCount > 1 && (
          <span className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
            {matchCount} occurrences in source
          </span>
        )}
        {isSelected && item.evidence && (
          <span className="text-[10px] font-semibold text-blue-700 dark:text-blue-400">
            Highlighted on left
          </span>
        )}
      </div>

      {item.status === 'MISSING' ? (
        <p className="mt-2 rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-2 text-[11px] italic text-slate-500 dark:border-[#293449] dark:bg-[#0B1120]/60 dark:text-slate-400">
          No quotation — not addressed in the original request.
        </p>
      ) : item.evidence ? (
        <blockquote
          className={`mt-2 rounded-r-lg border-l-2 px-3 py-2 text-xs italic text-slate-700 dark:text-slate-200 ${meta.quoteBorder}`}
        >
          &ldquo;{item.evidence}&rdquo;
        </blockquote>
      ) : (
        <p className="mt-2 rounded-lg border border-dashed border-rose-200 bg-rose-50/50 px-3 py-2 text-[11px] text-rose-800 dark:border-rose-500/35 dark:bg-rose-500/10 dark:text-rose-200">
          Unsupported or missing quotation — verify manually before treating as fact.
        </p>
      )}

      <p className="mt-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
        <span className="font-semibold text-slate-600 dark:text-slate-300">
          Why:
        </span>{' '}
        {item.reason}
      </p>

      {/* Human review controls */}
      <div
        className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-[#293449]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <span>Status:</span>
            <select
              value={effectiveStatus}
              onChange={(e) =>
                onUpdateReview(item.id, { status: e.target.value })
              }
              aria-label={`Classification for requirement ${item.id}`}
              className="rounded-md border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 focus:border-blue-500 focus:outline-none dark:border-[#293449] dark:bg-[#0B1120] dark:text-slate-200"
            >
              <option value="CONFIRMED">Confirmed</option>
              <option value="UNCLEAR">Unclear</option>
              <option value="MISSING">Missing</option>
            </select>
          </label>

          <button
            type="button"
            onClick={() =>
              onUpdateReview(item.id, { needsReview: !needsReview })
            }
            className={`rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors ${
              needsReview
                ? 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200 dark:hover:bg-rose-500/25'
                : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50 hover:text-navy-900 dark:border-[#293449] dark:bg-[#172033] dark:text-slate-300 dark:hover:bg-[#1e2a42] dark:hover:text-slate-100'
            }`}
          >
            {needsReview ? 'Unflag Review' : 'Flag for Review'}
          </button>

          {!isEditingDesc && (
            <button
              type="button"
              onClick={startEdit}
              className="rounded-md border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-50 hover:text-navy-900 dark:border-[#293449] dark:bg-[#172033] dark:text-slate-300 dark:hover:bg-[#1e2a42] dark:hover:text-slate-100"
            >
              Edit Description
            </button>
          )}
        </div>

        {isEdited && (
          <button
            type="button"
            onClick={() => onResetReview(item.id)}
            className="text-[11px] font-medium text-slate-500 hover:text-navy-900 dark:text-slate-400 dark:hover:text-slate-100"
          >
            Reset AI draft
          </button>
        )}
      </div>
    </article>
  );
}

export default function AnalysisPanel({
  analysis,
  isLoading,
  error,
  onRetry,
  canRetry,
  selectedRequirementId,
  selectedVagueTermKey,
  onSelectRequirement,
  onSelectVagueTerm,
  reviewEdits,
  onUpdateReview,
  onResetReview,
}) {
  const [activeFilter, setActiveFilter] = useState('ALL');

  const resolvedRequirements = useMemo(() => {
    if (!analysis?.requirements) return [];
    return analysis.requirements.map((item) => {
      const edit = reviewEdits[item.id] ?? {};
      const effectiveStatus = edit.status ?? item.status;
      const effectiveDescription = edit.description ?? item.description;
      const needsReview =
        edit.needsReview !== undefined ? edit.needsReview : Boolean(item.needsReview);
      const isEdited =
        edit.status !== undefined && edit.status !== item.status
          ? true
          : edit.description !== undefined && edit.description !== item.description;

      return {
        item,
        effectiveStatus,
        effectiveDescription,
        needsReview,
        isEdited,
      };
    });
  }, [analysis, reviewEdits]);

  const counts = useMemo(() => {
    return resolvedRequirements.reduce(
      (acc, entry) => {
        if (acc[entry.effectiveStatus] !== undefined) {
          acc[entry.effectiveStatus] += 1;
        }
        if (entry.needsReview) acc.REVIEW += 1;
        return acc;
      },
      { CONFIRMED: 0, UNCLEAR: 0, MISSING: 0, REVIEW: 0 },
    );
  }, [resolvedRequirements]);

  const filteredRequirements = useMemo(() => {
    if (activeFilter === 'ALL') return resolvedRequirements;
    if (activeFilter === 'REVIEW') {
      return resolvedRequirements.filter((entry) => entry.needsReview);
    }
    return resolvedRequirements.filter(
      (entry) => entry.effectiveStatus === activeFilter,
    );
  }, [resolvedRequirements, activeFilter]);

  const statusBadgeText = isLoading
    ? 'Analysing…'
    : analysis
      ? `${resolvedRequirements.length} Items Extracted`
      : error
        ? 'Action Required'
        : 'Awaiting Analysis';

  return (
    <section
      aria-labelledby="brief-output-heading"
      className="br-card br-fade-in flex h-full min-h-[420px] flex-col rounded-2xl"
    >
      {/* Panel header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4 sm:px-6 dark:border-[#293449]">
        <div>
          <h2
            id="brief-output-heading"
            className="text-sm font-semibold text-navy-900 dark:text-slate-100"
          >
            Structured Project Brief
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Click any requirement to highlight evidence · Classifications are editable drafts
          </p>
        </div>
        <span
          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
            analysis || isLoading
              ? 'border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-500/35 dark:bg-blue-500/15 dark:text-blue-300'
              : error
                ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-300'
                : 'border-slate-200 bg-slate-50 text-slate-600 dark:border-[#293449] dark:bg-[#111827] dark:text-slate-400'
          }`}
        >
          {statusBadgeText}
        </span>
      </div>

      {error && (
        <ErrorBanner
          error={error}
          onRetry={onRetry}
          canRetry={canRetry}
          isLoading={isLoading}
        />
      )}

      {isLoading ? (
        <LoadingState />
      ) : !analysis ? (
        <EmptyState />
      ) : (
        <div className="flex flex-1 flex-col gap-5 p-5 sm:p-6">
          {/* Downgrade safeguard alert */}
          {analysis.meta?.unverifiedQuoteDowngrades > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200">
              <span className="font-semibold">Honesty safeguard triggered:</span>{' '}
              {analysis.meta.unverifiedQuoteDowngrades}{' '}
              {analysis.meta.unverifiedQuoteDowngrades === 1
                ? 'item had a quote'
                : 'items had quotes'}{' '}
              that could not be matched verbatim in the original request and{' '}
              {analysis.meta.unverifiedQuoteDowngrades === 1 ? 'was' : 'were'} downgraded
              to <strong>Unclear</strong> and flagged for manual review.
            </div>
          )}

          {/* Project Overview */}
          <div className="rounded-xl border border-navy-100 bg-navy-50/60 p-4 dark:border-[#293449] dark:bg-[#111827]">
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-navy-700 dark:text-blue-400">
              Project Overview
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
              {analysis.projectOverview}
            </p>
          </div>

          {/* Summary count cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/50 px-3.5 py-2.5 dark:border-emerald-500/30 dark:bg-emerald-500/10">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                Confirmed
              </p>
              <p className="mt-0.5 text-2xl font-bold text-emerald-900 dark:text-emerald-200">
                {counts.CONFIRMED}
              </p>
            </div>
            <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 px-3.5 py-2.5 dark:border-amber-500/30 dark:bg-amber-500/10">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                Unclear
              </p>
              <p className="mt-0.5 text-2xl font-bold text-amber-900 dark:text-amber-200">
                {counts.UNCLEAR}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-[#293449] dark:bg-[#111827]">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
                Missing
              </p>
              <p className="mt-0.5 text-2xl font-bold text-navy-900 dark:text-slate-100">
                {counts.MISSING}
              </p>
            </div>
            <div className="rounded-xl border border-rose-200/80 bg-rose-50/40 px-3.5 py-2.5 dark:border-rose-500/30 dark:bg-rose-500/10">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-rose-700 dark:text-rose-300">
                Review
              </p>
              <p className="mt-0.5 text-2xl font-bold text-rose-900 dark:text-rose-200">
                {counts.REVIEW}
              </p>
            </div>
          </div>

          {/* Evidence Verification Summary Bar */}
          {analysis.meta?.evidenceSummary && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2 text-[11px] text-slate-600 dark:border-[#293449] dark:bg-[#111827] dark:text-slate-400">
              <span className="font-semibold text-navy-900 dark:text-slate-200">
                Evidence Check:
              </span>
              <span>{analysis.meta.evidenceSummary.verifiedExact} exact</span>
              <span>{analysis.meta.evidenceSummary.verifiedNormalized} normalized</span>
              <span>{analysis.meta.evidenceSummary.unverifiedDowngrades} unverified</span>
              <span>
                {analysis.meta.evidenceSummary.missingWithoutEvidence} missing (no quote)
              </span>
            </div>
          )}

          {/* Extracted Requirements + Filter Tabs */}
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-[#293449]">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-navy-900 dark:text-slate-200">
                Extracted Requirements
              </h3>
              <div className="flex flex-wrap rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-[#293449] dark:bg-[#111827]">
                {FILTER_TABS.map((tab) => {
                  const isActive = activeFilter === tab;
                  const label =
                    tab === 'ALL'
                      ? `All (${resolvedRequirements.length})`
                      : tab === 'REVIEW'
                        ? `Review (${counts.REVIEW})`
                        : `${STATUS_META[tab].label} (${counts[tab]})`;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setActiveFilter(tab)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        isActive
                          ? 'bg-white text-navy-900 shadow-xs dark:bg-[#1e2a42] dark:text-slate-100'
                          : 'text-slate-600 hover:text-navy-900 dark:text-slate-400 dark:hover:text-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-3 space-y-3">
              {filteredRequirements.length === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500 dark:border-[#293449] dark:text-slate-400">
                  No requirements match this filter.
                </p>
              ) : (
                filteredRequirements.map(
                  ({
                    item,
                    effectiveStatus,
                    effectiveDescription,
                    needsReview,
                    isEdited,
                  }) => (
                    <RequirementCard
                      key={`${item.id}-${item.title}`}
                      item={item}
                      effectiveStatus={effectiveStatus}
                      effectiveDescription={effectiveDescription}
                      needsReview={needsReview}
                      isEdited={isEdited}
                      isSelected={selectedRequirementId === item.id}
                      onSelect={(reqItem) =>
                        onSelectRequirement({ ...reqItem, effectiveStatus })
                      }
                      onUpdateReview={onUpdateReview}
                      onResetReview={onResetReview}
                    />
                  ),
                )
              )}
            </div>
          </div>

          {/* Contextual Vague Expressions */}
          <div className="rounded-xl border border-amber-200/80 bg-amber-50/25 p-4 dark:border-amber-500/30 dark:bg-amber-500/10">
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-amber-800 dark:text-amber-300">
              Contextual Vague Expressions ({analysis.vagueTerms?.length ?? 0})
            </h3>
            {analysis.vagueTerms?.length > 0 ? (
              <div className="mt-3 space-y-2.5">
                {analysis.vagueTerms.map((entry, idx) => {
                  const isObj = typeof entry === 'object' && entry !== null;
                  const term = isObj ? entry.term : String(entry);
                  const key = `${term}-${idx}`;
                  const isSelected = selectedVagueTermKey === key;

                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => onSelectVagueTerm(isObj ? entry : { term }, key)}
                      className={`w-full rounded-xl border p-3 text-left transition-colors ${
                        isSelected
                          ? 'border-blue-500 bg-blue-50/40 ring-2 ring-blue-500/20 dark:border-blue-400 dark:bg-blue-500/15 dark:ring-blue-400/25'
                          : 'border-amber-200/80 bg-white hover:border-amber-300 dark:border-[#293449] dark:bg-[#111827] dark:hover:border-amber-500/50'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-900 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200">
                          &ldquo;{term}&rdquo;
                        </span>
                        <span className="text-[10px] font-medium text-blue-700 dark:text-blue-400">
                          Click to highlight sentence
                        </span>
                      </div>

                      {isObj && entry.sentence && (
                        <blockquote className="mt-2 border-l-2 border-amber-300 pl-2.5 text-xs italic text-slate-700 dark:border-amber-500/60 dark:text-slate-300">
                          {entry.sentence}
                        </blockquote>
                      )}

                      {isObj && entry.reason && (
                        <p className="mt-1.5 text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                          <span className="font-semibold text-slate-700 dark:text-slate-200">
                            Why it needs clarification:
                          </span>{' '}
                          {entry.reason}
                        </p>
                      )}

                      {isObj && entry.question && (
                        <p className="mt-1 text-[11px] leading-relaxed text-navy-800 dark:text-slate-200">
                          <span className="font-semibold text-blue-800 dark:text-blue-400">
                            Suggested question:
                          </span>{' '}
                          {entry.question}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                No ambiguous expressions flagged in context.
              </p>
            )}
          </div>

          {/* Missing Decisions */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-[#293449] dark:bg-[#111827]">
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-navy-800 dark:text-slate-200">
              Missing Decisions ({analysis.missingDecisions?.length ?? 0})
            </h3>
            {analysis.missingDecisions?.length > 0 ? (
              <ul className="mt-2.5 space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                {analysis.missingDecisions.map((decision) => (
                  <li key={decision} className="flex items-start gap-2">
                    <span
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600 dark:bg-blue-400"
                      aria-hidden="true"
                    />
                    <span>{decision}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                No missing decisions flagged.
              </p>
            )}
          </div>

          {/* Overall Summary */}
          <div className="br-fade-in rounded-xl border border-blue-200/80 bg-blue-50/50 p-4 dark:border-blue-500/30 dark:bg-blue-500/10">
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-blue-800 dark:text-blue-300">
              Overall Summary
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-navy-900 dark:text-slate-100">
              {analysis.overallSummary}
            </p>
            {analysis.meta?.analyzedAt && (
              <p className="mt-2.5 text-[11px] text-slate-500 dark:text-slate-400">
                Analysed {new Date(analysis.meta.analyzedAt).toLocaleTimeString()} · Editable draft
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
