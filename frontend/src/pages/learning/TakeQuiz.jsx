/**
 * ============================================================
 * SmartLearn Academy - Strict-Mode Assessment & Quiz Runner
 * ============================================================
 *
 * Proctored exam workspace supporting MCQs, True/False, and written responses:
 * - Locks Back/Forward/Navbar navigation (`registerStrictGuard`) during active attempts
 * - Tracks fullscreen exits, tab switches, window blur, and DevTools/clipboard events
 * - Persists live answer drafts in `sessionStorage` and auto-submits on wall-clock timeout
 */

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import API from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { useNavigation } from '../../context/NavigationContext';
import toast from 'react-hot-toast';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import QuizQuestion from '../../components/assessment/QuizQuestion';
import AssignmentWorkspace from '../../components/assessment/AssignmentWorkspace';
import {
  HiOutlineClock,
  HiOutlineShieldCheck,
  HiOutlineLockClosed,
  HiOutlineExclamation,
  HiOutlineExclamationCircle,
  HiOutlineCheckCircle,
  HiOutlineArrowsExpand,
  HiOutlineFlag,
  HiOutlineArrowLeft,
  HiOutlineArrowRight,
  HiOutlineBadgeCheck,
} from 'react-icons/hi';

const MAX_VIOLATIONS = 3;
const VIOLATION_DEBOUNCE_MS = 1500;
const FULLSCREEN_GRACE_MS = 1000;

const getDraftKey = (assessmentId) => `smartlearn_exam_attempt_${assessmentId}`;

const readDraft = (assessmentId) => {
  try {
    const raw = sessionStorage.getItem(getDraftKey(assessmentId));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && parsed.startedAt ? parsed : null;
  } catch {
    return null;
  }
};

const writeDraft = (assessmentId, draft) => {
  try {
    sessionStorage.setItem(getDraftKey(assessmentId), JSON.stringify(draft));
  } catch {
    // Ignore storage quota errors cleanly
  }
};

const clearDraft = (assessmentId) => {
  try {
    sessionStorage.removeItem(getDraftKey(assessmentId));
  } catch {
    // Ignore storage cleanup errors
  }
};

const formatDurationClock = (seconds) => {
  const safe = Math.max(0, Math.floor(seconds || 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const isQuestionAnswered = (answer) => {
  if (!answer) return false;
  if (typeof answer.selectedOption === 'number') return true;
  if (typeof answer.textAnswer === 'string' && answer.textAnswer.trim().length > 0) return true;
  return false;
};

const describeAttemptSource = (attempt) => {
  if (!attempt) return 'Leaving the exam page is restricted during an active session.';
  switch (attempt.type) {
    case 'back':
    case 'browser_back':
      return 'Going back to the previous page is locked while Strict Exam Mode is active.';
    case 'forward':
      return 'Forward navigation is locked while Strict Exam Mode is active.';
    case 'logout':
      return 'Signing out mid-exam is blocked in Strict Exam Mode.';
    default:
      return 'Navigating away from this assessment is locked while Strict Exam Mode is active.';
  }
};

const TakeQuiz = () => {
  const { courseId, assessmentId } = useParams();
  const { user, isStudent } = useAuth();
  const { navigateSafely, registerStrictGuard, clearStrictGuard } = useNavigation();

  const [assessment, setAssessment] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [phase, setPhase] = useState('briefing'); // 'briefing' | 'active' | 'result'

  const [startedAt, setStartedAt] = useState(null);
  const [durationSec, setDurationSec] = useState(1800);
  const [timeLeft, setTimeLeft] = useState(1800);

  const [answers, setAnswers] = useState({});
  const [flagged, setFlagged] = useState({});
  const [violations, setViolations] = useState(0);
  const [violationLog, setViolationLog] = useState([]);

  const [viewMode, setViewMode] = useState('all'); // 'all' | 'single'
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(
    () => typeof document !== 'undefined' && Boolean(document.fullscreenElement)
  );

  const [exitModalAttempt, setExitModalAttempt] = useState(null);
  const [violationWarning, setViolationWarning] = useState(null);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submissionResult, setSubmissionResult] = useState(null);

  const answersRef = useRef(answers);
  answersRef.current = answers;
  const submittingRef = useRef(false);
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const lastViolationAtRef = useRef(0);
  const graceUntilRef = useRef(0);
  const lastClipboardToastRef = useRef(0);
  const handleSubmitRef = useRef(null);

  const requestExamFullscreen = useCallback(async () => {
    graceUntilRef.current = Date.now() + FULLSCREEN_GRACE_MS;
    try {
      if (document.documentElement?.requestFullscreen && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Browser may block fullscreen without gesture or in sandboxed views
    }
  }, []);

  const exitExamFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen exit failures
    }
  }, []);

  // Persist active draft whenever answers, flags, or violations change
  useEffect(() => {
    if (phase !== 'active' || !startedAt || !assessmentId) return;
    writeDraft(assessmentId, {
      startedAt,
      durationSec,
      answers,
      flagged,
      violations,
      violationLog,
    });
  }, [phase, startedAt, durationSec, answers, flagged, violations, violationLog, assessmentId]);

  // Fetch assessment and restore interrupted active draft if present
  useEffect(() => {
    let cancelled = false;
    const fetchQuiz = async () => {
      try {
        setLoading(true);
        const { data } = await API.get(`/assessments/${assessmentId}`);
        if (cancelled) return;
        const loaded = data.assessment;
        const loadedQuestions = loaded.questions || [];
        const totalSecs = Math.max(60, (loaded.duration || 30) * 60);

        setAssessment(loaded);
        setQuestions(loadedQuestions);
        setDurationSec(totalSecs);

        const existingDraft = readDraft(assessmentId);
        if (existingDraft) {
          const elapsed = Math.floor((Date.now() - existingDraft.startedAt) / 1000);
          const remaining = Math.max(0, (existingDraft.durationSec || totalSecs) - elapsed);
          setStartedAt(existingDraft.startedAt);
          setDurationSec(existingDraft.durationSec || totalSecs);
          setAnswers(existingDraft.answers || {});
          setFlagged(existingDraft.flagged || {});
          setViolations(existingDraft.violations || 0);
          setViolationLog(existingDraft.violationLog || []);
          setTimeLeft(remaining);
          setPhase('active');
          toast('Resumed active Strict Mode exam session.', { id: 'resume-exam' });
        } else {
          setTimeLeft(totalSecs);
          setPhase('briefing');
        }
      } catch (err) {
        if (!cancelled) {
          toast.error(err.response?.data?.message || 'Failed to load assessment.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    fetchQuiz();
    return () => {
      cancelled = true;
    };
  }, [assessmentId]);

  const handleSubmit = useCallback(
    async ({ reason = 'manual', navigateAfter = false } = {}) => {
      if (submittingRef.current || submissionResult) return;
      submittingRef.current = true;
      setSubmitting(true);
      setShowSubmitConfirm(false);
      setExitModalAttempt(null);
      setViolationWarning(null);

      try {
        const answersPayload = Object.values(answersRef.current);
        const { data } = await API.post('/submissions', {
          assessmentId,
          answers: answersPayload,
        });
        clearDraft(assessmentId);
        clearStrictGuard();
        await exitExamFullscreen();
        setSubmissionResult(data);
        setPhase('result');

        if (reason === 'timeout') {
          toast.success('Time expired — your answers were automatically submitted!');
        } else if (reason === 'auto_violation') {
          toast.error('Maximum proctoring violations reached — exam auto-submitted.');
        } else {
          toast.success('Assessment submitted cleanly!');
        }

        if (navigateAfter) {
          navigateSafely(`/course/${courseId}`, { replace: true });
        }
      } catch (err) {
        if (err.response?.status === 409 && err.response?.data?.alreadyAttempted) {
          clearDraft(assessmentId);
          clearStrictGuard();
          await exitExamFullscreen();
          setAssessment((prev) => (prev ? { ...prev, alreadyAttempted: true } : prev));
        }
        toast.error(err.response?.data?.message || 'Submission failed.');
      } finally {
        setSubmitting(false);
        submittingRef.current = false;
      }
    },
    [assessmentId, courseId, submissionResult, clearStrictGuard, exitExamFullscreen, navigateSafely]
  );

  handleSubmitRef.current = handleSubmit;

  const handleStartExam = async () => {
    const now = Date.now();
    const initialDraft = {
      startedAt: now,
      durationSec,
      answers: {},
      flagged: {},
      violations: 0,
      violationLog: [],
    };
    writeDraft(assessmentId, initialDraft);
    setStartedAt(now);
    setTimeLeft(durationSec);
    setViolations(0);
    setViolationLog([]);
    setExitModalAttempt(null);
    setViolationWarning(null);
    setPhase('active');
    await requestExamFullscreen();
  };

  const handleExitPreview = useCallback(async () => {
    clearDraft(assessmentId);
    clearStrictGuard();
    setExitModalAttempt(null);
    await exitExamFullscreen();
    navigateSafely(`/course/${courseId}`, { replace: true });
  }, [assessmentId, courseId, clearStrictGuard, exitExamFullscreen, navigateSafely]);

  // Register navigation strict guard whenever exam is active
  useEffect(() => {
    if (phase === 'active' && !submissionResult) {
      registerStrictGuard({
        active: true,
        label: assessment?.title || 'Strict Exam',
        onAttemptExit: (attempt) => {
          setExitModalAttempt(attempt || { type: 'navigation' });
        },
      });
    } else {
      clearStrictGuard();
    }
    return () => {
      clearStrictGuard();
    };
  }, [phase, submissionResult, assessment?.title, registerStrictGuard, clearStrictGuard]);

  // Wall-clock countdown (immune to background tab interval throttling)
  useEffect(() => {
    if (phase !== 'active' || !startedAt || submissionResult) return;

    const endTimeMs = startedAt + durationSec * 1000;
    const syncRemaining = () => {
      const remaining = Math.max(0, Math.ceil((endTimeMs - Date.now()) / 1000));
      setTimeLeft(remaining);
      if (remaining === 0 && !submittingRef.current && handleSubmitRef.current) {
        handleSubmitRef.current({ reason: 'timeout' });
      }
    };

    syncRemaining();
    const timer = setInterval(syncRemaining, 500);
    return () => clearInterval(timer);
  }, [phase, startedAt, durationSec, submissionResult]);

  // Fullscreen, tab-switch, clipboard, right-click, and DevTools protections in Strict Mode
  useEffect(() => {
    if (phase !== 'active' || submissionResult) return;

    const recordViolation = (reason) => {
      const now = Date.now();
      if (now < graceUntilRef.current) return;
      if (now - lastViolationAtRef.current < VIOLATION_DEBOUNCE_MS) return;
      if (submittingRef.current || phaseRef.current !== 'active') return;
      lastViolationAtRef.current = now;

      setViolations((prev) => {
        const nextCount = prev + 1;
        setViolationLog((logPrev) => [...logPrev, { at: now, reason }]);

        if (isStudent && nextCount >= MAX_VIOLATIONS) {
          handleSubmitRef.current?.({ reason: 'auto_violation' });
        } else {
          setViolationWarning({ count: nextCount, reason });
        }
        return nextCount;
      });
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        recordViolation('Switched browser tab or minimized exam window');
      }
    };

    const handleWindowBlur = () => {
      if (document.activeElement?.tagName === 'IFRAME') return;
      recordViolation('Window lost focus during exam');
    };

    const handleFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    const warnProtectedAction = (message) => {
      const now = Date.now();
      if (now - lastClipboardToastRef.current > 2000) {
        lastClipboardToastRef.current = now;
        toast.error(message, { id: 'strict-action-block' });
      }
    };

    const isEditableField = (target) => {
      const tag = target?.tagName;
      return tag === 'TEXTAREA' || tag === 'INPUT' || target?.isContentEditable;
    };

    const handleContextMenu = (e) => {
      e.preventDefault();
      warnProtectedAction('Right-click is disabled during Strict Exam Mode.');
    };

    const handleCopyOrCut = (e) => {
      if (!isEditableField(e.target)) {
        e.preventDefault();
        warnProtectedAction('Copying exam content is disabled in Strict Mode.');
      }
    };

    const handleKeyDown = (e) => {
      const key = String(e.key || '').toLowerCase();
      const mod = e.ctrlKey || e.metaKey;

      if (e.key === 'F12' || e.key === 'PrintScreen') {
        e.preventDefault();
        warnProtectedAction('This shortcut is disabled during Strict Exam Mode.');
        return;
      }
      if (mod && e.shiftKey && ['i', 'j', 'c'].includes(key)) {
        e.preventDefault();
        warnProtectedAction('Developer tools are blocked during Strict Exam Mode.');
        return;
      }
      if (mod && ['u', 's', 'p'].includes(key)) {
        e.preventDefault();
        warnProtectedAction('Saving, printing, or inspecting page source is disabled.');
        return;
      }
      if (mod && ['c', 'x'].includes(key) && !isEditableField(e.target)) {
        e.preventDefault();
        warnProtectedAction('Copying exam questions is disabled.');
      }
    };

    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('copy', handleCopyOrCut);
    document.addEventListener('cut', handleCopyOrCut);
    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('copy', handleCopyOrCut);
      document.removeEventListener('cut', handleCopyOrCut);
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [phase, submissionResult, isStudent]);

  const handleSelectOption = (questionId, selectedOption) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: { questionId, selectedOption },
    }));
  };

  const handleTextChange = (questionId, textAnswer) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: { questionId, textAnswer },
    }));
  };

  const toggleFlag = (questionId) => {
    setFlagged((prev) => ({
      ...prev,
      [questionId]: !prev[questionId],
    }));
  };

  const jumpToQuestion = (idx) => {
    setCurrentIndex(idx);
    if (viewMode === 'all') {
      const target = document.getElementById(`quiz-question-${idx}`);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  };

  const stats = useMemo(() => {
    let answeredCount = 0;
    let flaggedCount = 0;
    const unansweredIndices = [];
    const flaggedIndices = [];

    questions.forEach((q, idx) => {
      const answered = isQuestionAnswered(answers[q._id]);
      const isFlagged = Boolean(flagged[q._id]);
      if (answered) answeredCount += 1;
      else unansweredIndices.push(idx);
      if (isFlagged) {
        flaggedCount += 1;
        flaggedIndices.push(idx);
      }
    });

    const total = questions.length;
    const progressPct = total > 0 ? Math.round((answeredCount / total) * 100) : 0;
    return {
      total,
      answeredCount,
      unansweredCount: total - answeredCount,
      flaggedCount,
      unansweredIndices,
      flaggedIndices,
      progressPct,
    };
  }, [questions, answers, flagged]);

  if (loading) return <LoadingSpinner text="Loading assessment environment..." />;

  if (assessment?.type === 'assignment') {
    return (
      <AssignmentWorkspace
        courseId={courseId}
        assessment={assessment}
        questions={questions}
      />
    );
  }

  if (assessment?.type === 'quiz' && assessment?.alreadyAttempted && !submissionResult) {
    const sub = assessment.mySubmission;
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="bg-white rounded-2xl border border-surface-border shadow-card p-8 text-center space-y-4">
          <div className="w-14 h-14 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto">
            <HiOutlineCheckCircle className="w-8 h-8" />
          </div>
          <h1 className="font-display text-2xl font-semibold text-dark-900">
            Quiz Already Completed
          </h1>
          <p className="text-sm text-dark-600">
            Each quiz can only be taken <strong>once</strong>. You have already submitted{' '}
            <strong>{assessment.title}</strong>, so it has been removed from your active course quiz list.
          </p>
          {sub && (
            <div className="p-4 rounded-xl bg-surface-canvas border border-surface-border text-xs font-mono space-y-1">
              <p className="text-base font-extrabold text-primary-700">
                Score: {sub.score ?? 0} / {sub.totalMarks || assessment.totalMarks}
              </p>
              <p className="text-dark-500">
                Submitted {sub.submittedAt ? new Date(sub.submittedAt).toLocaleString() : ''}
              </p>
            </div>
          )}
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigateSafely('/grades')}
              className="btn-primary text-xs"
            >
              View Grades &amp; Results
            </button>
            <button
              type="button"
              onClick={() => navigateSafely(`/course/${courseId}/learn`)}
              className="btn-outline text-xs"
            >
              Back to Classroom
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!assessment) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <p className="text-dark-600 mb-4">Assessment could not be found.</p>
        <button
          type="button"
          onClick={() => navigateSafely(`/course/${courseId}`)}
          className="px-5 py-2.5 rounded-xl bg-primary-700 text-white text-sm font-semibold hover:bg-primary-800 transition"
        >
          Back to Course
        </button>
      </div>
    );
  }

  // Phase 1: Pre-Exam Briefing Screen
  if (phase === 'briefing') {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
        <div className="bg-white rounded-3xl border border-surface-border shadow-card overflow-hidden">
          <div className="bg-gradient-to-r from-primary-900 to-primary-700 px-6 sm:px-8 py-6 text-white">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 text-gold-300 text-xs font-bold uppercase tracking-wider mb-3">
              <HiOutlineShieldCheck className="w-4 h-4" />
              Strict Exam Environment
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{assessment.title}</h1>
            <p className="text-primary-100 text-sm mt-1">
              Type: <span className="font-semibold capitalize">{assessment.type || 'quiz'}</span> • Passing
              Score: <span className="font-semibold">{assessment.passingMarks}</span> / {assessment.totalMarks}
            </p>
          </div>

          <div className="p-6 sm:p-8 space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-2xl bg-surface-canvas border border-surface-border">
                <span className="text-[11px] font-bold uppercase tracking-wider text-dark-500 block">
                  Duration
                </span>
                <span className="text-lg font-extrabold text-dark-900">
                  {assessment.duration || 30} mins
                </span>
              </div>
              <div className="p-3.5 rounded-2xl bg-surface-canvas border border-surface-border">
                <span className="text-[11px] font-bold uppercase tracking-wider text-dark-500 block">
                  Questions
                </span>
                <span className="text-lg font-extrabold text-dark-900">{questions.length}</span>
              </div>
              <div className="p-3.5 rounded-2xl bg-surface-canvas border border-surface-border">
                <span className="text-[11px] font-bold uppercase tracking-wider text-dark-500 block">
                  Total Marks
                </span>
                <span className="text-lg font-extrabold text-dark-900">{assessment.totalMarks}</span>
              </div>
              <div className="p-3.5 rounded-2xl bg-surface-canvas border border-surface-border">
                <span className="text-[11px] font-bold uppercase tracking-wider text-dark-500 block">
                  Violation Limit
                </span>
                <span className="text-lg font-extrabold text-amber-700">{MAX_VIOLATIONS} Max</span>
              </div>
            </div>

            {!isStudent && (
              <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 text-sm text-blue-900 flex items-start gap-3">
                <HiOutlineBadgeCheck className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">Faculty Preview Mode ({user?.role})</span>
                  <p className="text-xs text-blue-800 mt-0.5">
                    You can inspect the full Strict Mode workflow and proctoring guards, then choose
                    &ldquo;Exit Preview&rdquo; at any time without needing student enrollment.
                  </p>
                </div>
              </div>
            )}

            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5">
              <h2 className="text-sm font-bold text-amber-950 flex items-center gap-2 mb-3">
                <HiOutlineLockClosed className="w-4 h-4 text-amber-700" />
                Strict Mode Rules (Read Before Starting)
              </h2>
              <ul className="space-y-2 text-xs sm:text-sm text-amber-900">
                <li className="flex items-start gap-2">
                  <span className="font-bold text-amber-700">1.</span>
                  <span>
                    <strong>Navigation Locked:</strong> Navbar links, global Back/Forward buttons, and
                    browser Back are locked while the exam runs.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-amber-700">2.</span>
                  <span>
                    <strong>Tab &amp; Focus Monitoring:</strong> Switching tabs or minimizing the browser
                    counts as a proctoring violation ({MAX_VIOLATIONS} violations trigger automatic
                    submission).
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-amber-700">3.</span>
                  <span>
                    <strong>Fullscreen &amp; Clipboard Guard:</strong> Fullscreen activates cleanly upon
                    start; right-click, copying questions, printing, and DevTools shortcuts are disabled.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="font-bold text-amber-700">4.</span>
                  <span>
                    <strong>Continuous Clock &amp; Auto-Save:</strong> Answers auto-save to your session so an
                    accidental refresh resumes without resetting your clock.
                  </span>
                </li>
              </ul>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigateSafely(`/course/${courseId}`)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-surface-border text-sm font-semibold text-dark-700 hover:bg-surface-canvas transition"
              >
                <HiOutlineArrowLeft className="w-4 h-4" />
                Go Back
              </button>
              <button
                type="button"
                disabled={questions.length === 0}
                onClick={handleStartExam}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-primary-800 hover:bg-primary-900 text-white text-sm font-bold shadow-sm transition disabled:opacity-50"
              >
                <HiOutlineLockClosed className="w-4 h-4 text-gold-300" />
                Start Exam in Strict Mode
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const urgencyClass =
    timeLeft < 60
      ? 'bg-rose-50 border-rose-300 text-rose-700 animate-pulse'
      : timeLeft < 300
      ? 'bg-amber-50 border-amber-300 text-amber-800'
      : 'bg-surface-canvas border-surface-border text-dark-900';

  const resultScore = submissionResult?.score ?? 0;
  const resultTotal = submissionResult?.totalMarks || assessment.totalMarks || 1;
  const resultPercent = Math.round((resultScore / resultTotal) * 100);
  const resultPassed = resultScore >= (assessment.passingMarks || 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      {/* Sticky Strict Exam Top Bar */}
      <div className="bg-white rounded-2xl border border-surface-border shadow-card p-4 sm:p-5 mb-6 sticky top-[72px] z-20">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              {!submissionResult ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-bold">
                  <HiOutlineLockClosed className="w-3 h-3" />
                  Strict Mode Active
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[11px] font-bold">
                  <HiOutlineCheckCircle className="w-3.5 h-3.5" />
                  Completed
                </span>
              )}
              <span className="text-xs text-dark-500 font-medium">
                {stats.answeredCount} of {stats.total} answered ({stats.progressPct}%)
              </span>
            </div>
            <h1 className="text-lg sm:text-xl font-extrabold text-dark-900 truncate">{assessment.title}</h1>
          </div>

          {!submissionResult && (
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              {/* Fullscreen Indicator */}
              <button
                type="button"
                onClick={isFullscreen ? exitExamFullscreen : requestExamFullscreen}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition ${
                  isFullscreen
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                    : 'bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100'
                }`}
                title={isFullscreen ? 'Fullscreen active' : 'Restore fullscreen mode'}
              >
                <HiOutlineArrowsExpand className="w-4 h-4" />
                <span className="hidden sm:inline">{isFullscreen ? 'Fullscreen On' : 'Re-enter Fullscreen'}</span>
              </button>

              {/* Violation Counter */}
              <div
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold ${
                  violations > 0
                    ? 'bg-rose-50 border-rose-200 text-rose-700'
                    : 'bg-surface-canvas border-surface-border text-dark-700'
                }`}
                title="Tab-switch / focus-loss warnings"
              >
                <HiOutlineShieldCheck className="w-4 h-4" />
                <span>
                  Warnings: {violations}/{MAX_VIOLATIONS}
                </span>
              </div>

              {/* Countdown Timer */}
              <div className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border font-mono text-base font-extrabold ${urgencyClass}`}>
                <HiOutlineClock className="w-4 h-4" />
                <span>{formatDurationClock(timeLeft)}</span>
              </div>
            </div>
          )}
        </div>

        {!submissionResult && (
          <div className="mt-3 h-1.5 w-full bg-surface-canvas rounded-full overflow-hidden">
            <div
              className="h-full bg-primary-700 transition-all duration-300"
              style={{ width: `${stats.progressPct}%` }}
            />
          </div>
        )}
      </div>

      {/* Post-Submission Result Card */}
      {submissionResult && (
        <div
          className={`rounded-2xl p-6 sm:p-8 mb-8 border ${
            submissionResult.status === 'submitted'
              ? 'bg-blue-50 border-blue-200 text-blue-950'
              : resultPassed
              ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
              : 'bg-rose-50 border-rose-200 text-rose-950'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider opacity-75">
                {submissionResult.status === 'submitted'
                  ? 'Submitted for Instructor Grading'
                  : resultPassed
                  ? 'Assessment Passed'
                  : 'Below Passing Threshold'}
              </span>
              <div className="flex items-baseline gap-3 mt-1">
                <span className="text-3xl sm:text-4xl font-black">
                  {resultScore} / {resultTotal}
                </span>
                <span className="text-sm font-bold px-2.5 py-0.5 rounded-full bg-white/80">
                  {resultPercent}%
                </span>
              </div>
              <p className="text-xs sm:text-sm mt-2 opacity-85">
                Passing Score: {assessment.passingMarks} • Focus warnings recorded: {violations}/{MAX_VIOLATIONS}
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigateSafely(`/course/${courseId}`)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-dark-900 hover:bg-dark-800 text-white text-sm font-semibold shadow-sm transition"
            >
              <HiOutlineArrowLeft className="w-4 h-4" />
              Return to Course
            </button>
          </div>
        </div>
      )}

      {/* Main 2-Column Exam Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Questions Column */}
        <div className={`${submissionResult ? 'lg:col-span-12' : 'lg:col-span-8'} space-y-5`}>
          {!submissionResult && questions.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white px-4 py-3 rounded-xl border border-surface-border">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-dark-600 mr-1">Display:</span>
                <button
                  type="button"
                  onClick={() => setViewMode('all')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                    viewMode === 'all'
                      ? 'bg-primary-800 text-white'
                      : 'bg-surface-canvas text-dark-700 hover:bg-gray-100'
                  }`}
                >
                  All Questions
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('single')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                    viewMode === 'single'
                      ? 'bg-primary-800 text-white'
                      : 'bg-surface-canvas text-dark-700 hover:bg-gray-100'
                  }`}
                >
                  Single Focus (1-by-1)
                </button>
              </div>
              <span className="text-xs text-dark-500">
                {stats.flaggedCount} flagged for review
              </span>
            </div>
          )}

          {questions.map((q, idx) => {
            if (!submissionResult && viewMode === 'single' && idx !== currentIndex) return null;
            const isFlagged = Boolean(flagged[q._id]);
            return (
              <div
                key={q._id || idx}
                id={`quiz-question-${idx}`}
                className={`relative rounded-2xl transition ${!submissionResult ? 'select-none' : ''}`}
              >
                {!submissionResult && (
                  <div className="flex items-center justify-end mb-1.5">
                    <button
                      type="button"
                      onClick={() => toggleFlag(q._id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                        isFlagged
                          ? 'bg-amber-100 border-amber-300 text-amber-900'
                          : 'bg-white border-surface-border text-dark-600 hover:bg-surface-canvas'
                      }`}
                    >
                      <HiOutlineFlag className="w-3.5 h-3.5" />
                      {isFlagged ? 'Flagged for Review' : 'Flag Question'}
                    </button>
                  </div>
                )}
                <QuizQuestion
                  question={q}
                  index={idx}
                  selectedAnswer={answers[q._id]}
                  onSelectOption={handleSelectOption}
                  onTextChange={handleTextChange}
                  showResult={Boolean(submissionResult)}
                />
              </div>
            );
          })}

          {/* Single-Question Navigation Bar */}
          {!submissionResult && viewMode === 'single' && questions.length > 0 && (
            <div className="flex items-center justify-between gap-3 pt-2">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white border border-surface-border text-sm font-semibold text-dark-800 hover:bg-surface-canvas disabled:opacity-40 transition"
              >
                <HiOutlineArrowLeft className="w-4 h-4" />
                Previous Question
              </button>
              <span className="text-xs font-bold text-dark-500">
                Question {currentIndex + 1} of {questions.length}
              </span>
              {currentIndex < questions.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary-800 hover:bg-primary-900 text-white text-sm font-semibold transition"
                >
                  Next Question
                  <HiOutlineArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setShowSubmitConfirm(true)}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition"
                >
                  Review &amp; Submit
                </button>
              )}
            </div>
          )}

          {/* Bottom Submit CTA */}
          {!submissionResult && viewMode === 'all' && (
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setShowSubmitConfirm(true)}
                className="px-7 py-3 rounded-xl bg-primary-800 hover:bg-primary-900 text-white text-sm font-bold shadow-sm transition disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Review & Submit Assessment'}
              </button>
            </div>
          )}
        </div>

        {/* Right: Question Navigator Palette & Proctoring Status */}
        {!submissionResult && (
          <aside className="lg:col-span-4 lg:sticky lg:top-[176px] space-y-4">
            <div className="bg-white rounded-2xl border border-surface-border shadow-card p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-extrabold text-dark-900">Question Navigator</h2>
                <span className="text-[11px] font-semibold text-dark-500">
                  {stats.answeredCount}/{stats.total} Done
                </span>
              </div>

              <div className="grid grid-cols-5 gap-2 mb-4">
                {questions.map((q, idx) => {
                  const answered = isQuestionAnswered(answers[q._id]);
                  const isFlagged = Boolean(flagged[q._id]);
                  const isCurrent = viewMode === 'single' && idx === currentIndex;
                  return (
                    <button
                      key={q._id || idx}
                      type="button"
                      onClick={() => jumpToQuestion(idx)}
                      className={`relative h-10 rounded-xl text-xs font-extrabold border transition flex items-center justify-center ${
                        isCurrent
                          ? 'ring-2 ring-primary-700 ring-offset-1'
                          : ''
                      } ${
                        answered
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-900 hover:bg-emerald-100'
                          : 'bg-surface-canvas border-surface-border text-dark-700 hover:bg-gray-100'
                      }`}
                      title={`Question ${idx + 1}${answered ? ' (Answered)' : ' (Unanswered)'}${
                        isFlagged ? ' • Flagged' : ''
                      }`}
                    >
                      {idx + 1}
                      {isFlagged && (
                        <span
                          className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-amber-500 border-2 border-white"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-3 gap-2 text-[11px] text-dark-600 pt-3 border-t border-surface-border">
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-emerald-200 border border-emerald-400 inline-block" />
                  <span>Answered</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded bg-surface-canvas border border-surface-border inline-block" />
                  <span>Unanswered</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
                  <span>Flagged</span>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-surface-border shadow-card p-5 space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-dark-500">
                Strict Exam Guard
              </h3>
              <p className="text-xs text-dark-600 leading-relaxed">
                Navigation controls are locked and answers auto-save continuously until submission.
              </p>

              <button
                type="button"
                disabled={submitting}
                onClick={() => setShowSubmitConfirm(true)}
                className="w-full py-2.5 px-4 rounded-xl bg-primary-800 hover:bg-primary-900 text-white text-sm font-bold transition disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Submit Exam Now'}
              </button>

              {!isStudent && (
                <button
                  type="button"
                  onClick={handleExitPreview}
                  className="w-full py-2 px-4 rounded-xl border border-surface-border text-xs font-semibold text-dark-700 hover:bg-surface-canvas transition"
                >
                  Exit Faculty Preview
                </button>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Modal 1: Navigation Locked / Attempted Exit in Strict Mode */}
      {exitModalAttempt && (
        <div className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-surface-border shadow-modal max-w-md w-full max-h-[calc(100dvh-2rem)] overflow-y-auto p-6 animate-modal-pop">
            <div className="w-11 h-11 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mb-4">
              <HiOutlineLockClosed className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-extrabold text-dark-900 mb-1">
              Navigation Locked in Strict Mode
            </h2>
            <p className="text-sm text-dark-600 leading-relaxed mb-4">
              {describeAttemptSource(exitModalAttempt)}
            </p>
            <div className="p-3 rounded-xl bg-surface-canvas border border-surface-border text-xs text-dark-700 mb-5">
              Progress saved: <strong>{stats.answeredCount}</strong> of{' '}
              <strong>{stats.total}</strong> questions answered • Remaining time:{' '}
              <strong className="font-mono">{formatDurationClock(timeLeft)}</strong>
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={async () => {
                  setExitModalAttempt(null);
                  await requestExamFullscreen();
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-primary-800 hover:bg-primary-900 text-white text-sm font-bold transition"
              >
                Return to Exam
              </button>
              {isStudent ? (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => handleSubmit({ reason: 'manual', navigateAfter: true })}
                  className="w-full py-2.5 px-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 text-sm font-bold transition"
                >
                  {submitting ? 'Submitting...' : 'Submit & Exit Exam'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleExitPreview}
                  className="w-full py-2.5 px-4 rounded-xl bg-gray-100 hover:bg-gray-200 text-dark-800 text-sm font-semibold transition"
                >
                  Exit Faculty Preview
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Tab-Switch / Focus Loss Proctoring Warning */}
      {violationWarning && !exitModalAttempt && (
        <div className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-rose-200 shadow-modal max-w-md w-full max-h-[calc(100dvh-2rem)] overflow-y-auto p-6 animate-modal-pop">
            <div className="w-11 h-11 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center mb-4">
              <HiOutlineExclamation className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-extrabold text-dark-900 mb-1">
              Proctoring Warning ({violationWarning.count} of {MAX_VIOLATIONS})
            </h2>
            <p className="text-sm text-dark-600 leading-relaxed mb-4">
              Detected: <strong>{violationWarning.reason}</strong>.{' '}
              {isStudent
                ? `Reaching ${MAX_VIOLATIONS} violations will automatically submit your exam.`
                : 'Keep the exam tab active and in focus.'}
            </p>
            <button
              type="button"
              onClick={async () => {
                setViolationWarning(null);
                await requestExamFullscreen();
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-primary-800 hover:bg-primary-900 text-white text-sm font-bold transition"
            >
              Acknowledge &amp; Resume Exam
            </button>
          </div>
        </div>
      )}

      {/* Modal 3: Submit Confirmation */}
      {showSubmitConfirm && (
        <div className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-surface-border shadow-modal max-w-md w-full max-h-[calc(100dvh-2rem)] overflow-y-auto p-6 animate-modal-pop">
            <div className="w-11 h-11 rounded-full bg-primary-50 text-primary-700 flex items-center justify-center mb-4">
              <HiOutlineExclamationCircle className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-extrabold text-dark-900 mb-1">Confirm Final Submission</h2>
            <p className="text-sm text-dark-600 mb-4">
              Once submitted, you cannot modify your answers for this attempt.
            </p>

            <div className="grid grid-cols-3 gap-2 text-center mb-4">
              <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                <div className="text-lg font-extrabold text-emerald-800">{stats.answeredCount}</div>
                <div className="text-[11px] font-semibold text-emerald-700">Answered</div>
              </div>
              <div className="p-2.5 rounded-xl bg-surface-canvas border border-surface-border">
                <div className="text-lg font-extrabold text-dark-800">{stats.unansweredCount}</div>
                <div className="text-[11px] font-semibold text-dark-600">Unanswered</div>
              </div>
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200">
                <div className="text-lg font-extrabold text-amber-800">{stats.flaggedCount}</div>
                <div className="text-[11px] font-semibold text-amber-700">Flagged</div>
              </div>
            </div>

            {(stats.unansweredIndices.length > 0 || stats.flaggedIndices.length > 0) && (
              <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 mb-4 text-xs text-amber-900">
                <span className="font-bold block mb-1.5">Jump back before submitting:</span>
                <div className="flex flex-wrap gap-1.5">
                  {Array.from(new Set([...stats.unansweredIndices, ...stats.flaggedIndices])).map((idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setShowSubmitConfirm(false);
                        jumpToQuestion(idx);
                      }}
                      className="px-2 py-0.5 rounded bg-white border border-amber-300 font-bold text-amber-900 hover:bg-amber-100 transition"
                    >
                      Q{idx + 1}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setShowSubmitConfirm(false)}
                className="px-4 py-2.5 rounded-xl border border-surface-border text-sm font-semibold text-dark-700 hover:bg-surface-canvas transition"
              >
                Keep Reviewing
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSubmit({ reason: 'manual' })}
                className="px-5 py-2.5 rounded-xl bg-primary-800 hover:bg-primary-900 text-white text-sm font-bold transition disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Confirm & Submit'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TakeQuiz;
