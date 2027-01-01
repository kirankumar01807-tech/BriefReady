import { useState } from 'react';
import StatusIcon from './StatusIcon.jsx';
import {
  copyToClipboard,
  formatBriefAsText,
  formatDeliverablesAsText,
  formatQuestionsAsText,
} from '../utils/briefFormatters.js';
import {
  createReplyRecord,
  getReplyProgress,
  reopenReplyRecord,
} from '../utils/clientReplyHelpers.js';

const SECTIONS = [
  { id: 'overview', label: 'Overview' },
  { id: 'requirements', label: 'Requirements' },
  { id: 'deliverables', label: 'Deliverables' },
  { id: 'scope', label: 'Scope' },
  { id: 'responsibilities', label: 'Responsibilities' },
  { id: 'timeline', label: 'Timeline & Budget' },
  { id: 'questions', label: 'Questions & Replies' },
];

const PRIORITY_STYLES = {
  Critical: 'border-rose-200 bg-rose-50 dark:border-rose-500/35 dark:bg-rose-500/15 text-rose-800 dark:text-rose-200 dark:border-rose-500/35 dark:bg-rose-500/15 dark:text-rose-200',
  High: 'border-amber-200 dark:border-amber-500/35 bg-amber-50 text-amber-800 dark:text-amber-300 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200',
  Medium: 'border-blue-200 bg-blue-50 dark:border-blue-500/30 dark:bg-blue-500/10 text-blue-800 dark:text-blue-300 dark:border-blue-500/35 dark:bg-blue-500/15 dark:text-blue-200',
};

const DELIVERABLE_BADGES = {
  Confirmed: 'border-emerald-200 dark:border-emerald-500/35 bg-emerald-50 text-emerald-800 dark:text-emerald-300 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-200',
  'Needs clarification': 'border-amber-200 dark:border-amber-500/35 bg-amber-50 text-amber-800 dark:text-amber-300 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200',
  'To be confirmed': 'border-slate-200 dark:border-[#293449] bg-slate-100 text-slate-700 dark:text-slate-300 dark:border-[#293449] dark:bg-[#111827] dark:text-slate-300',
};

const REQ_STATUS_BADGES = {
  CONFIRMED: 'border-emerald-200 dark:border-emerald-500/35 bg-emerald-50 text-emerald-800 dark:text-emerald-300 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-200',
  UNCLEAR: 'border-amber-200 dark:border-amber-500/35 bg-amber-50 text-amber-800 dark:text-amber-300 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200',
  MISSING: 'border-slate-200 dark:border-[#293449] bg-slate-100 text-slate-700 dark:text-slate-300 dark:border-[#293449] dark:bg-[#111827] dark:text-slate-300',
};

const REPLY_STATUS_BADGES = {
  answered: 'border-emerald-200 dark:border-emerald-500/35 bg-emerald-50 text-emerald-800 dark:text-emerald-300 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-200',
  pending: 'border-amber-200 dark:border-amber-500/35 bg-amber-50 text-amber-800 dark:text-amber-300 dark:border-amber-500/35 dark:bg-amber-500/15 dark:text-amber-200',
  reopened: 'border-blue-200 bg-blue-50 dark:border-blue-500/30 dark:bg-blue-500/10 text-blue-800 dark:text-blue-300 dark:border-blue-500/35 dark:bg-blue-500/15 dark:text-blue-200',
};

function ClientReplySourceBadge({ source }) {
  if (source !== 'client_reply') return null;
  return (
    <span className="inline-flex items-center rounded-full border border-indigo-200 dark:border-indigo-400/70/35 bg-indigo-50 dark:border-indigo-400/70/35 dark:bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold text-indigo-800">
      From Client Reply
    </span>
  );
}

function EditedBadge({ isEdited, onReset }) {
  if (!isEdited) return null;
  return (
    <div className="inline-flex items-center gap-2">
      <span className="rounded border border-blue-200 bg-blue-50 dark:border-blue-500/30 dark:bg-blue-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 dark:text-blue-400 dark:border-blue-500/35 dark:bg-blue-500/15 dark:text-blue-300">
        Human Edited
      </span>
      <button
        type="button"
        onClick={onReset}
        className="text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-navy-900 dark:hover:text-slate-100"
      >
        Reset to AI Draft
      </button>
    </div>
  );
}

function SectionCard({
  id,
  title,
  subtitle,
  isEdited,
  savedJustNow,
  onReset,
  isEditing,
  onStartEdit,
  children,
}) {
  return (
    <section
      id={`brief-section-${id}`}
      className="br-card br-fade-in scroll-mt-24 rounded-2xl transition-shadow hover:shadow-[0_2px_10px_rgba(15,31,61,0.05)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4 sm:px-6 dark:border-[#293449]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-[15px] font-semibold tracking-[-0.01em] text-navy-900 dark:text-slate-100">{title}</h3>
            {savedJustNow && (
              <span className="br-fade-in inline-flex items-center gap-1 rounded-full border border-emerald-200 dark:border-emerald-500/35 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-800 dark:text-emerald-300">
                <StatusIcon status="CONFIRMED" className="h-2.5 w-2.5" />
                Saved
              </span>
            )}
            <EditedBadge isEdited={isEdited} onReset={onReset} />
          </div>
          {subtitle && <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
        </div>

        {onStartEdit && !isEditing && (
          <button
            type="button"
            onClick={onStartEdit}
            className="min-h-[34px] rounded-lg border border-slate-300 dark:border-[#293449]/90 dark:border-[#293449] bg-white px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 transition-colors hover:border-slate-400 hover:bg-slate-50 dark:hover:bg-[#1e2a42] hover:text-navy-900 dark:hover:text-slate-100 dark:bg-[#111827] dark:text-slate-200 dark:hover:border-slate-500 dark:hover:bg-[#1e2a42] dark:hover:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          >
            Edit
          </button>
        )}
      </div>
      <div className="p-5 sm:p-6">{children}</div>
    </section>
  );
}

function linesToArray(text) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

export default function ProjectBriefView({
  brief,
  originalBrief,
  editedSections,
  isGenerating,
  error,
  onGenerate,
  onUpdateBriefSection,
  onResetSection,
  onResetAll,
  clientReplies = {},
  onSaveClientReply,
  onReopenClientReply,
  onMoveClientReply,
  onConfirmReplyAssociation,
  onUpdateBriefWithReplies,
  isUpdatingBrief = false,
  updateBriefError = null,
  changeLog = [],
  replyAssociations = [],
  preservedSections = [],
}) {
  const [activeSection, setActiveSection] = useState('overview');
  const [editingSection, setEditingSection] = useState(null);
  const [savedSection, setSavedSection] = useState(null);
  const [draft, setDraft] = useState(null);
  const [copyFeedback, setCopyFeedback] = useState({
    target: null,
    status: null,
    message: '',
  });

  function flashSaved(sectionId) {
    setSavedSection(sectionId);
    setTimeout(() => {
      setSavedSection((prev) => (prev === sectionId ? null : prev));
    }, 2000);
  }

  // Add manual deliverable state
  const [showAddDeliverable, setShowAddDeliverable] = useState(false);
  const [newDelTitle, setNewDelTitle] = useState('');
  const [newDelDesc, setNewDelDesc] = useState('');
  const [newDelStatus, setNewDelStatus] = useState('To be confirmed');

  // Inline edit single deliverable state
  const [editingDelId, setEditingDelId] = useState(null);
  const [delDraft, setDelDraft] = useState({
    description: '',
    status: 'To be confirmed',
  });

  // Stage 5: per-question reply input draft & inline validation
  const [editingReplyNum, setEditingReplyNum] = useState(null);
  const [replyDraftText, setReplyDraftText] = useState('');
  const [replyInputError, setReplyInputError] = useState('');

  async function handleCopy(target, text) {
    try {
      await copyToClipboard(text);
      setCopyFeedback({ target, status: 'ok', message: 'Copied!' });
      setTimeout(() => {
        setCopyFeedback((prev) =>
          prev.target === target
            ? { target: null, status: null, message: '' }
            : prev,
        );
      }, 2200);
    } catch (err) {
      setCopyFeedback({
        target,
        status: 'error',
        message: err?.message || 'Could not copy to clipboard.',
      });
    }
  }

  function jumpToSection(sectionId) {
    setActiveSection(sectionId);
    const el = document.getElementById(`brief-section-${sectionId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function beginEdit(section) {
    setEditingSection(section);
    if (section === 'overview') {
      setDraft({ ...brief.overview });
    } else if (section === 'requirements') {
      setDraft(
        brief.requirementsByCategory.map((g) => ({
          ...g,
          items: g.items.map((i) => ({ ...i })),
        })),
      );
    } else if (section === 'scope') {
      setDraft({
        includedText: (brief.scope.included ?? []).join('\n'),
        excludedText: (brief.scope.excluded ?? []).join('\n'),
        unresolvedText: (brief.scope.unresolved ?? []).join('\n'),
      });
    } else if (section === 'responsibilities') {
      setDraft(brief.clientResponsibilities.map((r) => ({ ...r })));
    } else if (section === 'timeline') {
      setDraft({
        deadline: brief.timelineAndBudget.deadline || 'To be confirmed',
        deadlineEvidence: brief.timelineAndBudget.deadlineEvidence || '',
        deadlineSource: brief.timelineAndBudget.deadlineSource || 'unstated',
        budget: brief.timelineAndBudget.budget || 'To be confirmed',
        budgetEvidence: brief.timelineAndBudget.budgetEvidence || '',
        budgetSource: brief.timelineAndBudget.budgetSource || 'unstated',
        milestones: (brief.timelineAndBudget.milestones ?? []).map((m) => ({
          ...m,
        })),
      });
    } else if (section === 'questions') {
      setDraft(brief.clarificationQuestions.map((q) => ({ ...q })));
    }
  }

  function cancelEdit() {
    setEditingSection(null);
    setDraft(null);
  }

  function saveEdit(section) {
    if (section === 'overview') {
      onUpdateBriefSection('overview', {
        ...brief.overview,
        projectName: draft.projectName.trim() || 'Untitled Project Brief',
        projectNameIsProvisional: draft.projectNameIsProvisional,
        purpose: draft.purpose.trim(),
        statedObjective: draft.statedObjective.trim(),
        shortDescription: draft.shortDescription.trim(),
      });
    } else if (section === 'requirements') {
      onUpdateBriefSection('requirementsByCategory', draft, 'requirements');
    } else if (section === 'scope') {
      onUpdateBriefSection('scope', {
        included: linesToArray(draft.includedText),
        excluded: linesToArray(draft.excludedText),
        unresolved: linesToArray(draft.unresolvedText),
      });
    } else if (section === 'responsibilities') {
      onUpdateBriefSection(
        'clientResponsibilities',
        draft.filter((r) => r.title.trim() || r.description.trim()),
        'responsibilities',
      );
    } else if (section === 'timeline') {
      onUpdateBriefSection(
        'timelineAndBudget',
        {
          deadline: draft.deadline.trim() || 'To be confirmed',
          deadlineEvidence: draft.deadlineEvidence,
          deadlineSource: draft.deadlineSource,
          budget: draft.budget.trim() || 'To be confirmed',
          budgetEvidence: draft.budgetEvidence,
          budgetSource: draft.budgetSource,
          milestones: draft.milestones.filter((m) => m.title.trim()),
        },
        'timeline',
      );
    } else if (section === 'questions') {
      onUpdateBriefSection(
        'clarificationQuestions',
        draft
          .filter((q) => q.question.trim())
          .slice(0, 5)
          .map((q, idx) => ({ ...q, number: idx + 1 })),
        'questions',
      );
    }
    setEditingSection(null);
    setDraft(null);
    flashSaved(section);
  }

  function toggleDeliverableCompleted(id) {
    const next = brief.deliverables.map((d) =>
      d.id === id ? { ...d, completed: !d.completed } : d,
    );
    onUpdateBriefSection('deliverables', next);
  }

  function startEditDeliverable(del) {
    setEditingDelId(del.id);
    setDelDraft({ description: del.description, status: del.status });
  }

  function saveEditDeliverable(id) {
    const next = brief.deliverables.map((d) =>
      d.id === id
        ? {
            ...d,
            description: delDraft.description.trim() || d.description,
            status: delDraft.status,
          }
        : d,
    );
    onUpdateBriefSection('deliverables', next);
    setEditingDelId(null);
  }

  function addManualDeliverable(e) {
    e.preventDefault();
    const title = newDelTitle.trim();
    const description = newDelDesc.trim();
    if (!title || !description) return;

    const newItem = {
      id: `manual-${Date.now()}`,
      title,
      description,
      evidence: '',
      status: newDelStatus,
      completed: false,
      isCustom: true,
    };
    onUpdateBriefSection('deliverables', [...brief.deliverables, newItem]);
    setNewDelTitle('');
    setNewDelDesc('');
    setNewDelStatus('To be confirmed');
    setShowAddDeliverable(false);
  }

  function deleteManualDeliverable(id) {
    const next = brief.deliverables.filter((d) => !(d.id === id && d.isCustom));
    onUpdateBriefSection('deliverables', next);
  }

  function startReplyEdit(questionNumber) {
    const existing = clientReplies[questionNumber];
    setEditingReplyNum(questionNumber);
    setReplyDraftText(existing?.answer ?? '');
    setReplyInputError('');
  }

  function cancelReplyEdit() {
    setEditingReplyNum(null);
    setReplyDraftText('');
    setReplyInputError('');
  }

  function saveReply(questionNumber) {
    const existing = clientReplies[questionNumber];
    const result = createReplyRecord(existing, replyDraftText);
    if (!result.ok) {
      setReplyInputError(result.error);
      return;
    }
    onSaveClientReply(questionNumber, result.record);
    setEditingReplyNum(null);
    setReplyDraftText('');
    setReplyInputError('');
  }

  function reopenReply(questionNumber) {
    const existing = clientReplies[questionNumber];
    onReopenClientReply(questionNumber, reopenReplyRecord(existing));
    setEditingReplyNum(questionNumber);
    setReplyDraftText(existing?.answer ?? '');
    setReplyInputError('');
  }

  // Loading state
  if (isGenerating) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="rounded-2xl border border-slate-200 dark:border-[#293449] bg-white px-6 py-16 text-center shadow-sm dark:border-[#293449] dark:bg-[#172033]"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
          <svg
            className="h-6 w-6 animate-spin"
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
        <h3 className="mt-4 text-base font-semibold text-navy-900 dark:text-slate-100">
          Generating structured project brief…
        </h3>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
          Organising verified requirements, deliverables, responsibilities, and up to 5 priority clarification questions.
        </p>
      </div>
    );
  }

  // Not generated yet
  if (!brief) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-[#293449] bg-white px-6 py-14 text-center shadow-sm dark:border-[#293449] dark:bg-[#172033]">
        {error && (
          <div
            role="alert"
            className="mx-auto mb-6 max-w-lg rounded-xl border border-rose-200 bg-rose-50 dark:border-rose-500/35 dark:bg-rose-500/15 px-4 py-3 text-left text-sm text-rose-900 dark:text-rose-200"
          >
            <p className="font-semibold">{error.title}</p>
            <p className="mt-1 text-xs">{error.message}</p>
          </div>
        )}
        <h3 className="text-lg font-semibold text-navy-900 dark:text-slate-100">
          Ready to build your editable project brief
        </h3>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          BriefReady will transform your verified requirements (including any manual edits)
          into a client-ready brief with deliverables, scope, timeline, and up to 5
          prioritised clarification questions.
        </p>
        <button
          type="button"
          onClick={onGenerate}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-navy-900 dark:bg-blue-600 dark:hover:bg-blue-500 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-navy-800 dark:hover:bg-blue-500"
        >
          Generate Project Brief
        </button>
      </div>
    );
  }

  const anyEdited = Object.values(editedSections).some(Boolean);
  const completedCount = brief.deliverables.filter((d) => d.completed).length;
  const replyProgress = getReplyProgress(
    brief.clarificationQuestions,
    clientReplies,
  );
  const navItems =
    changeLog.length > 0
      ? [{ id: 'changes', label: `Changes (${changeLog.length})` }, ...SECTIONS]
      : SECTIONS;

  return (
    <div className="space-y-5">
      {/* Toolbar: single clean location for Copy, Reset, Regenerate */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 dark:border-[#293449] bg-white p-4 dark:bg-[#111827]/75 shadow-sm dark:border-[#293449] dark:bg-[#172033] lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleCopy('full', formatBriefAsText(brief, clientReplies))}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-navy-900 dark:bg-blue-600 dark:hover:bg-blue-500 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-all hover:bg-navy-800 dark:hover:bg-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-600/25"
          >
            {copyFeedback.target === 'full' && copyFeedback.status === 'ok' && (
              <StatusIcon status="CONFIRMED" className="h-3.5 w-3.5 text-emerald-300" />
            )}
            <span>
              {copyFeedback.target === 'full' ? copyFeedback.message : 'Copy Full Brief'}
            </span>
          </button>
          <button
            type="button"
            onClick={() =>
              handleCopy('deliverables', formatDeliverablesAsText(brief.deliverables))
            }
            className="rounded-lg border border-slate-300 dark:border-[#293449] bg-white px-3 py-2 text-xs dark:bg-[#0B1120] dark:text-slate-100 dark:placeholder:text-slate-500 dark:text-slate-400 font-medium text-slate-700 dark:text-slate-300 transition-colors hover:bg-slate-50 dark:hover:bg-[#1e2a42] dark:bg-[#111827] dark:text-slate-200 dark:hover:bg-[#1e2a42]"
          >
            {copyFeedback.target === 'deliverables'
              ? copyFeedback.message
              : 'Copy Deliverables'}
          </button>
          <button
            type="button"
            onClick={() =>
              handleCopy(
                'questions',
                formatQuestionsAsText(brief.clarificationQuestions, clientReplies),
              )
            }
            className="rounded-lg border border-slate-300 dark:border-[#293449] bg-white px-3 py-2 text-xs dark:bg-[#0B1120] dark:text-slate-100 dark:placeholder:text-slate-500 dark:text-slate-400 font-medium text-slate-700 dark:text-slate-300 transition-colors hover:bg-slate-50 dark:hover:bg-[#1e2a42] dark:bg-[#111827] dark:text-slate-200 dark:hover:bg-[#1e2a42]"
          >
            {copyFeedback.target === 'questions'
              ? copyFeedback.message
              : 'Copy Questions'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {replyProgress.answered > 0 && (
            <button
              type="button"
              onClick={onUpdateBriefWithReplies}
              disabled={isUpdatingBrief}
              className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isUpdatingBrief
                ? 'Updating Brief…'
                : 'Update Brief with Client Replies'}
            </button>
          )}
          {anyEdited && originalBrief && (
            <button
              type="button"
              onClick={onResetAll}
              className="rounded-lg border border-amber-300 dark:border-amber-500/40 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 dark:text-amber-200 transition-colors hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25"
            >
              Reset Brief to AI Draft
            </button>
          )}
          <button
            type="button"
            onClick={onGenerate}
            disabled={isUpdatingBrief}
            className="rounded-lg border border-slate-300 dark:border-[#293449] bg-white px-3 py-2 text-xs dark:bg-[#0B1120] dark:text-slate-100 dark:placeholder:text-slate-500 dark:text-slate-400 font-medium text-slate-700 dark:text-slate-300 transition-colors hover:bg-slate-50 dark:hover:bg-[#1e2a42] dark:bg-[#111827] dark:text-slate-200 dark:hover:bg-[#1e2a42] disabled:cursor-not-allowed disabled:opacity-60"
          >
            Regenerate Brief
          </button>
        </div>
      </div>

      {copyFeedback.status === 'error' && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 dark:border-rose-500/35 dark:bg-rose-500/15 px-4 py-2.5 text-xs text-rose-800 dark:text-rose-200"
        >
          {copyFeedback.message}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 dark:border-rose-500/35 dark:bg-rose-500/15 px-4 py-3 text-xs text-rose-900 dark:text-rose-200"
        >
          <div>
            <span className="font-semibold">{error.title}:</span> {error.message}
          </div>
          {error.retryable && (
            <button
              type="button"
              onClick={onGenerate}
              className="shrink-0 rounded-lg border border-rose-300 dark:border-rose-400/40 bg-white px-3 py-1 text-xs font-semibold text-rose-800 dark:text-rose-200 hover:bg-rose-100 dark:bg-[#111827] dark:text-rose-200 dark:hover:bg-rose-500/20"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {updateBriefError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 dark:border-rose-500/35 dark:bg-rose-500/15 px-4 py-3 text-xs text-rose-900 dark:text-rose-200"
        >
          <div>
            <p className="font-semibold">{updateBriefError.title}</p>
            <p className="mt-0.5">
              {updateBriefError.message} All saved client replies remain intact.
            </p>
          </div>
          {updateBriefError.retryable && (
            <button
              type="button"
              onClick={onUpdateBriefWithReplies}
              disabled={isUpdatingBrief}
              className="shrink-0 rounded-lg border border-rose-300 dark:border-rose-400/40 bg-white px-3 py-1.5 text-xs font-semibold text-rose-800 dark:text-rose-200 hover:bg-rose-100 dark:bg-[#111827] dark:text-rose-200 dark:hover:bg-rose-500/20 disabled:opacity-50"
            >
              Retry Update
            </button>
          )}
        </div>
      )}

      {/* Section Navigation */}
      <nav
        aria-label="Project brief sections"
        className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 dark:border-[#293449] bg-white p-1.5 shadow-sm dark:border-[#293449] dark:bg-[#172033]"
      >
        {navItems.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => jumpToSection(s.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              activeSection === s.id
                ? 'bg-navy-900 text-white dark:bg-blue-600 dark:text-white'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1e2a42] hover:text-navy-900 dark:hover:text-slate-100'
            }`}
          >
            {s.label}
            {s.id === 'questions' && brief.clarificationQuestions.length > 0
              ? ` (${replyProgress.answered}/${replyProgress.total})`
              : ''}
            {s.id === 'deliverables'
              ? ` (${completedCount}/${brief.deliverables.length})`
              : ''}
          </button>
        ))}
      </nav>

      {/* Notice if user-edited sections were preserved untouched */}
      {preservedSections.length > 0 && (
        <div className="rounded-xl border border-blue-200 bg-blue-50 dark:border-blue-500/30 dark:bg-blue-500/10/70 dark:bg-blue-500/15 px-4 py-2.5 text-xs text-navy-900 dark:text-slate-100">
          <span className="font-semibold">User edits preserved:</span> The following
          manually edited sections were kept untouched during the client-reply update:{' '}
          <span className="font-medium">{preservedSections.join(', ')}</span>.
        </div>
      )}

      {/* Before-and-After Changes Summary (only shown after applying client replies) */}
      {changeLog.length > 0 && (
        <section
          id="brief-section-changes"
          className="scroll-mt-24 rounded-2xl border border-indigo-200 dark:border-indigo-400/70/35 bg-white dark:border-indigo-400/70/35 dark:bg-[#111827] shadow-sm dark:border-indigo-400/70/35 dark:bg-[#172033]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-100 bg-indigo-50/50 dark:border-indigo-400/70/25 dark:bg-indigo-500/10 px-6 py-4">
            <div>
              <h3 className="text-sm font-semibold text-navy-900 dark:text-slate-100">
                Before-and-After Changes from Client Replies ({changeLog.length})
              </h3>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                Verified updates traced directly to client answers you recorded
              </p>
            </div>
            <span className="rounded-full border border-indigo-200 dark:border-indigo-400/70/35 bg-white dark:border-indigo-400/70/35 dark:bg-[#111827] px-2.5 py-0.5 text-[10px] font-semibold text-indigo-800">
              Client Reply Updates
            </span>
          </div>

          <div className="space-y-3 p-6">
            {changeLog.map((entry) => (
              <article
                key={entry.id || `${entry.field}-${entry.relatedQuestionNumber}`}
                className="rounded-xl border border-slate-200 dark:border-[#293449] bg-slate-50/40 dark:bg-[#111827]/75 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-navy-900 dark:text-slate-100">{entry.field}</p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {entry.associationStatus === 'mismatch' && (
                      <span className="rounded-full border border-amber-300 dark:border-amber-500/40 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-900 dark:text-amber-200 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200">
                        Topic Mismatch · Verify Association
                      </span>
                    )}
                    <span className="rounded-full border border-indigo-200 dark:border-indigo-400/70/35 bg-indigo-50 dark:border-indigo-400/70/35 dark:bg-indigo-500/15 px-2 py-0.5 text-[10px] font-semibold text-indigo-800">
                      Q{entry.relatedQuestionNumber}
                    </span>
                  </div>
                </div>
                {entry.question && (
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Question: {entry.question}
                  </p>
                )}
                {entry.associationStatus === 'mismatch' && entry.associationReason && (
                  <p className="mt-1.5 rounded-lg border border-amber-200 dark:border-amber-500/35 bg-amber-50/70 dark:bg-amber-500/15 px-2.5 py-1.5 text-[11px] text-amber-900 dark:text-amber-200">
                    {entry.associationReason}
                  </p>
                )}

                <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-3">
                  <div className="rounded-lg border border-slate-200 dark:border-[#293449] bg-white p-3 dark:bg-[#111827]">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Before
                    </p>
                    <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">{entry.before}</p>
                  </div>
                  <div className="rounded-lg border border-indigo-200 dark:border-indigo-400/70/35 bg-indigo-50 dark:border-indigo-400/70/35 dark:bg-indigo-500/15/40 dark:bg-indigo-500/15 p-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">
                      Client Reply
                    </p>
                    <p className="mt-1 text-xs italic text-navy-900 dark:text-slate-100">
                      &ldquo;{entry.clientReply}&rdquo;
                    </p>
                  </div>
                  <div className="rounded-lg border border-emerald-200 dark:border-emerald-500/35 bg-emerald-50/40 dark:bg-emerald-500/10 p-3">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
                      After
                    </p>
                    <p className="mt-1 text-xs font-medium text-emerald-950 dark:text-emerald-200">
                      {entry.after}
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* A. Project Overview */}
      <SectionCard
        id="overview"
        title="A. Project Overview"
        subtitle="Factual summary grounded in the original client request"
        isEdited={editedSections.overview}
        savedJustNow={savedSection === 'overview'}
        onReset={() => onResetSection('overview')}
        isEditing={editingSection === 'overview'}
        onStartEdit={() => beginEdit('overview')}
      >
        {editingSection === 'overview' && draft ? (
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Project Name
              </label>
              <input
                type="text"
                value={draft.projectName}
                onChange={(e) => setDraft({ ...draft, projectName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-[#293449] bg-white dark:bg-[#0B1120] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Purpose
              </label>
              <textarea
                rows={2}
                value={draft.purpose}
                onChange={(e) => setDraft({ ...draft, purpose: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-[#293449] bg-white dark:bg-[#0B1120] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Client&apos;s Stated Objective
              </label>
              <textarea
                rows={2}
                value={draft.statedObjective}
                onChange={(e) =>
                  setDraft({ ...draft, statedObjective: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-[#293449] bg-white dark:bg-[#0B1120] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Short Description
              </label>
              <textarea
                rows={3}
                value={draft.shortDescription}
                onChange={(e) =>
                  setDraft({ ...draft, shortDescription: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-[#293449] bg-white dark:bg-[#0B1120] px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => saveEdit('overview')}
                className="rounded-lg bg-navy-900 dark:bg-blue-600 dark:hover:bg-blue-500 px-4 py-1.5 text-xs font-semibold text-white hover:bg-navy-800 dark:hover:bg-blue-500"
              >
                Save
              </button>
              <button
                type="button"
                onClick={cancelEdit}
                className="rounded-lg border border-slate-300 dark:border-[#293449] bg-white dark:bg-[#172033] px-4 py-1.5 text-xs text-slate-700 dark:text-slate-300 dark:text-slate-200 dark:hover:bg-[#1e2a42] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#1e2a42]"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Project Name
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <p className="text-lg font-bold text-navy-900 dark:text-slate-100">
                  {brief.overview.projectName}
                </p>
                {brief.overview.projectNameIsProvisional && (
                  <span className="rounded-full border border-amber-200 dark:border-amber-500/35 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                    Provisional label (unstated)
                  </span>
                )}
              </div>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Purpose
              </p>
              <p className="mt-1 text-sm text-slate-800 dark:text-slate-200">{brief.overview.purpose}</p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Stated Objective
              </p>
              <p className="mt-1 text-sm text-slate-800 dark:text-slate-200">
                {brief.overview.statedObjective}
              </p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Short Description
              </p>
              <p className="mt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {brief.overview.shortDescription}
              </p>
            </div>
          </div>
        )}
      </SectionCard>

      {/* B. Project Requirements */}
      <SectionCard
        id="requirements"
        title="B. Project Requirements"
        subtitle="Original-request facts and client-reply updates are clearly labeled separately"
        isEdited={editedSections.requirements}
        savedJustNow={savedSection === 'requirements'}
        onReset={() => onResetSection('requirements')}
        isEditing={editingSection === 'requirements'}
        onStartEdit={() => beginEdit('requirements')}
      >
        {editingSection === 'requirements' && draft ? (
          <div className="space-y-4">
            {draft.map((group, gIdx) => (
              <div key={group.category} className="rounded-xl border border-slate-200 dark:border-[#293449] p-4">
                <p className="text-xs font-semibold text-navy-900 dark:text-slate-100">{group.category}</p>
                <div className="mt-2 space-y-2">
                  {group.items.map((item, iIdx) => (
                    <div key={item.id} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                      <input
                        type="text"
                        value={item.title}
                        onChange={(e) => {
                          const next = [...draft];
                          next[gIdx].items[iIdx].title = e.target.value;
                          setDraft(next);
                        }}
                        className="rounded-lg border border-slate-300 dark:border-[#293449] bg-white dark:bg-[#0B1120] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 font-medium sm:col-span-4"
                      />
                      <input
                        type="text"
                        value={item.description}
                        onChange={(e) => {
                          const next = [...draft];
                          next[gIdx].items[iIdx].description = e.target.value;
                          setDraft(next);
                        }}
                        className="rounded-lg border border-slate-300 dark:border-[#293449] bg-white dark:bg-[#0B1120] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 sm:col-span-8"
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => saveEdit('requirements')}
                className="rounded-lg bg-navy-900 dark:bg-blue-600 dark:hover:bg-blue-500 px-4 py-1.5 text-xs font-semibold text-white"
              >
                Save
              </button>
              <button
                type="button"
                onClick={cancelEdit}
                className="rounded-lg border border-slate-300 dark:border-[#293449] bg-white dark:bg-[#172033] px-4 py-1.5 text-xs text-slate-700 dark:text-slate-300 dark:text-slate-200 dark:hover:bg-[#1e2a42] font-medium text-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : brief.requirementsByCategory.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            To be confirmed — no supported requirement categories extracted.
          </p>
        ) : (
          <div className="space-y-5">
            {brief.requirementsByCategory.map((group) => (
              <div key={group.category}>
                <h4 className="text-xs font-semibold uppercase tracking-wide text-navy-700 dark:text-blue-400">
                  {group.category} ({group.items.length})
                </h4>
                <div className="mt-2 space-y-2">
                  {group.items.map((item) => (
                    <div
                      key={`${group.category}-${item.id}-${item.title}`}
                      className={`rounded-xl border p-3.5 ${
                        item.source === 'client_reply'
                          ? 'border-indigo-200 dark:border-indigo-400/70/35 bg-indigo-50 dark:border-indigo-400/70/35 dark:bg-indigo-500/15/25 dark:bg-indigo-500/10'
                          : 'border-slate-200 dark:border-[#293449] bg-slate-50/40 dark:bg-[#111827]/75'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-navy-900 dark:text-slate-100">
                            {item.title}
                          </p>
                          <ClientReplySourceBadge source={item.source} />
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${REQ_STATUS_BADGES[item.status] ?? REQ_STATUS_BADGES.UNCLEAR}`}
                        >
                          <StatusIcon status={item.status} className="h-2.5 w-2.5" />
                          {item.status}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">{item.description}</p>
                      {item.source === 'client_reply' && item.replyQuote ? (
                        <blockquote className="mt-2 border-l-2 border-indigo-400 dark:border-indigo-400/70 pl-2.5 text-[11px] italic text-indigo-950 dark:text-indigo-200">
                          Client reply
                          {item.questionNumber ? ` (Q${item.questionNumber})` : ''}: &ldquo;
                          {item.replyQuote}&rdquo;
                        </blockquote>
                      ) : item.evidence ? (
                        <blockquote className="mt-2 border-l-2 border-slate-300 dark:border-[#293449] pl-2.5 text-[11px] italic text-slate-600 dark:text-slate-400">
                          &ldquo;{item.evidence}&rdquo;
                        </blockquote>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      {/* C. Deliverables Checklist */}
      <SectionCard
        id="deliverables"
        title="C. Deliverables Checklist"
        subtitle={`${completedCount} of ${brief.deliverables.length} completed · Nothing is marked completed automatically`}
        isEdited={editedSections.deliverables}
        onReset={() => onResetSection('deliverables')}
      >
        <div className="space-y-3">
          {brief.deliverables.map((del) => (
            <div
              key={del.id}
              className={`rounded-xl border p-4 ${
                del.completed
                  ? 'border-emerald-200 dark:border-emerald-500/35 bg-emerald-50/25 dark:bg-emerald-500/10'
                  : del.source === 'client_reply'
                    ? 'border-indigo-200 dark:border-indigo-400/70/35 bg-indigo-50 dark:border-indigo-400/70/35 dark:bg-indigo-500/15/20 dark:bg-indigo-500/10'
                    : 'border-slate-200 dark:border-[#293449] bg-white dark:bg-[#111827]/75'
              }`}
            >
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={Boolean(del.completed)}
                  onChange={() => toggleDeliverableCompleted(del.id)}
                  aria-label={`Mark ${del.title} as completed`}
                  className="mt-1 h-4 w-4 rounded border-slate-300 dark:border-[#293449] accent-navy-900"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <p
                        className={`text-sm font-semibold ${del.completed ? 'text-slate-500 dark:text-slate-400 line-through' : 'text-navy-900 dark:text-slate-100'}`}
                      >
                        {del.title}
                      </p>
                      {del.isCustom && (
                        <span className="rounded bg-navy-50 px-1.5 py-0.5 text-[10px] font-semibold text-navy-700 dark:text-blue-400 dark:bg-blue-500/15 dark:text-blue-300">
                          Manual
                        </span>
                      )}
                      <ClientReplySourceBadge source={del.source} />
                    </div>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${DELIVERABLE_BADGES[del.status] ?? DELIVERABLE_BADGES['To be confirmed']}`}
                    >
                      {del.status}
                    </span>
                  </div>

                  {editingDelId === del.id ? (
                    <div className="mt-2 space-y-2">
                      <textarea
                        rows={2}
                        value={delDraft.description}
                        onChange={(e) =>
                          setDelDraft({ ...delDraft, description: e.target.value })
                        }
                        className="w-full rounded-lg border border-blue-400 bg-white dark:bg-[#0B1120] px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={delDraft.status}
                          onChange={(e) =>
                            setDelDraft({ ...delDraft, status: e.target.value })
                          }
                          className="rounded-md border border-slate-300 dark:border-[#293449] bg-white dark:bg-[#0B1120] px-2 py-1 text-xs text-slate-900 dark:text-slate-100"
                        >
                          <option value="Confirmed">Confirmed</option>
                          <option value="Needs clarification">Needs clarification</option>
                          <option value="To be confirmed">To be confirmed</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => saveEditDeliverable(del.id)}
                          className="rounded-md bg-navy-900 dark:bg-blue-600 dark:hover:bg-blue-500 px-3 py-1 text-xs font-semibold text-white"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingDelId(null)}
                          className="rounded-md border border-slate-300 dark:border-[#293449] px-3 py-1 text-xs text-slate-700 dark:text-slate-300"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">{del.description}</p>
                      {del.source === 'client_reply' && del.replyQuote ? (
                        <blockquote className="mt-1.5 border-l-2 border-indigo-400 dark:border-indigo-400/70 pl-2.5 text-[11px] italic text-indigo-950 dark:text-indigo-200">
                          Client reply: &ldquo;{del.replyQuote}&rdquo;
                        </blockquote>
                      ) : del.evidence ? (
                        <blockquote className="mt-1.5 border-l-2 border-slate-300 dark:border-[#293449] pl-2.5 text-[11px] italic text-slate-600 dark:text-slate-400">
                          &ldquo;{del.evidence}&rdquo;
                        </blockquote>
                      ) : null}
                      <div className="mt-2 flex flex-wrap gap-3 text-[11px]">
                        <button
                          type="button"
                          onClick={() => startEditDeliverable(del)}
                          className="font-medium text-blue-700 dark:text-blue-400 hover:underline"
                        >
                          Edit
                        </button>
                        {del.isCustom && (
                          <button
                            type="button"
                            onClick={() => deleteManualDeliverable(del.id)}
                            className="font-medium text-rose-700 dark:text-rose-300 hover:underline"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}

          {showAddDeliverable ? (
            <form
              onSubmit={addManualDeliverable}
              className="space-y-2.5 rounded-xl border border-blue-200 bg-blue-50 dark:border-blue-500/30 dark:bg-blue-500/10/40 dark:bg-blue-500/10 p-4"
            >
              <p className="text-xs font-semibold text-navy-900 dark:text-slate-100">
                Add Manual Deliverable
              </p>
              <input
                type="text"
                placeholder="Deliverable title"
                value={newDelTitle}
                onChange={(e) => setNewDelTitle(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 dark:border-[#293449] bg-white px-3 py-2 text-xs dark:bg-[#0B1120] dark:text-slate-100 dark:placeholder:text-slate-500 dark:text-slate-400"
              />
              <textarea
                rows={2}
                placeholder="Description"
                value={newDelDesc}
                onChange={(e) => setNewDelDesc(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 dark:border-[#293449] bg-white px-3 py-2 text-xs dark:bg-[#0B1120] dark:text-slate-100 dark:placeholder:text-slate-500 dark:text-slate-400"
              />
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={newDelStatus}
                  onChange={(e) => setNewDelStatus(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-[#293449] bg-white px-2.5 py-1.5 text-xs dark:bg-[#0B1120] dark:text-slate-100"
                >
                  <option value="Confirmed">Confirmed</option>
                  <option value="Needs clarification">Needs clarification</option>
                  <option value="To be confirmed">To be confirmed</option>
                </select>
                <button
                  type="submit"
                  className="rounded-lg bg-navy-900 dark:bg-blue-600 dark:hover:bg-blue-500 px-3.5 py-1.5 text-xs font-semibold text-white"
                >
                  Add Deliverable
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddDeliverable(false)}
                  className="rounded-lg border border-slate-300 dark:border-[#293449] bg-white px-3.5 py-1.5 text-xs text-slate-700 dark:text-slate-300 dark:bg-[#172033] dark:text-slate-200 dark:hover:bg-[#1e2a42]"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setShowAddDeliverable(true)}
              className="rounded-lg border border-dashed border-slate-300 dark:border-[#293449] px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-blue-400 hover:bg-blue-50/40 dark:hover:bg-blue-500/15 dark:bg-blue-500/10 hover:text-navy-900 dark:hover:text-slate-100"
            >
              + Add Deliverable Manually
            </button>
          )}
        </div>
      </SectionCard>

      {/* D. Scope & Exclusions */}
      <SectionCard
        id="scope"
        title="D. Scope and Exclusions"
        subtitle="Exclusions are never invented — only explicitly stated exclusions appear"
        isEdited={editedSections.scope}
        savedJustNow={savedSection === 'scope'}
        onReset={() => onResetSection('scope')}
        isEditing={editingSection === 'scope'}
        onStartEdit={() => beginEdit('scope')}
      >
        {editingSection === 'scope' && draft ? (
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Explicitly Included (one per line)
              </label>
              <textarea
                rows={3}
                value={draft.includedText}
                onChange={(e) =>
                  setDraft({ ...draft, includedText: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-[#293449] bg-white dark:bg-[#0B1120] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Explicitly Excluded (one per line)
              </label>
              <textarea
                rows={2}
                value={draft.excludedText}
                onChange={(e) =>
                  setDraft({ ...draft, excludedText: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-[#293449] bg-white dark:bg-[#0B1120] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Unresolved Decisions (one per line)
              </label>
              <textarea
                rows={3}
                value={draft.unresolvedText}
                onChange={(e) =>
                  setDraft({ ...draft, unresolvedText: e.target.value })
                }
                className="mt-1 w-full rounded-lg border border-slate-300 dark:border-[#293449] bg-white dark:bg-[#0B1120] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => saveEdit('scope')}
                className="rounded-lg bg-navy-900 dark:bg-blue-600 dark:hover:bg-blue-500 px-4 py-1.5 text-xs font-semibold text-white"
              >
                Save
              </button>
              <button
                type="button"
                onClick={cancelEdit}
                className="rounded-lg border border-slate-300 dark:border-[#293449] bg-white dark:bg-[#172033] px-4 py-1.5 text-xs text-slate-700 dark:text-slate-300 dark:text-slate-200 dark:hover:bg-[#1e2a42] text-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-500/35/80 dark:border-emerald-500/30 bg-emerald-50/35 dark:bg-emerald-500/10 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
                Included
              </p>
              {brief.scope.included?.length > 0 ? (
                <ul className="mt-2 space-y-1.5 text-xs text-slate-800 dark:text-slate-200">
                  {brief.scope.included.map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">To be confirmed</p>
              )}
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-[#293449] bg-slate-50/70 dark:bg-[#111827] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-300">
                Explicitly Excluded
              </p>
              {brief.scope.excluded?.length > 0 ? (
                <ul className="mt-2 space-y-1.5 text-xs text-slate-800 dark:text-slate-200">
                  {brief.scope.excluded.map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs italic text-slate-500 dark:text-slate-400">
                  None explicitly excluded by client.
                </p>
              )}
            </div>
            <div className="rounded-xl border border-amber-200 dark:border-amber-500/35/80 dark:border-amber-500/30 bg-amber-50/35 dark:bg-amber-500/10 p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-800 dark:text-amber-300">
                Unresolved Decisions
              </p>
              {brief.scope.unresolved?.length > 0 ? (
                <ul className="mt-2 space-y-1.5 text-xs text-slate-800 dark:text-slate-200">
                  {brief.scope.unresolved.map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">None flagged.</p>
              )}
            </div>
          </div>
        )}
      </SectionCard>

      {/* E. Client Responsibilities */}
      <SectionCard
        id="responsibilities"
        title="E. Client Responsibilities"
        subtitle="Only responsibilities explicitly stated by the client"
        isEdited={editedSections.responsibilities}
        savedJustNow={savedSection === 'responsibilities'}
        onReset={() => onResetSection('responsibilities')}
        isEditing={editingSection === 'responsibilities'}
        onStartEdit={() => beginEdit('responsibilities')}
      >
        {editingSection === 'responsibilities' && draft ? (
          <div className="space-y-3">
            {draft.map((r, idx) => (
              <div key={r.id || idx} className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                <input
                  type="text"
                  value={r.title}
                  placeholder="Responsibility"
                  onChange={(e) => {
                    const next = [...draft];
                    next[idx].title = e.target.value;
                    setDraft(next);
                  }}
                  className="rounded-lg border border-slate-300 dark:border-[#293449] bg-white dark:bg-[#0B1120] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 sm:col-span-4"
                />
                <input
                  type="text"
                  value={r.description}
                  placeholder="Description"
                  onChange={(e) => {
                    const next = [...draft];
                    next[idx].description = e.target.value;
                    setDraft(next);
                  }}
                  className="rounded-lg border border-slate-300 dark:border-[#293449] bg-white dark:bg-[#0B1120] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 sm:col-span-8"
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setDraft([
                  ...draft,
                  { id: `resp-${Date.now()}`, title: '', description: '', evidence: '' },
                ])
              }
              className="rounded-lg border border-dashed border-slate-300 dark:border-[#293449] px-3 py-1 text-xs text-slate-700 dark:text-slate-300"
            >
              + Add Responsibility
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => saveEdit('responsibilities')}
                className="rounded-lg bg-navy-900 dark:bg-blue-600 dark:hover:bg-blue-500 px-4 py-1.5 text-xs font-semibold text-white"
              >
                Save
              </button>
              <button
                type="button"
                onClick={cancelEdit}
                className="rounded-lg border border-slate-300 dark:border-[#293449] bg-white dark:bg-[#172033] px-4 py-1.5 text-xs text-slate-700 dark:text-slate-300 dark:text-slate-200 dark:hover:bg-[#1e2a42] text-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : brief.clientResponsibilities.length === 0 ? (
          <p className="text-sm italic text-slate-500 dark:text-slate-400">
            No client responsibilities explicitly stated — confirm ownership of content,
            assets, and approvals before kickoff.
          </p>
        ) : (
          <div className="space-y-2.5">
            {brief.clientResponsibilities.map((resp) => (
              <div
                key={resp.id}
                className={`rounded-xl border p-3.5 ${
                  resp.source === 'client_reply'
                    ? 'border-indigo-200 dark:border-indigo-400/70/35 bg-indigo-50 dark:border-indigo-400/70/35 dark:bg-indigo-500/15/25 dark:bg-indigo-500/10'
                    : 'border-slate-200 dark:border-[#293449] bg-slate-50/40 dark:bg-[#111827]/75'
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-navy-900 dark:text-slate-100">{resp.title}</p>
                  <ClientReplySourceBadge source={resp.source} />
                </div>
                <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">{resp.description}</p>
                {resp.source === 'client_reply' && resp.replyQuote ? (
                  <blockquote className="mt-2 border-l-2 border-indigo-400 dark:border-indigo-400/70 pl-2.5 text-[11px] italic text-indigo-950 dark:text-indigo-200">
                    Client reply: &ldquo;{resp.replyQuote}&rdquo;
                  </blockquote>
                ) : resp.evidence ? (
                  <blockquote className="mt-2 border-l-2 border-emerald-300 dark:border-emerald-500/60 pl-2.5 text-[11px] italic text-slate-600 dark:text-slate-400">
                    &ldquo;{resp.evidence}&rdquo;
                  </blockquote>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      {/* F. Timeline & Budget */}
      <SectionCard
        id="timeline"
        title="F. Timeline and Budget"
        subtitle="Unstated fields remain marked 'To be confirmed'"
        isEdited={editedSections.timeline}
        savedJustNow={savedSection === 'timeline'}
        onReset={() => onResetSection('timeline')}
        isEditing={editingSection === 'timeline'}
        onStartEdit={() => beginEdit('timeline')}
      >
        {editingSection === 'timeline' && draft ? (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Deadline
                </label>
                <input
                  type="text"
                  value={draft.deadline}
                  onChange={(e) => setDraft({ ...draft, deadline: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 dark:border-[#293449] bg-white dark:bg-[#0B1120] px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Budget
                </label>
                <input
                  type="text"
                  value={draft.budget}
                  onChange={(e) => setDraft({ ...draft, budget: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-300 dark:border-[#293449] bg-white dark:bg-[#0B1120] px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => saveEdit('timeline')}
                className="rounded-lg bg-navy-900 dark:bg-blue-600 dark:hover:bg-blue-500 px-4 py-1.5 text-xs font-semibold text-white"
              >
                Save
              </button>
              <button
                type="button"
                onClick={cancelEdit}
                className="rounded-lg border border-slate-300 dark:border-[#293449] bg-white dark:bg-[#172033] px-4 py-1.5 text-xs text-slate-700 dark:text-slate-300 dark:text-slate-200 dark:hover:bg-[#1e2a42] text-slate-700 dark:text-slate-300"
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 dark:border-[#293449] bg-slate-50/50 dark:bg-[#111827] p-4">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Deadline
                </p>
                <ClientReplySourceBadge source={brief.timelineAndBudget.deadlineSource} />
              </div>
              <p className="mt-1.5 text-sm font-semibold text-navy-900 dark:text-slate-100">
                {brief.timelineAndBudget.deadline || 'To be confirmed'}
              </p>
              {brief.timelineAndBudget.deadlineEvidence && (
                <p className="mt-1 text-[11px] italic text-slate-500 dark:text-slate-400">
                  &ldquo;{brief.timelineAndBudget.deadlineEvidence}&rdquo;
                </p>
              )}
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-[#293449] bg-slate-50/50 dark:bg-[#111827] p-4">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  Budget
                </p>
                <ClientReplySourceBadge source={brief.timelineAndBudget.budgetSource} />
              </div>
              <p className="mt-1.5 text-sm font-semibold text-navy-900 dark:text-slate-100">
                {brief.timelineAndBudget.budget || 'To be confirmed'}
              </p>
              {brief.timelineAndBudget.budgetEvidence && (
                <p className="mt-1 text-[11px] italic text-slate-500 dark:text-slate-400">
                  &ldquo;{brief.timelineAndBudget.budgetEvidence}&rdquo;
                </p>
              )}
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-[#293449] bg-slate-50/50 dark:bg-[#111827] p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Milestones
              </p>
              {brief.timelineAndBudget.milestones?.length > 0 ? (
                <ul className="mt-1.5 space-y-1 text-xs text-slate-800 dark:text-slate-200">
                  {brief.timelineAndBudget.milestones.map((m, i) => (
                    <li key={`${m.title}-${i}`}>
                      • <strong>{m.title}</strong>: {m.timing}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1.5 text-sm font-semibold text-navy-900 dark:text-slate-100">
                  To be confirmed
                </p>
              )}
            </div>
          </div>
        )}
      </SectionCard>

      {/* G. Clarification Questions + Client Reply Workflow */}
      <SectionCard
        id="questions"
        title={`G. Clarification Questions & Client Replies (${brief.clarificationQuestions.length}/5 max)`}
        subtitle="Record responses received from your client externally — BriefReady does not message clients directly."
        isEdited={editedSections.questions}
        onReset={() => onResetSection('questions')}
      >
        {/* Reply Progress Indicator */}
        {brief.clarificationQuestions.length > 0 && (
          <div className="mb-5 rounded-xl border border-slate-200 dark:border-[#293449] bg-slate-50/70 dark:bg-[#111827] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <p className="font-semibold text-navy-900 dark:text-slate-100">
                {replyProgress.answered} of {replyProgress.total} questions answered
              </p>
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 dark:text-slate-400">
                <span className="font-medium text-emerald-700 dark:text-emerald-300">
                  {replyProgress.answered} Answered
                </span>
                <span className="font-medium text-amber-700 dark:text-amber-300">
                  {replyProgress.pending} Pending
                </span>
                {replyProgress.reopened > 0 && (
                  <span className="font-medium text-blue-700 dark:text-blue-400">
                    {replyProgress.reopened} Reopened
                  </span>
                )}
              </div>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-[#293449]">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{ width: `${replyProgress.percent}%` }}
              />
            </div>
          </div>
        )}

        {brief.clarificationQuestions.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No high-impact clarification questions required.
          </p>
        ) : (
          <div className="space-y-4">
            {brief.clarificationQuestions.map((q) => {
              const rec = clientReplies[q.number];
              const status =
                rec?.status === 'answered' && rec?.answer?.trim()
                  ? 'answered'
                  : rec?.status === 'reopened'
                    ? 'reopened'
                    : 'pending';
              const isEditingThis = editingReplyNum === q.number;

              return (
                <article
                  key={q.number}
                  className={`rounded-xl border p-4 ${
                    status === 'answered'
                      ? 'border-emerald-200 dark:border-emerald-500/35 bg-emerald-50/15 dark:bg-emerald-500/10'
                      : status === 'reopened'
                        ? 'border-blue-200 bg-blue-50 dark:border-blue-500/30 dark:bg-blue-500/10/15 dark:bg-blue-500/10'
                        : 'border-slate-200 dark:border-[#293449] bg-white dark:bg-[#111827]/75'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-navy-900 dark:text-slate-100">
                      <span className="mr-1.5 font-mono text-xs text-slate-400">
                        Q{q.number}.
                      </span>
                      {q.question}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold capitalize ${REPLY_STATUS_BADGES[status]}`}
                      >
                        <StatusIcon status={status} className="h-2.5 w-2.5" />
                        {status}
                      </span>
                      {rec?.edited && (
                        <span className="rounded border border-blue-200 bg-blue-50 dark:border-blue-500/30 dark:bg-blue-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700 dark:text-blue-400 dark:border-blue-500/35 dark:bg-blue-500/15 dark:text-blue-300">
                          Edited
                        </span>
                      )}
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${PRIORITY_STYLES[q.priority] ?? PRIORITY_STYLES.Medium}`}
                      >
                        {q.priority}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${REQ_STATUS_BADGES[q.classification] ?? REQ_STATUS_BADGES.UNCLEAR}`}
                      >
                        {q.classification}
                      </span>
                    </div>
                  </div>

                  <p className="mt-2 text-xs text-slate-700 dark:text-slate-300">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">Why it matters:</span>{' '}
                    {q.reason}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-slate-600 dark:text-slate-400">
                      Related requirement:
                    </span>{' '}
                    {q.relatedRequirement}
                  </p>

                  {/* Client reply recording area */}
                  <div className="mt-3 border-t border-slate-100 pt-3 dark:border-[#293449]">
                    {isEditingThis ? (
                      <div className="space-y-2">
                        <label
                          htmlFor={`reply-input-${q.number}`}
                          className="block text-[11px] font-semibold text-navy-800 dark:text-blue-300"
                        >
                          Client&apos;s Response (recorded manually)
                        </label>
                        <textarea
                          id={`reply-input-${q.number}`}
                          rows={2}
                          value={replyDraftText}
                          onChange={(e) => {
                            setReplyDraftText(e.target.value);
                            if (replyInputError) setReplyInputError('');
                          }}
                          placeholder="Paste or type the client's reply here..."
                          className="w-full rounded-lg border border-blue-400 bg-white px-3 py-2 text-xs dark:bg-[#0B1120] dark:text-slate-100 dark:placeholder:text-slate-500 dark:text-slate-400 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                        />
                        {replyInputError && (
                          <p className="text-[11px] font-medium text-rose-700 dark:text-rose-300">
                            {replyInputError}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => saveReply(q.number)}
                            className="rounded-lg bg-navy-900 dark:bg-blue-600 dark:hover:bg-blue-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-800 dark:hover:bg-blue-500"
                          >
                            Save Answer
                          </button>
                          <button
                            type="button"
                            onClick={cancelReplyEdit}
                            className="rounded-lg border border-slate-300 dark:border-[#293449] bg-white px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#1e2a42] dark:bg-[#172033] dark:text-slate-200 dark:hover:bg-[#1e2a42]"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : rec?.answer?.trim() ? (
                      <div className="space-y-2">
                        <div className="rounded-lg border border-indigo-200 dark:border-indigo-400/70/35 bg-indigo-50 dark:border-indigo-400/70/35 dark:bg-indigo-500/15/40 dark:bg-indigo-500/15 px-3 py-2">
                          <p className="text-[10px] font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">
                            Client Reply
                          </p>
                          <p className="mt-1 text-xs text-navy-900 dark:text-slate-100">
                            &ldquo;{rec.answer}&rdquo;
                          </p>
                        </div>

                        {(() => {
                          const assoc = replyAssociations.find(
                            (a) => a.questionNumber === q.number,
                          );
                          if (
                            !assoc ||
                            assoc.status !== 'mismatch' ||
                            rec.associationConfirmed
                          ) {
                            return null;
                          }
                          const otherQuestions =
                            brief.clarificationQuestions.filter(
                              (other) => other.number !== q.number,
                            );
                          return (
                            <div
                              role="alert"
                              className="space-y-2 rounded-lg border border-amber-300 dark:border-amber-500/40 bg-amber-50/80 dark:bg-amber-500/15 p-3 text-[11px] text-amber-950 dark:text-amber-100"
                            >
                              <p className="font-semibold">
                                Possible question mismatch — verify association
                              </p>
                              <p className="leading-relaxed">{assoc.reason}</p>
                              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                                {assoc.suggestedQuestionNumber && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onMoveClientReply?.(
                                        q.number,
                                        assoc.suggestedQuestionNumber,
                                      )
                                    }
                                    className="rounded-md bg-amber-800 px-2.5 py-1 font-semibold text-white hover:bg-amber-900"
                                  >
                                    Move to Q{assoc.suggestedQuestionNumber}
                                  </button>
                                )}
                                {otherQuestions.length > 0 && (
                                  <select
                                    defaultValue=""
                                    aria-label={`Move reply from Q${q.number} to another question`}
                                    onChange={(e) => {
                                      const targetNum = Number(e.target.value);
                                      if (targetNum) {
                                        onMoveClientReply?.(q.number, targetNum);
                                      }
                                    }}
                                    className="rounded-md border border-amber-300 dark:border-amber-500/40 bg-white px-2 py-1 text-[11px] font-medium text-amber-950 dark:text-amber-100 dark:bg-[#111827] dark:text-amber-100"
                                  >
                                    <option value="">Move to question…</option>
                                    {otherQuestions.map((oq) => (
                                      <option key={oq.number} value={oq.number}>
                                        Q{oq.number}: {oq.relatedRequirement}
                                      </option>
                                    ))}
                                  </select>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    onConfirmReplyAssociation?.(q.number)
                                  }
                                  className="rounded-md border border-amber-400 dark:border-amber-500/50 bg-white px-2.5 py-1 font-medium text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:bg-[#172033] dark:text-amber-200 dark:hover:bg-amber-500/25"
                                >
                                  Keep Under Q{q.number}
                                </button>
                              </div>
                            </div>
                          );
                        })()}

                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <button
                            type="button"
                            onClick={() => startReplyEdit(q.number)}
                            className="rounded-md border border-slate-300 dark:border-[#293449] bg-white px-2.5 py-1 font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#1e2a42] dark:bg-[#172033] dark:text-slate-200 dark:hover:bg-[#1e2a42]"
                          >
                            Edit Answer
                          </button>
                          {status === 'answered' && (
                            <button
                              type="button"
                              onClick={() => reopenReply(q.number)}
                              className="rounded-md border border-blue-200 bg-blue-50 dark:border-blue-500/30 dark:bg-blue-500/10 px-2.5 py-1 font-medium text-blue-800 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-500/25"
                            >
                              Reopen
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startReplyEdit(q.number)}
                        className="rounded-lg border border-dashed border-slate-300 dark:border-[#293449] bg-slate-50/60 dark:bg-[#111827]/80 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-blue-400 hover:bg-blue-50/40 dark:hover:bg-blue-500/15 dark:bg-blue-500/10 hover:text-navy-900 dark:hover:text-slate-100"
                      >
                        + Record Client Answer
                      </button>
                    )}
                  </div>
                </article>
              );
            })}

            {/* Primary Stage 5 action at the bottom of Questions */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 dark:border-blue-500/30 dark:bg-blue-500/10/50 dark:bg-blue-500/10 p-4">
              <div>
                <p className="text-xs font-semibold text-navy-900 dark:text-slate-100">
                  Ready to apply saved client replies?
                </p>
                <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                  Unanswered questions remain pending and user-edited sections will not be overwritten.
                </p>
              </div>
              <button
                type="button"
                onClick={onUpdateBriefWithReplies}
                disabled={isUpdatingBrief || replyProgress.answered === 0}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-55"
              >
                {isUpdatingBrief ? (
                  <>
                    <svg
                      className="h-3.5 w-3.5 animate-spin"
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
                    <span>Updating Brief…</span>
                  </>
                ) : (
                  <span>Update Brief with Client Replies</span>
                )}
              </button>
            </div>
          </div>
        )}
      </SectionCard>

      {(brief.meta?.updatedAt || brief.meta?.generatedAt) && (
        <p className="border-t border-slate-200 dark:border-[#293449]/80 pt-5 dark:border-[#293449] text-center text-xs text-slate-500 dark:text-slate-400">
          {brief.meta.updatedAt
            ? `Updated ${new Date(brief.meta.updatedAt).toLocaleTimeString()}`
            : `Generated ${new Date(brief.meta.generatedAt).toLocaleTimeString()}`}{' '}
          · All sections remain editable drafts.
        </p>
      )}
    </div>
  );
}
