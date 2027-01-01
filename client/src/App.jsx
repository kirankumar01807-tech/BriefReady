import { useEffect, useRef, useState } from 'react';
import Header from './components/Header.jsx';
import AnalysisPanel from './components/AnalysisPanel.jsx';
import SourceEvidencePanel from './components/SourceEvidencePanel.jsx';
import ProjectBriefView from './components/ProjectBriefView.jsx';
import {
  analyzeClientRequest,
  checkApiHealth,
  generateProjectBrief,
  updateBriefWithReplies,
} from './services/api.js';
import { buildClientReplyPayload } from './utils/clientReplyHelpers.js';

const MAX_LENGTH = 20000;
const MIN_LENGTH = 10;
const STORAGE_KEY = 'briefready_workspace_v1';
const THEME_STORAGE_KEY = 'briefready_theme';

function getInitialTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // Fallback to light
  }
  return 'light';
}

function loadSavedState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function formatError(status, data) {
  if (status >= 500 && !data?.error) {
    return {
      title: 'Unable to reach backend API',
      message:
        'The backend server returned an empty error response. Make sure the Express server is running on port 5000 and click Retry.',
      code: `HTTP_${status}`,
      retryable: true,
    };
  }

  const code = data?.error || `HTTP_${status}`;
  const message =
    data?.message || `The server responded with status ${status}. Please try again.`;

  const titles = {
    VALIDATION_ERROR: 'Please review your input',
    NO_ANSWERED_REPLIES: 'No answered client replies yet',
    GEMINI_NOT_CONFIGURED: 'Gemini API key required',
    AI_AUTH_ERROR: 'Gemini authentication failed',
    AI_QUOTA_EXCEEDED: 'Gemini rate limit reached',
    AI_MODEL_ERROR: 'Gemini model unavailable',
    AI_TIMEOUT: 'Request timed out',
    AI_MALFORMED_RESPONSE: 'Malformed AI response',
    AI_INCOMPLETE_RESPONSE: 'Incomplete AI response',
    AI_SERVICE_UNAVAILABLE: 'Gemini temporarily unavailable',
    AI_SERVICE_ERROR: 'Gemini service error',
  };

  return {
    title: titles[code] ?? 'Request could not be completed',
    message,
    code,
    retryable: status !== 400,
  };
}

export default function App() {
  const saved = useState(() => loadSavedState())[0];

  // Theme preference (kept completely separate from workspace data)
  const [theme, setTheme] = useState(getInitialTheme);

  const [requestText, setRequestText] = useState(saved?.requestText ?? '');
  const [analyzedSourceText, setAnalyzedSourceText] = useState(saved?.analyzedSourceText ?? '');
  const [leftTab, setLeftTab] = useState(saved?.analyzedSourceText ? 'evidence' : 'edit');
  const [workspaceView, setWorkspaceView] = useState(saved?.workspaceView ?? 'evidence');
  const [lastSubmittedText, setLastSubmittedText] = useState(saved?.analyzedSourceText ?? '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [analysis, setAnalysis] = useState(saved?.analysis ?? null);
  const [errorState, setErrorState] = useState(null);

  // Stage 3: Click-to-highlight & human review state
  const [selectedRequirement, setSelectedRequirement] = useState(null);
  const [selectedOccurrenceIndex, setSelectedOccurrenceIndex] = useState(0);
  const [selectedVagueTerm, setSelectedVagueTerm] = useState(null);
  const [selectedVagueTermKey, setSelectedVagueTermKey] = useState(null);
  const [reviewEdits, setReviewEdits] = useState(saved?.reviewEdits ?? {});

  // Stage 4: Editable Project Brief state
  const [originalBrief, setOriginalBrief] = useState(saved?.originalBrief ?? null);
  const [brief, setBrief] = useState(saved?.brief ?? null);
  const [editedBriefSections, setEditedBriefSections] = useState(saved?.editedBriefSections ?? {});
  const [isGeneratingBrief, setIsGeneratingBrief] = useState(false);
  const [briefError, setBriefError] = useState(null);

  // Stage 5 & 6: Client Replies, Associations & Before-and-After Updates state
  const [clientReplies, setClientReplies] = useState(saved?.clientReplies ?? {});
  const [changeLog, setChangeLog] = useState(saved?.changeLog ?? []);
  const [replyAssociations, setReplyAssociations] = useState(saved?.replyAssociations ?? []);
  const [preservedSections, setPreservedSections] = useState(saved?.preservedSections ?? []);
  const [isUpdatingBrief, setIsUpdatingBrief] = useState(false);
  const [updateBriefError, setUpdateBriefError] = useState(null);

  // Synchronous in-flight guards to prevent duplicate simultaneous requests
  const isAnalyzingRef = useRef(false);
  const isGeneratingBriefRef = useRef(false);
  const isUpdatingBriefRef = useRef(false);

  // Sync theme class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  // Listen to OS theme changes only when user has NOT saved a manual preference
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');

    function handleSystemChange(event) {
      try {
        const stored = localStorage.getItem(THEME_STORAGE_KEY);
        if (stored === 'dark' || stored === 'light') return;
      } catch {
        // Ignore
      }
      setTheme(event.matches ? 'dark' : 'light');
    }

    mq.addEventListener('change', handleSystemChange);
    return () => mq.removeEventListener('change', handleSystemChange);
  }, []);

  function handleToggleTheme() {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage errors safely
      }
      return next;
    });
  }

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          requestText,
          analyzedSourceText,
          workspaceView,
          analysis,
          reviewEdits,
          originalBrief,
          brief,
          editedBriefSections,
          clientReplies,
          changeLog,
          replyAssociations,
          preservedSections,
        }),
      );
    } catch {
      // Ignore storage quota issues safely
    }
  }, [
    requestText,
    analyzedSourceText,
    workspaceView,
    analysis,
    reviewEdits,
    originalBrief,
    brief,
    editedBriefSections,
    clientReplies,
    changeLog,
    replyAssociations,
    preservedSections,
  ]);

  // Keep health warm check silent without rendering a noisy badge
  useEffect(() => {
    checkApiHealth().catch(() => {});
  }, []);

  async function runAnalysis(textToAnalyze) {
    if (isAnalyzingRef.current) return;

    const trimmed = textToAnalyze.trim();

    if (trimmed.length === 0) {
      setErrorState({
        title: 'Client request required',
        message: 'Please paste a client project request before clicking Analyse Request.',
        code: 'EMPTY_INPUT',
        retryable: false,
      });
      return;
    }

    if (trimmed.length < MIN_LENGTH) {
      setErrorState({
        title: 'More detail needed',
        message: `Please enter at least ${MIN_LENGTH} characters describing the client request.`,
        code: 'VALIDATION_ERROR',
        retryable: false,
      });
      return;
    }

    isAnalyzingRef.current = true;
    setLastSubmittedText(trimmed);
    setIsSubmitting(true);
    setErrorState(null);

    try {
      const response = await analyzeClientRequest(trimmed);

      if (!response.ok) {
        setErrorState(formatError(response.status, response.data));
        return;
      }

      setAnalysis(response.data);
      setAnalyzedSourceText(trimmed);
      setLeftTab('evidence');
      setWorkspaceView('evidence');
      setSelectedRequirement(null);
      setSelectedOccurrenceIndex(0);
      setSelectedVagueTerm(null);
      setSelectedVagueTermKey(null);
      setReviewEdits({});
      setBrief(null);
      setOriginalBrief(null);
      setEditedBriefSections({});
      setBriefError(null);
      setClientReplies({});
      setChangeLog([]);
      setReplyAssociations([]);
      setPreservedSections([]);
      setUpdateBriefError(null);
    } catch {
      setErrorState({
        title: 'Unable to reach backend API',
        message:
          'Make sure the Express server is running on port 5000 and click Retry.',
        code: 'NETWORK_ERROR',
        retryable: true,
      });
    } finally {
      isAnalyzingRef.current = false;
      setIsSubmitting(false);
    }
  }

  async function handleGenerateBrief() {
    if (!analysis || !analyzedSourceText || isGeneratingBriefRef.current) return;

    const mergedAnalysis = {
      ...analysis,
      requirements: analysis.requirements.map((item) => {
        const edit = reviewEdits[item.id] ?? {};
        return {
          ...item,
          status: edit.status ?? item.status,
          description: edit.description ?? item.description,
        };
      }),
    };

    isGeneratingBriefRef.current = true;
    setWorkspaceView('brief');
    setIsGeneratingBrief(true);
    setBriefError(null);
    setUpdateBriefError(null);

    try {
      const response = await generateProjectBrief(analyzedSourceText, mergedAnalysis);
      if (!response.ok) {
        setBriefError(formatError(response.status, response.data));
        return;
      }
      setOriginalBrief(response.data);
      setBrief(response.data);
      setEditedBriefSections({});
      setClientReplies({});
      setChangeLog([]);
      setReplyAssociations([]);
      setPreservedSections([]);
    } catch {
      setBriefError({
        title: 'Unable to reach backend API',
        message: 'Could not reach the backend server to generate the brief. Please retry.',
        code: 'NETWORK_ERROR',
        retryable: true,
      });
    } finally {
      isGeneratingBriefRef.current = false;
      setIsGeneratingBrief(false);
    }
  }

  async function handleUpdateBriefWithReplies() {
    if (!analysis || !brief || !analyzedSourceText || isUpdatingBriefRef.current) {
      return;
    }

    const payloadReplies = buildClientReplyPayload(
      brief.clarificationQuestions,
      clientReplies,
    );
    const hasAnswered = payloadReplies.some(
      (r) => r.status === 'answered' && r.answer.length > 0,
    );

    if (!hasAnswered) {
      setUpdateBriefError({
        title: 'No answered client replies yet',
        message:
          'Save at least one client answer before updating the project brief.',
        code: 'NO_ANSWERED_REPLIES',
        retryable: false,
      });
      return;
    }

    isUpdatingBriefRef.current = true;
    setIsUpdatingBrief(true);
    setUpdateBriefError(null);

    try {
      const response = await updateBriefWithReplies({
        requestText: analyzedSourceText,
        analysis,
        currentBrief: brief,
        editedSections: editedBriefSections,
        clientReplies: payloadReplies,
      });

      if (!response.ok) {
        setUpdateBriefError(formatError(response.status, response.data));
        return;
      }

      setBrief(response.data);
      setChangeLog(response.data.changeLog ?? []);
      setReplyAssociations(response.data.replyAssociations ?? []);
      setPreservedSections(response.data.meta?.preservedUserSections ?? []);

      if ((response.data.changeLog?.length ?? 0) > 0) {
        setTimeout(() => {
          document
            .getElementById('brief-section-changes')
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 80);
      }
    } catch {
      setUpdateBriefError({
        title: 'Unable to reach backend API',
        message:
          'Could not reach the backend server to update the brief. Please click Retry Update.',
        code: 'NETWORK_ERROR',
        retryable: true,
      });
    } finally {
      isUpdatingBriefRef.current = false;
      setIsUpdatingBrief(false);
    }
  }

  function handleSaveClientReply(questionNumber, record) {
    setClientReplies((prev) => ({
      ...prev,
      [questionNumber]: record,
    }));
    setUpdateBriefError(null);
  }

  function handleReopenClientReply(questionNumber, record) {
    setClientReplies((prev) => ({
      ...prev,
      [questionNumber]: record,
    }));
  }

  function handleMoveClientReply(fromQuestionNumber, toQuestionNumber) {
    if (!fromQuestionNumber || !toQuestionNumber || fromQuestionNumber === toQuestionNumber) {
      return;
    }
    setClientReplies((prev) => {
      const moving = prev[fromQuestionNumber];
      if (!moving?.answer?.trim()) return prev;
      const existingTarget = prev[toQuestionNumber];
      const combinedAnswer = existingTarget?.answer?.trim()
        ? `${existingTarget.answer.trim()}\n${moving.answer.trim()}`
        : moving.answer.trim();

      const next = { ...prev };
      delete next[fromQuestionNumber];
      next[toQuestionNumber] = {
        answer: combinedAnswer,
        status: 'answered',
        edited: true,
        associationConfirmed: true,
        updatedAt: new Date().toISOString(),
      };
      return next;
    });

    setReplyAssociations((prev) =>
      prev.filter((a) => a.questionNumber !== fromQuestionNumber),
    );
    setChangeLog((prev) =>
      prev.map((entry) =>
        entry.relatedQuestionNumber === fromQuestionNumber &&
        entry.associationStatus === 'mismatch'
          ? {
              ...entry,
              relatedQuestionNumber: toQuestionNumber,
              associationStatus: 'confirmed',
              associationReason: '',
              question:
                brief?.clarificationQuestions?.find(
                  (q) => q.number === toQuestionNumber,
                )?.question ?? entry.question,
            }
          : entry,
      ),
    );
  }

  function handleConfirmReplyAssociation(questionNumber) {
    setClientReplies((prev) => {
      const existing = prev[questionNumber];
      if (!existing) return prev;
      return {
        ...prev,
        [questionNumber]: {
          ...existing,
          associationConfirmed: true,
        },
      };
    });
    setReplyAssociations((prev) =>
      prev.map((a) =>
        a.questionNumber === questionNumber
          ? { ...a, status: 'confirmed', reason: 'Association manually confirmed by reviewer.' }
          : a,
      ),
    );
    setChangeLog((prev) =>
      prev.map((entry) =>
        entry.relatedQuestionNumber === questionNumber
          ? { ...entry, associationStatus: 'confirmed', associationReason: '' }
          : entry,
      ),
    );
  }

  function handleUpdateBriefSection(key, value, editedKey = key) {
    setBrief((prev) => (prev ? { ...prev, [key]: value } : prev));
    const flagKey =
      editedKey === 'requirementsByCategory'
        ? 'requirements'
        : editedKey === 'clientResponsibilities'
          ? 'responsibilities'
          : editedKey === 'timelineAndBudget'
            ? 'timeline'
            : editedKey === 'clarificationQuestions'
              ? 'questions'
              : editedKey;
    setEditedBriefSections((prev) => ({ ...prev, [flagKey]: true }));
  }

  function handleResetBriefSection(sectionId) {
    if (!originalBrief) return;
    const keyMap = {
      overview: 'overview',
      requirements: 'requirementsByCategory',
      deliverables: 'deliverables',
      scope: 'scope',
      responsibilities: 'clientResponsibilities',
      timeline: 'timelineAndBudget',
      questions: 'clarificationQuestions',
    };
    const dataKey = keyMap[sectionId];
    if (!dataKey) return;

    setBrief((prev) =>
      prev ? { ...prev, [dataKey]: structuredClone(originalBrief[dataKey]) } : prev,
    );
    setEditedBriefSections((prev) => ({ ...prev, [sectionId]: false }));
  }

  function handleResetAllBrief() {
    if (!originalBrief) return;
    setBrief(structuredClone(originalBrief));
    setEditedBriefSections({});
    setChangeLog([]);
    setReplyAssociations([]);
    setPreservedSections([]);
  }

  function handleSubmit(event) {
    event.preventDefault();
    runAnalysis(requestText);
  }

  function handleRetry() {
    const text = requestText.trim() || lastSubmittedText;
    if (text) {
      runAnalysis(text);
    }
  }

  function handleClear() {
    setRequestText('');
    setAnalyzedSourceText('');
    setLeftTab('edit');
    setWorkspaceView('evidence');
    setLastSubmittedText('');
    setAnalysis(null);
    setErrorState(null);
    setSelectedRequirement(null);
    setSelectedOccurrenceIndex(0);
    setSelectedVagueTerm(null);
    setSelectedVagueTermKey(null);
    setReviewEdits({});
    setOriginalBrief(null);
    setBrief(null);
    setEditedBriefSections({});
    setBriefError(null);
    setClientReplies({});
    setChangeLog([]);
    setReplyAssociations([]);
    setPreservedSections([]);
    setUpdateBriefError(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }

  function handleSelectRequirement(req) {
    setSelectedVagueTerm(null);
    setSelectedVagueTermKey(null);
    setSelectedRequirement(req);
    setSelectedOccurrenceIndex(0);
    if (analyzedSourceText) {
      setLeftTab('evidence');
    }
  }

  function handleSelectVagueTerm(entry, key) {
    setSelectedRequirement(null);
    setSelectedOccurrenceIndex(0);
    setSelectedVagueTerm(entry);
    setSelectedVagueTermKey(key);
    if (analyzedSourceText) {
      setLeftTab('evidence');
    }
  }

  function handleClearSelection() {
    setSelectedRequirement(null);
    setSelectedOccurrenceIndex(0);
    setSelectedVagueTerm(null);
    setSelectedVagueTermKey(null);
  }

  function handleUpdateReview(id, patch) {
    setReviewEdits((prev) => ({
      ...prev,
      [id]: {
        ...(prev[id] ?? {}),
        ...patch,
      },
    }));

    if (selectedRequirement?.id === id && patch.status) {
      setSelectedRequirement((prev) =>
        prev ? { ...prev, effectiveStatus: patch.status } : prev,
      );
    }
  }

  function handleResetReview(id) {
    setReviewEdits((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });

    if (selectedRequirement?.id === id) {
      const originalItem = analysis?.requirements?.find((r) => r.id === id);
      if (originalItem) {
        setSelectedRequirement((prev) =>
          prev ? { ...prev, effectiveStatus: originalItem.status } : prev,
        );
      }
    }
  }

  const showEvidenceView = Boolean(analyzedSourceText && leftTab === 'evidence');
  const showHeroBriefButton = Boolean(
    analysis && !(workspaceView === 'brief' && brief),
  );

  return (
    <div className="br-page-bg flex min-h-screen flex-col">
      <Header theme={theme} onToggleTheme={handleToggleTheme} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-11 lg:px-8">
        {/* Hero heading */}
        <section className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-blue-50/90 px-3 py-1 text-xs font-medium text-blue-700 dark:border-blue-500/30 dark:bg-blue-500/15 dark:text-blue-300">
              <span
                className="h-1.5 w-1.5 rounded-full bg-blue-600 dark:bg-blue-400"
                aria-hidden="true"
              />
              <span>Honest project scoping</span>
            </div>

            <h1 className="mt-3.5 text-3xl font-bold tracking-[-0.03em] text-navy-900 sm:text-[2.5rem] sm:leading-[1.12] dark:text-slate-100">
              Turn vague requests into clear project briefs.
            </h1>

            <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-slate-600 sm:text-base dark:text-slate-400">
              Verify every claim against the original text, record client replies, and
              maintain an editable brief — so{' '}
              <span className="font-semibold text-navy-900 dark:text-slate-100">
                an unstated detail is never presented as fact.
              </span>
            </p>
          </div>

          {showHeroBriefButton && (
            <button
              type="button"
              onClick={handleGenerateBrief}
              disabled={isGeneratingBrief}
              className="min-h-[42px] shrink-0 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-[0_2px_6px_rgba(37,99,235,0.22)] transition-all hover:bg-blue-700 hover:shadow-[0_4px_12px_rgba(37,99,235,0.28)] focus:outline-none focus:ring-4 focus:ring-blue-600/20 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-blue-500 dark:hover:bg-blue-400"
            >
              {isGeneratingBrief
                ? 'Generating Brief…'
                : brief
                  ? 'Open Project Brief →'
                  : 'Generate Project Brief →'}
            </button>
          )}
        </section>

        {/* Workspace View Switcher (Evidence Verification <-> Project Brief) */}
        {analysis && (
          <div className="br-fade-in mt-8 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 pb-3.5 dark:border-[#293449]">
            <div className="inline-flex rounded-xl border border-slate-200/90 bg-white p-1 shadow-[0_1px_2px_rgba(15,31,61,0.04)] dark:border-[#293449] dark:bg-[#111827]">
              <button
                type="button"
                onClick={() => setWorkspaceView('evidence')}
                className={`min-h-[36px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all sm:px-4 ${
                  workspaceView === 'evidence'
                    ? 'bg-navy-900 text-white shadow-xs dark:bg-blue-600 dark:text-white'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-navy-900 dark:text-slate-400 dark:hover:bg-[#172033] dark:hover:text-slate-100'
                }`}
              >
                1. Evidence Verification
              </button>
              <button
                type="button"
                onClick={() => setWorkspaceView('brief')}
                className={`min-h-[36px] rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all sm:px-4 ${
                  workspaceView === 'brief'
                    ? 'bg-navy-900 text-white shadow-xs dark:bg-blue-600 dark:text-white'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-navy-900 dark:text-slate-400 dark:hover:bg-[#172033] dark:hover:text-slate-100'
                }`}
              >
                2. Project Brief {brief ? '✓' : ''}
              </button>
            </div>

            <button
              type="button"
              onClick={handleClear}
              className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-700 dark:text-slate-400 dark:hover:bg-rose-500/15 dark:hover:text-rose-300"
            >
              Start New Request
            </button>
          </div>
        )}

        {/* Active View */}
        {workspaceView === 'brief' && analysis ? (
          <div key="view-brief" className="br-fade-in mt-6">
            <ProjectBriefView
              brief={brief}
              originalBrief={originalBrief}
              editedSections={editedBriefSections}
              isGenerating={isGeneratingBrief}
              error={briefError}
              onGenerate={handleGenerateBrief}
              onUpdateBriefSection={handleUpdateBriefSection}
              onResetSection={handleResetBriefSection}
              onResetAll={handleResetAllBrief}
              clientReplies={clientReplies}
              onSaveClientReply={handleSaveClientReply}
              onReopenClientReply={handleReopenClientReply}
              onMoveClientReply={handleMoveClientReply}
              onConfirmReplyAssociation={handleConfirmReplyAssociation}
              onUpdateBriefWithReplies={handleUpdateBriefWithReplies}
              isUpdatingBrief={isUpdatingBrief}
              updateBriefError={updateBriefError}
              changeLog={changeLog}
              replyAssociations={replyAssociations}
              preservedSections={preservedSections}
            />
          </div>
        ) : (
          <div
            key="view-evidence"
            className="br-fade-in mt-7 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start"
          >
            {/* LEFT PANEL: Original Client Request / Click-to-Highlight Source Evidence */}
            <section
              aria-labelledby="client-request-heading"
              className="br-card flex flex-col rounded-2xl lg:sticky lg:top-[88px] lg:col-span-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4 dark:border-[#293449]">
                <div>
                  <h2
                    id="client-request-heading"
                    className="text-sm font-semibold text-navy-900 dark:text-slate-100"
                  >
                    Original Client Request
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {showEvidenceView
                      ? 'Click-to-highlight source verification'
                      : 'Raw inquiry, email, or meeting notes'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {analyzedSourceText && (
                    <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-[#293449] dark:bg-[#111827]">
                      <button
                        type="button"
                        onClick={() => setLeftTab('evidence')}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          leftTab === 'evidence'
                            ? 'bg-white text-navy-900 shadow-xs dark:bg-[#1e2a42] dark:text-slate-100'
                            : 'text-slate-600 hover:text-navy-900 dark:text-slate-400 dark:hover:text-slate-200'
                        }`}
                      >
                        Source
                      </button>
                      <button
                        type="button"
                        onClick={() => setLeftTab('edit')}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          leftTab === 'edit'
                            ? 'bg-white text-navy-900 shadow-xs dark:bg-[#1e2a42] dark:text-slate-100'
                            : 'text-slate-600 hover:text-navy-900 dark:text-slate-400 dark:hover:text-slate-200'
                        }`}
                      >
                        Edit
                      </button>
                    </div>
                  )}

                  {requestText.length > 0 && !showEvidenceView && (
                    <button
                      type="button"
                      onClick={handleClear}
                      disabled={isSubmitting}
                      className="rounded-lg px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-navy-900 disabled:cursor-not-allowed disabled:opacity-50 dark:text-slate-400 dark:hover:bg-[#293449] dark:hover:text-slate-100"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {showEvidenceView ? (
                <SourceEvidencePanel
                  sourceText={analyzedSourceText}
                  selectedRequirement={selectedRequirement}
                  selectedOccurrenceIndex={selectedOccurrenceIndex}
                  onChangeOccurrence={setSelectedOccurrenceIndex}
                  selectedVagueTerm={selectedVagueTerm}
                  onClearSelection={handleClearSelection}
                />
              ) : (
                <form onSubmit={handleSubmit} className="flex flex-1 flex-col p-5">
                  <label htmlFor="client-request-input" className="sr-only">
                    Client requirements
                  </label>

                  <textarea
                    id="client-request-input"
                    name="requestText"
                    value={requestText}
                    onChange={(e) => setRequestText(e.target.value)}
                    maxLength={MAX_LENGTH}
                    disabled={isSubmitting}
                    placeholder="Paste the client's message or project inquiry here..."
                    className="br-scroll min-h-[260px] w-full flex-1 resize-y rounded-xl border border-slate-300 bg-slate-50/40 px-4 py-3.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-4 focus:ring-blue-600/10 disabled:cursor-not-allowed disabled:opacity-65 dark:border-[#293449] dark:bg-[#111827] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-blue-500 dark:focus:bg-[#0B1120] dark:focus:ring-blue-500/20"
                  />

                  <div className="mt-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      {requestText.length.toLocaleString()} / {MAX_LENGTH.toLocaleString()} chars
                    </span>
                    <span className="text-slate-400 dark:text-slate-500">
                      Analysed server-side
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-navy-900 px-5 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-navy-800 focus:outline-none focus:ring-4 focus:ring-blue-600/25 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-blue-600 dark:hover:bg-blue-500 dark:focus:ring-blue-500/30"
                  >
                    {isSubmitting ? (
                      <>
                        <svg
                          className="h-4 w-4 animate-spin text-blue-200"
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
                        <span>Analysing Request…</span>
                      </>
                    ) : (
                      <>
                        <span>Analyse Request</span>
                        <svg
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                          aria-hidden="true"
                        >
                          <path
                            d="M5 12H19M19 12L13 6M19 12L13 18"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </>
                    )}
                  </button>
                </form>
              )}
            </section>

            {/* RIGHT PANEL: Extracted Requirements & Human Review */}
            <div className="lg:col-span-7">
              <AnalysisPanel
                analysis={analysis}
                isLoading={isSubmitting}
                error={errorState}
                onRetry={handleRetry}
                canRetry={Boolean(
                  errorState?.retryable && (requestText.trim() || lastSubmittedText),
                )}
                selectedRequirementId={selectedRequirement?.id ?? null}
                selectedVagueTermKey={selectedVagueTermKey}
                onSelectRequirement={handleSelectRequirement}
                onSelectVagueTerm={handleSelectVagueTerm}
                reviewEdits={reviewEdits}
                onUpdateReview={handleUpdateReview}
                onResetReview={handleResetReview}
              />
            </div>
          </div>
        )}
      </main>

      <footer className="border-t border-slate-200/80 bg-white/90 transition-colors duration-200 dark:border-[#293449] dark:bg-[#0B1120]/90">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:px-6 lg:px-8 dark:text-slate-400">
          <p className="font-medium text-slate-600 dark:text-slate-300">BriefReady</p>
          <p className="italic text-slate-500 dark:text-slate-400">
            &ldquo;An unstated detail is never presented as fact.&rdquo;
          </p>
        </div>
      </footer>
    </div>
  );
}
