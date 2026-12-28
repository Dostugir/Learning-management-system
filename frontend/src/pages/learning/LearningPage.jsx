/**
 * ============================================================
 * SmartLearn Academy - Distraction-Free Courseware Classroom
 * ============================================================
 *
 * Features:
 * - Paper Reading Mode (#F7F6F2) / Dark Cinema Focus Mode (#0D1518) toggle
 * - Unit-by-unit outline sidebar with completion checkmarks & assessments
 * - Embedded ReactMarkdown content & fixed YouTube/MP4 video embedding
 * - Tabbed Workspace Dock:
 *   1. Overview & AI 1-Click Lesson Summary
 *   2. Inline Lesson AI Tutor Drawer (RAG grounded)
 *   3. Persistent Personal Study Notes (saved to MySQL)
 *   4. Unit Q&A Discussions link
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import API from '../../api/axios';
import AIWriterButton from '../../components/common/AIWriterButton';
import { useAuth } from '../../context/AuthContext';
import { useNavigation } from '../../context/NavigationContext';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import VideoTranscriptPlayer from '../../components/player/VideoTranscriptPlayer';
import LessonDocumentViewer from '../../components/course/LessonDocumentViewer';
import LessonEditorModal from '../../components/course/LessonEditorModal';
import LockedLectureCard from '../../components/course/LockedLectureCard';
import toast from 'react-hot-toast';
import {
  HiOutlineCheckCircle,
  HiOutlineSparkles,
  HiOutlineArrowLeft,
  HiOutlineArrowRight,
  HiOutlineSun,
  HiOutlineMoon,
  HiOutlineDocumentText,
  HiOutlineChatAlt2,
  HiOutlinePencilAlt,
  HiOutlinePaperAirplane,
  HiOutlineBadgeCheck,
  HiOutlineClipboardCheck,
  HiOutlineEyeOff,
  HiOutlineClock,
} from 'react-icons/hi';

const formatStudyPill = (seconds = 0) => {
  const safe = Math.max(0, Math.floor(Number(seconds) || 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  if (hrs > 0) return `${hrs}h ${mins}m`;
  return `${mins}m`;
};

const LearningPage = () => {
  const { courseId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, isAdmin, isStudent, refreshUser } = useAuth();
  const { saveRouteState, getRouteState, updateCurrentLabel } = useNavigation();

  const snapshotKey = `learning_${courseId}`;
  const cachedClassroom = useMemo(() => getRouteState(snapshotKey), [snapshotKey, getRouteState]);
  const initialLessons = useMemo(
    () => (cachedClassroom?.course?.modules || []).flatMap((m) => m.lessons || []),
    [cachedClassroom]
  );

  const [course, setCourse] = useState(() => cachedClassroom?.course || null);
  const [assessments, setAssessments] = useState(() => cachedClassroom?.assessments || []);
  const [currentLesson, setCurrentLesson] = useState(() => {
    const target = searchParams.get('lesson') || cachedClassroom?.currentLessonId || null;
    if (target && initialLessons.length > 0) {
      return initialLessons.find((l) => l._id === target) || initialLessons[0] || null;
    }
    return initialLessons[0] || null;
  });
  const [completedLessonIds, setCompletedLessonIds] = useState(
    () => new Set(cachedClassroom?.completedLessonIds || [])
  );
  const [progress, setProgress] = useState(() => cachedClassroom?.progress || 0);
  const [trackType, setTrackType] = useState(() => cachedClassroom?.trackType || 'verified');
  const [earnedCertNumber, setEarnedCertNumber] = useState(
    () => cachedClassroom?.earnedCertNumber || null
  );
  const [loading, setLoading] = useState(() => !cachedClassroom?.course);
  const [lessonEditOpen, setLessonEditOpen] = useState(false);

  // Focus Theme: 'paper' (light editorial) or 'dark' (cinema focus)
  const [focusTheme, setFocusTheme] = useState(() => cachedClassroom?.focusTheme || 'paper');
  const [theaterMode, setTheaterMode] = useState(() => Boolean(cachedClassroom?.theaterMode));
  const [transcriptSlot, setTranscriptSlot] = useState(null);
  const [transcriptState, setTranscriptState] = useState({
    hasTranscript: false,
    placement: 'side',
    inSidebar: false,
  });
  const [transcriptCommand, setTranscriptCommand] = useState(null);
  const [activeDockTab, setActiveDockTab] = useState(
    () => cachedClassroom?.activeDockTab || 'summary'
  );

  // AI Lesson Summary (cached per lesson ID)
  const [aiSummaryMap, setAiSummaryMap] = useState(() => cachedClassroom?.aiSummaryMap || {});
  const [aiSummaryMetaMap, setAiSummaryMetaMap] = useState({});
  const [summarizing, setSummarizing] = useState(false);
  const aiSummary = currentLesson?._id ? aiSummaryMap[currentLesson._id] || '' : '';
  const aiSummaryMeta = currentLesson?._id ? aiSummaryMetaMap[currentLesson._id] || null : null;

  // Inline Lesson AI Tutor
  const [tutorInput, setTutorInput] = useState('');
  const [tutorMessages, setTutorMessages] = useState(
    () =>
      cachedClassroom?.tutorMessages || [
        {
          sender: 'ai',
          text: 'Ask any question about this lecture unit—I will ground my answer in your course material.',
        },
      ]
  );
  const [tutorLoading, setTutorLoading] = useState(false);

  // Persistent Personal Study Notes
  const [noteContent, setNoteContent] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  // Daily active study tracking for student rewards
  const [todayStudySeconds, setTodayStudySeconds] = useState(0);

  const fetchClassroomData = useCallback(
    async (preferredLessonId = null, { silent = false } = {}) => {
      try {
        if (!silent) setLoading(true);
        const [courseRes, enrRes] = await Promise.all([
          API.get(`/courses/${courseId}`),
          isStudent
            ? API.get('/enrollments/my-enrollments').catch(() => ({ data: { enrollments: [] } }))
            : Promise.resolve({ data: { enrollments: [] } }),
        ]);

        const courseData = courseRes.data.course;
        setCourse(courseData);

        try {
          const assessRes = await API.get(`/assessments/course/${courseData._id}`);
          setAssessments(assessRes.data.assessments || []);
        } catch {}

        const myEnr = (enrRes.data.enrollments || []).find(
          (e) => (e.course?._id || e.course) === courseData._id
        );

        if (myEnr) {
          setProgress(myEnr.progress || 0);
          setTrackType(myEnr.trackType || 'verified');
          setEarnedCertNumber(myEnr.certificateNumber || null);
          setCompletedLessonIds(new Set((myEnr.completedLessons || []).map(String)));
        }

        const allLessons = (courseData.modules || []).flatMap((m) => m.lessons || []);
        const urlLesson = new URLSearchParams(window.location.search).get('lesson');
        const targetId =
          preferredLessonId ||
          urlLesson ||
          cachedClassroom?.currentLessonId ||
          myEnr?.lastAccessedLesson ||
          null;
        const selected = targetId ? allLessons.find((l) => l._id === targetId) : null;
        const resolved = selected || allLessons[0] || null;
        if (resolved) {
          setCurrentLesson(resolved);
          if (!urlLesson) {
            setSearchParams({ lesson: resolved._id }, { replace: true });
          }
        }
      } catch (err) {
        console.error('Failed to load classroom:', err);
        toast.error('Failed to load course lessons.');
      } finally {
        setLoading(false);
      }
    },
    [courseId, isStudent, cachedClassroom]
  );

  useEffect(() => {
    fetchClassroomData(null, { silent: Boolean(cachedClassroom?.course) });
  }, [fetchClassroomData, cachedClassroom]);

  // Initialize today's study time on mount for students
  useEffect(() => {
    if (!isStudent) return;
    let cancelled = false;
    API.get('/rewards/me')
      .then(({ data }) => {
        if (!cancelled) {
          setTodayStudySeconds(Math.max(0, Number(data?.studyLog?.secondsStudied || 0)));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isStudent]);

  // Active 60s study heartbeat for students on unlocked lessons
  useEffect(() => {
    if (!isStudent || !courseId || !currentLesson?._id || currentLesson.locked) return;
    const lessonId = currentLesson._id;

    const timer = setInterval(async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const { data } = await API.post('/rewards/study-heartbeat', {
          courseId,
          lessonId,
          seconds: 60,
        });
        if (typeof data?.secondsStudied === 'number') {
          setTodayStudySeconds(data.secondsStudied);
        } else {
          setTodayStudySeconds((prev) => prev + 60);
        }
        if (Array.isArray(data?.newlyAwardedMilestones) && data.newlyAwardedMilestones.length > 0) {
          const pts = Number(data?.pointsAwarded || 0);
          toast.success(
            pts > 0
              ? `Daily study milestone reached! You earned +${pts.toLocaleString()} reward points!`
              : 'Daily study milestone reached! Reward points added to your hub.',
            { duration: 5000 }
          );
          refreshUser?.();
          window.dispatchEvent(new CustomEvent('smartlearn:rewards-updated'));
        }
      } catch {
        // Heartbeat failures should never interrupt studying
      }
    }, 60000);

    return () => clearInterval(timer);
  }, [isStudent, courseId, currentLesson?._id, currentLesson?.locked, refreshUser]);

  // Load personal note whenever current lesson changes
  useEffect(() => {
    if (!currentLesson?._id) return;
    const loadNote = async () => {
      try {
        const { data } = await API.get(`/enrollments/notes/${currentLesson._id}`);
        setNoteContent(data.note || '');
      } catch {
        setNoteContent('');
      }
    };
    loadNote();
  }, [currentLesson?._id]);

  const flatLessons = useMemo(() => {
    return (course?.modules || []).flatMap((m) => m.lessons || []);
  }, [course]);

  // Keep active lesson synced cleanly when navigating Back/Forward across ?lesson= URL params
  const urlLessonParam = searchParams.get('lesson');
  useEffect(() => {
    if (!urlLessonParam || flatLessons.length === 0) return;
    const matched = flatLessons.find((l) => l._id === urlLessonParam);
    if (matched && matched._id !== currentLesson?._id) {
      setCurrentLesson(matched);
    }
  }, [urlLessonParam, flatLessons, currentLesson?._id]);

  // Select lesson via URL history entry so Back/Forward moves step-by-step between units
  const selectLesson = useCallback(
    (les) => {
      if (!les || les._id === currentLesson?._id) return;
      setCurrentLesson(les);
      setSearchParams({ lesson: les._id });
    },
    [currentLesson?._id, setSearchParams]
  );

  // Persist classroom state continuously so Back/Forward never resets theme, tab, summaries, or course
  useEffect(() => {
    if (!course) return;
    saveRouteState(
      snapshotKey,
      {
        course,
        assessments,
        currentLessonId: currentLesson?._id || null,
        completedLessonIds: Array.from(completedLessonIds),
        progress,
        trackType,
        earnedCertNumber,
        focusTheme,
        theaterMode,
        activeDockTab,
        aiSummaryMap,
        tutorMessages: tutorMessages.slice(-20),
      },
      { persistSession: true }
    );
  }, [
    snapshotKey,
    saveRouteState,
    course,
    assessments,
    currentLesson?._id,
    completedLessonIds,
    progress,
    trackType,
    earnedCertNumber,
    focusTheme,
    theaterMode,
    activeDockTab,
    aiSummaryMap,
    tutorMessages,
  ]);

  // Update Navbar history tooltip with the active unit title
  useEffect(() => {
    if (currentLesson?.title) {
      updateCurrentLabel(`Classroom • ${currentLesson.title}`);
    }
  }, [currentLesson?.title, updateCurrentLabel]);

  const currentIdx = flatLessons.findIndex((l) => l._id === currentLesson?._id);
  const prevLesson = currentIdx > 0 ? flatLessons[currentIdx - 1] : null;
  const nextLesson =
    currentIdx >= 0 && currentIdx < flatLessons.length - 1 ? flatLessons[currentIdx + 1] : null;

  const handleMarkComplete = async () => {
    if (!currentLesson) return;
    try {
      const { data } = await API.put('/enrollments/progress', {
        courseId,
        lessonId: currentLesson._id,
      });
      setProgress(data.progress);
      setCompletedLessonIds(new Set((data.completedLessons || []).map(String)));
      if (data.certificate?.certificateNumber) {
        setEarnedCertNumber(data.certificate.certificateNumber);
        toast.success('Course completed! Your verifiable certificate has been issued.');
      } else {
        toast.success('Unit marked complete!');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update progress.');
    }
  };

  const handleGenerateSummary = async () => {
    if (!currentLesson || currentLesson.locked) return;
    try {
      setSummarizing(true);
      setActiveDockTab('summary');
      const { data } = await API.post('/ai/summarize', {
        lessonId: currentLesson._id,
      });
      setAiSummaryMap((prev) => ({ ...prev, [currentLesson._id]: data.summary }));
      if (data.meta) {
        setAiSummaryMetaMap((prev) => ({ ...prev, [currentLesson._id]: data.meta }));
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to synthesize AI summary.');
    } finally {
      setSummarizing(false);
    }
  };

  const handleSendTutorMessage = async (e) => {
    e.preventDefault();
    if (!tutorInput.trim() || tutorLoading) return;
    const prompt = tutorInput.trim();
    const history = tutorMessages
      .filter((m) => m.sender && m.text)
      .slice(-8)
      .map((m) => ({
        role: m.sender === 'user' ? 'user' : 'assistant',
        content: m.text,
      }));
    setTutorMessages((prev) => [...prev, { sender: 'user', text: prompt }]);
    setTutorInput('');
    setTutorLoading(true);
    try {
      const { data } = await API.post('/ai/chat', {
        courseId,
        lessonId: currentLesson?._id,
        message: prompt,
        history,
      });
      setTutorMessages((prev) => [...prev, { sender: 'ai', text: data.reply, meta: data.meta }]);
    } catch (err) {
      toast.error(err.response?.data?.message || 'AI Tutor unavailable right now.');
    } finally {
      setTutorLoading(false);
    }
  };

  const handleSaveNote = async () => {
    if (!currentLesson) return;
    try {
      setSavingNote(true);
      await API.put(`/enrollments/notes/${currentLesson._id}`, {
        courseId,
        content: noteContent,
      });
      toast.success('Personal study note saved.');
    } catch {
      toast.error('Failed to save note.');
    } finally {
      setSavingNote(false);
    }
  };

  const handleTranscriptStateChange = useCallback((next) => {
    setTranscriptState((prev) =>
      prev.hasTranscript === next.hasTranscript &&
      prev.placement === next.placement &&
      prev.inSidebar === next.inSidebar
        ? prev
        : next
    );
  }, []);

  const issueTranscriptPlacement = useCallback((placement) => {
    setTranscriptCommand({ placement, seq: Date.now() });
  }, []);

  if (loading) return <LoadingSpinner text="Entering courseware workspace..." />;

  if (!course) {
    return (
      <div className="text-center py-20">
        <h2 className="font-display text-2xl font-semibold text-dark-900">
          Course content not found.
        </h2>
        <Link to="/courses" className="text-primary-600 font-bold text-sm mt-2 inline-block">
          Back to Catalog
        </Link>
      </div>
    );
  }

  const isDark = focusTheme === 'dark';
  const isCourseOwner = Boolean(
    user &&
      course &&
      String(course.instructor?._id || course.instructor) === String(user.id || user._id)
  );
  const canManageCourse = Boolean(isAdmin || isCourseOwner);
  const currentModuleId =
    (course?.modules || []).find((m) =>
      (m.lessons || []).some((l) => l._id === currentLesson?._id)
    )?._id || null;
  const hasVideoUnit = Boolean(
    currentLesson &&
      !currentLesson.locked &&
      (currentLesson.contentType === 'video' ||
        currentLesson.protectedVideo ||
        /^(\/media\/|https?:\/\/(www\.)?(youtube\.com|youtu\.be))/i.test(
          String(currentLesson.contentUrl || currentLesson.videoUrl || '')
        ))
  );
  const effectiveTheater = theaterMode && hasVideoUnit;
  const transcriptInSidebar = Boolean(!currentLesson?.locked && transcriptState.inSidebar && !effectiveTheater);

  return (
    <div
      className={`min-h-screen flex flex-col transition-colors ${
        isDark ? 'bg-[#0D1518] text-slate-100' : 'bg-surface-canvas text-dark-900'
      }`}
    >
      {/* Classroom Top Bar */}
      <div
        className={`border-b px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 ${
          isDark ? 'bg-[#081012] border-slate-800' : 'bg-primary-900 text-white border-primary-800'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to={canManageCourse ? `/edit-course/${course._id}` : `/courses/${course._id}`}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition flex-shrink-0"
            title={canManageCourse ? 'Back to Course Editor' : 'Course Syllabus'}
          >
            <HiOutlineArrowLeft className="w-4 h-4" />
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-bold text-white truncate">{course.title}</h1>
              <span className="hidden sm:inline-block text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-white/15 text-gold-200">
                {canManageCourse
                  ? isAdmin
                    ? 'Admin Studio Preview'
                    : 'Lecturer Studio Preview'
                  : trackType === 'audit'
                  ? 'Audit Track'
                  : 'Verified Track'}
              </span>
            </div>
            <p className="text-xs text-slate-300 truncate">
              {currentLesson?.title || 'Select a unit from outline'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canManageCourse ? (
            <Link
              to={`/edit-course/${course._id}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-500 hover:bg-blue-600 text-white font-bold text-xs transition"
            >
              <HiOutlinePencilAlt className="w-4 h-4" />
              <span>Edit Course &amp; Modules</span>
            </Link>
          ) : (
            <div className="flex items-center gap-2.5">
              <div className="w-28 sm:w-36 bg-white/15 rounded-full h-2 overflow-hidden hidden sm:block">
                <div
                  className="bg-secondary-400 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <span className="text-xs font-mono font-bold text-secondary-300">
                {progress}% Done
              </span>
              {isStudent && (
                <Link
                  to="/rewards"
                  title="Today's tracked study time — view milestones & rewards"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-gold-500/20 border border-gold-400/40 text-gold-200 hover:bg-gold-500/30 font-mono text-[11px] font-bold transition"
                >
                  <HiOutlineClock className="w-3.5 h-3.5" />
                  <span>Today: {formatStudyPill(todayStudySeconds)}</span>
                </Link>
              )}
            </div>
          )}

          {!canManageCourse && earnedCertNumber && (
            <Link
              to={`/certificate/${earnedCertNumber}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gold-500 text-dark-900 font-bold text-xs hover:bg-gold-400 transition"
            >
              <HiOutlineBadgeCheck className="w-4 h-4" />
              <span className="hidden md:inline">View Certificate</span>
            </Link>
          )}

          {/* Paper / Cinema Theme Toggle */}
          <button
            type="button"
            onClick={() => setFocusTheme(isDark ? 'paper' : 'dark')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition"
            title="Toggle Paper / Focus Reading Mode"
          >
            {isDark ? <HiOutlineSun className="w-4 h-4 text-gold-300" /> : <HiOutlineMoon className="w-4 h-4" />}
            <span className="hidden sm:inline">{isDark ? 'Paper Mode' : 'Cinema Mode'}</span>
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className={`flex-1 flex flex-col ${effectiveTheater ? '' : 'lg:flex-row'}`}>
        {/* Left/Center Content Column */}
        <div
          data-scroll-restore={`learning-main-${courseId}`}
          className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto"
        >
          {currentLesson ? (
            <div className={`mx-auto space-y-6 transition-all duration-200 ${effectiveTheater ? 'max-w-[1600px]' : 'max-w-5xl'}`}>
              {/* Lesson Card */}
              <div
                className={`rounded-2xl border p-6 sm:p-8 shadow-card ${
                  isDark
                    ? 'bg-[#142025] border-slate-800 text-slate-100'
                    : 'bg-white border-surface-border text-dark-900'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-5 border-b border-current/10 gap-4 mb-6">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded bg-primary-50 text-primary-700">
                      {currentLesson.contentType} Unit • {currentLesson.duration || 15} mins
                    </span>
                    <h2 className="font-display text-2xl sm:text-3xl font-semibold mt-2">
                      {currentLesson.title}
                    </h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 flex-shrink-0">
                    {transcriptState.hasTranscript && !currentLesson.locked && (
                      <button
                        type="button"
                        onClick={() =>
                          issueTranscriptPlacement(
                            transcriptState.placement === 'off' ? 'side' : 'off'
                          )
                        }
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border font-bold text-xs shadow-sm transition ${
                          transcriptState.placement !== 'off'
                            ? isDark
                              ? 'bg-slate-800 border-slate-700 text-slate-100 hover:bg-slate-700'
                              : 'bg-surface-canvas border-surface-border text-dark-800 hover:bg-surface-sand'
                            : 'bg-primary-600 border-primary-600 text-white hover:bg-primary-700'
                        }`}
                      >
                        {transcriptState.placement !== 'off' ? (
                          <>
                            <HiOutlineEyeOff className="w-4 h-4" />
                            <span>Hide Transcript</span>
                          </>
                        ) : (
                          <>
                            <HiOutlineDocumentText className="w-4 h-4" />
                            <span>Show Transcript</span>
                          </>
                        )}
                      </button>
                    )}

                    {canManageCourse && (
                      <button
                        type="button"
                        onClick={() => setLessonEditOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-sm transition"
                      >
                        <HiOutlinePencilAlt className="w-4 h-4" />
                        <span>Edit Video / Lesson</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={currentLesson.locked || summarizing}
                      onClick={handleGenerateSummary}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-ai-600 hover:bg-ai-700 disabled:opacity-50 text-white font-bold text-xs shadow-sm transition"
                    >
                      <HiOutlineSparkles className="w-4 h-4" />
                      <span>{summarizing ? 'Summarizing...' : 'AI Summarize Unit'}</span>
                    </button>
                  </div>
                </div>

                {/* Video, Transcript & Inline Document/PDF/HTML Viewer */}
                {currentLesson.locked ? (
                  currentLesson.lockReason === 'assignment_gate' && currentLesson.lockedByAssignment ? (
                    <div
                      className={`rounded-2xl border p-8 text-center space-y-4 ${
                        isDark
                          ? 'bg-[#142025] border-amber-500/40 text-slate-100'
                          : 'bg-amber-50 border-amber-200 text-dark-900'
                      }`}
                    >
                      <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto text-xl">
                        🔒
                      </div>
                      <h3 className="font-display text-2xl font-semibold">
                        Module Locked Until Assignment Is Submitted
                      </h3>
                      <p className="text-sm opacity-80 max-w-md mx-auto">
                        To unlock this module and its lectures, submit the required assignment:{' '}
                        <strong>{currentLesson.lockedByAssignment.title}</strong>
                      </p>
                      <Link
                        to={`/course/${course._id}/assignment/${currentLesson.lockedByAssignment._id}`}
                        className="btn-primary text-xs py-2.5 px-5 inline-flex"
                      >
                        Open Assignment to Unlock →
                      </Link>
                    </div>
                  ) : (
                    <LockedLectureCard
                      lesson={currentLesson}
                      isDark={isDark}
                      onReleased={() => fetchClassroomData(currentLesson._id)}
                    />
                  )
                ) : (
                  <>
                    <VideoTranscriptPlayer
                      lesson={currentLesson}
                      instructorName={
                        course?.instructor
                          ? `${course.instructor.firstName || ''} ${course.instructor.lastName || ''}`.trim()
                          : ''
                      }
                      isDark={isDark}
                      onTheaterChange={setTheaterMode}
                      transcriptSidebarTarget={transcriptSlot}
                      transcriptCommand={transcriptCommand}
                      onTranscriptStateChange={handleTranscriptStateChange}
                    />
                    <LessonDocumentViewer lesson={currentLesson} isDark={isDark} />
                  </>
                )}

                {/* Lesson Info Card */}
                {currentLesson.lessonInfo && (
                  <div
                    className={`mb-5 p-4 rounded-xl border text-xs sm:text-sm leading-relaxed ${
                      isDark
                        ? 'bg-[#0e171b] border-slate-800 text-slate-200'
                        : 'bg-primary-50/60 border-primary-200 text-dark-800'
                    }`}
                  >
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-primary-600 mb-1">
                      Lesson Information &amp; Overview
                    </span>
                    <p className="whitespace-pre-wrap">{currentLesson.lessonInfo}</p>
                  </div>
                )}

                {/* Markdown Lecture Body */}
                <div
                  className={`prose max-w-none text-sm sm:text-base leading-relaxed ${
                    isDark ? 'prose-invert text-slate-200' : 'text-dark-700'
                  }`}
                >
                  <ReactMarkdown>
                    {currentLesson.content || 'No text notes provided for this unit.'}
                  </ReactMarkdown>
                </div>

                {/* Prev / Complete / Next Footer */}
                <div className="mt-8 pt-6 border-t border-current/10 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!prevLesson}
                      onClick={() => prevLesson && selectLesson(prevLesson)}
                      className={`px-3.5 py-2 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40 transition ${
                        isDark
                          ? 'border-slate-700 hover:bg-slate-800 text-slate-200'
                          : 'border-surface-border hover:bg-surface-sand text-dark-800'
                      }`}
                    >
                      <HiOutlineArrowLeft className="w-4 h-4" />
                      <span>Previous</span>
                    </button>

                    <button
                      type="button"
                      disabled={!nextLesson}
                      onClick={() => nextLesson && selectLesson(nextLesson)}
                      className={`px-3.5 py-2 rounded-lg border text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-40 transition ${
                        isDark
                          ? 'border-slate-700 hover:bg-slate-800 text-slate-200'
                          : 'border-surface-border hover:bg-surface-sand text-dark-800'
                      }`}
                    >
                      <span>Next</span>
                      <HiOutlineArrowRight className="w-4 h-4" />
                    </button>
                  </div>

                  {canManageCourse ? (
                    <button
                      type="button"
                      onClick={() => setLessonEditOpen(true)}
                      className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-2 shadow-sm transition"
                    >
                      <HiOutlinePencilAlt className="w-4 h-4" />
                      <span>Edit Video / Transcript / Info</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleMarkComplete}
                      className={`px-5 py-2.5 rounded-lg font-bold text-xs flex items-center gap-2 transition ${
                        completedLessonIds.has(currentLesson._id)
                          ? 'bg-secondary-600 text-white'
                          : 'bg-accent-600 hover:bg-accent-700 text-white shadow-sm'
                      }`}
                    >
                      <HiOutlineCheckCircle className="w-4 h-4" />
                      <span>
                        {completedLessonIds.has(currentLesson._id)
                          ? 'Unit Completed'
                          : 'Mark Unit Complete'}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Tabbed Classroom Utility Dock */}
              <div
                className={`rounded-2xl border shadow-card overflow-hidden ${
                  isDark ? 'bg-[#142025] border-slate-800' : 'bg-white border-surface-border'
                }`}
              >
                <div className="flex border-b border-current/10 overflow-x-auto px-4 pt-2 gap-4">
                  {[
                    { id: 'summary', label: 'AI Summary', icon: HiOutlineDocumentText },
                    { id: 'tutor', label: 'Inline AI Tutor', icon: HiOutlineSparkles },
                    { id: 'notes', label: 'My Study Notes', icon: HiOutlinePencilAlt },
                    { id: 'discussions', label: 'Course Q&A', icon: HiOutlineChatAlt2 },
                  ].map((tab) => {
                    const Icon = tab.icon;
                    const active = activeDockTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveDockTab(tab.id)}
                        className={`inline-flex items-center gap-1.5 py-3 text-xs font-bold border-b-2 whitespace-nowrap transition ${
                          active
                            ? 'border-primary-500 text-primary-500'
                            : 'border-transparent opacity-70 hover:opacity-100'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="p-6">
                  {/* Tab 1: AI Summary */}
                  {activeDockTab === 'summary' && (
                    <div>
                      {summarizing ? (
                        <LoadingSpinner text="Synthesizing concise revision summary..." />
                      ) : aiSummary ? (
                        <div className="space-y-3">
                          {aiSummaryMeta && (
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span
                                className={`px-2 py-0.5 rounded font-mono font-bold ${
                                  aiSummaryMeta.usedFallback
                                    ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                    : 'bg-ai-50 text-ai-700 border border-ai-200'
                                }`}
                              >
                                {aiSummaryMeta.usedFallback
                                  ? 'Offline extractive summary'
                                  : `Synthesized by ${aiSummaryMeta.modelUsed}`}
                              </span>
                              <button
                                type="button"
                                onClick={handleGenerateSummary}
                                className="text-ai-600 hover:underline font-semibold"
                              >
                                Regenerate
                              </button>
                            </div>
                          )}
                          <div className="text-sm leading-relaxed space-y-2 [&_h3]:text-sm [&_h3]:font-bold [&_h3]:pt-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_code]:bg-black/10 [&_code]:px-1 [&_code]:rounded">
                            <ReactMarkdown>{aiSummary}</ReactMarkdown>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <p className="text-xs opacity-80">
                            Generate bulleted revision takeaways and study checkpoints for{' '}
                            <strong>{currentLesson.title}</strong>.
                          </p>
                          <button
                            type="button"
                            disabled={currentLesson.locked}
                            onClick={handleGenerateSummary}
                            className="px-4 py-2 rounded-lg bg-ai-600 disabled:opacity-50 text-white text-xs font-bold hover:bg-ai-700 flex-shrink-0"
                          >
                            Generate Summary
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Tab 2: Inline AI Tutor */}
                  {activeDockTab === 'tutor' && (
                    <div className="space-y-4">
                      {tutorMessages.length > 0 && (
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => setTutorMessages([])}
                            className="text-[11px] font-semibold opacity-70 hover:opacity-100 underline"
                          >
                            Clear chat
                          </button>
                        </div>
                      )}
                      <div className="max-h-64 overflow-y-auto space-y-3 pr-1">
                        {tutorMessages.map((m, i) => (
                          <div
                            key={i}
                            className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}
                          >
                            <div
                              className={`max-w-xl rounded-xl px-4 py-2.5 text-xs leading-relaxed ${
                                m.sender === 'user'
                                  ? 'bg-primary-600 text-white whitespace-pre-wrap'
                                  : isDark
                                  ? 'bg-slate-800 text-slate-100'
                                  : 'bg-surface-canvas text-dark-800 border border-surface-border'
                              }`}
                            >
                              {m.sender === 'user' ? (
                                m.text
                              ) : (
                                <div className="space-y-1.5 [&_ul]:list-disc [&_ul]:pl-4 [&_ol]:list-decimal [&_ol]:pl-4 [&_code]:bg-black/10 [&_code]:px-1 [&_code]:rounded">
                                  <ReactMarkdown>{m.text}</ReactMarkdown>
                                </div>
                              )}
                            </div>
                            {m.meta && (
                              <span className="text-[10px] opacity-60 mt-0.5 px-1 font-mono">
                                {m.meta.usedFallback ? 'Offline match' : m.meta.modelUsed}
                              </span>
                            )}
                          </div>
                        ))}
                        {tutorLoading && (
                          <div className="text-xs text-ai-500 font-semibold">
                            AI Tutor is thinking...
                          </div>
                        )}
                      </div>

                      <form onSubmit={handleSendTutorMessage} className="flex gap-2">
                        <input
                          type="text"
                          value={tutorInput}
                          onChange={(e) => setTutorInput(e.target.value)}
                          placeholder={`Ask a question about "${currentLesson.title}"...`}
                          className={`flex-1 px-3.5 py-2 rounded-lg border text-xs outline-none ${
                            isDark
                              ? 'bg-slate-900 border-slate-700 text-white'
                              : 'bg-surface-canvas border-surface-border text-dark-900'
                          }`}
                        />
                        <button
                          type="submit"
                          disabled={tutorLoading}
                          className="px-4 py-2 rounded-lg bg-ai-600 hover:bg-ai-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                        >
                          <HiOutlinePaperAirplane className="w-4 h-4 rotate-90" />
                          <span>Ask</span>
                        </button>
                      </form>
                    </div>
                  )}

                  {/* Tab 3: Persistent Study Notes */}
                  {activeDockTab === 'notes' && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-dark-500">
                          Unit Study Notes
                        </span>
                        <AIWriterButton
                          size="xs"
                          value={noteContent}
                          onChange={setNoteContent}
                          fieldType="study_notes"
                          fieldLabel="Study Notes"
                          context={{
                            courseTitle: course?.title,
                            lessonTitle: currentLesson?.title,
                          }}
                        />
                      </div>
                      <textarea
                        rows={5}
                        value={noteContent}
                        onChange={(e) => setNoteContent(e.target.value)}
                        placeholder="Write personal study notes or key formulas for this unit..."
                        className={`w-full p-3.5 rounded-xl border text-xs leading-relaxed outline-none ${
                          isDark
                            ? 'bg-slate-900 border-slate-700 text-slate-100'
                            : 'bg-surface-canvas border-surface-border text-dark-900'
                        }`}
                      />
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={handleSaveNote}
                          disabled={savingNote}
                          className="btn-primary text-xs py-2"
                        >
                          {savingNote ? 'Saving...' : 'Save Personal Notes'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Tab 4: Course Discussions */}
                  {activeDockTab === 'discussions' && (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <h4 className="text-sm font-bold">Peer &amp; Faculty Q&amp;A Forum</h4>
                        <p className="text-xs opacity-75 mt-1">
                          Discuss concepts, ask debugging questions, and collaborate with classmates.
                        </p>
                      </div>
                      <Link
                        to={`/course/${course._id}/discussions`}
                        className="btn-primary text-xs flex-shrink-0"
                      >
                        Open Discussion Forum →
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-20 opacity-60">
              Select a lesson unit from the course outline to begin.
            </div>
          )}
        </div>

        {/* Right Sidebar: Shows Transcript when open (hiding Courseware Outline), or Courseware Outline otherwise */}
        <aside
          data-scroll-restore={`learning-sidebar-${courseId}`}
          className={`overflow-y-auto ${
            effectiveTheater
              ? 'w-full border-t'
              : 'w-full lg:w-80 xl:w-96 border-t lg:border-t-0 lg:border-l lg:sticky lg:top-0 lg:h-[calc(100vh-64px)]'
          } ${isDark ? 'bg-[#081012] border-slate-800' : 'bg-white border-surface-border'}`}
        >
          <div
            ref={setTranscriptSlot}
            className={transcriptInSidebar ? 'h-full p-4' : 'hidden'}
          />

          {!transcriptInSidebar && (
            <div className="p-5">
              <div className="flex items-center justify-between gap-2 mb-4">
                <h3 className="text-xs font-bold uppercase tracking-wider opacity-70">
                  Courseware Outline
                </h3>
                <div className="flex items-center gap-2">
                  {transcriptState.hasTranscript && !currentLesson?.locked && (
                    <button
                      type="button"
                      onClick={() => issueTranscriptPlacement('side')}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-primary-600 hover:underline"
                      title="Open Transcript in this sidebar"
                    >
                      <HiOutlineDocumentText className="w-3.5 h-3.5" />
                      <span>Transcript</span>
                    </button>
                  )}
                  {canManageCourse && (
                    <Link
                      to={`/edit-course/${course._id}`}
                      className="text-[11px] font-bold text-primary-600 hover:underline"
                    >
                      + Edit Modules
                    </Link>
                  )}
                </div>
              </div>

              <div
                className={
                  effectiveTheater
                    ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3'
                    : 'space-y-3'
                }
              >
            {course.modules?.map((mod, modIdx) => {
              const moduleCheckpoints = assessments.filter(
                (a) => String(a.afterModule || '') === String(mod._id)
              );
              const isAuditLocked = trackType === 'audit' && Number(course.price) > 0;
              const isLastMod = modIdx === (course.modules?.length || 0) - 1;
              return (
                <div key={mod._id} className="space-y-2.5">
                  <div
                    className={`rounded-xl border overflow-hidden ${
                      mod.isLocked
                        ? isDark
                          ? 'bg-[#142025]/70 border-amber-700/50'
                          : 'bg-amber-50/40 border-amber-200'
                        : isDark
                        ? 'bg-[#142025] border-slate-800'
                        : 'bg-surface-canvas border-surface-border'
                    }`}
                  >
                    <div className="px-3.5 py-2.5 text-xs font-bold border-b border-current/10 flex items-center justify-between gap-2">
                      <span className="truncate">Module {modIdx + 1}: {mod.title}</span>
                      {mod.isLocked && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold shrink-0">
                          🔒 Locked
                        </span>
                      )}
                    </div>
                    {mod.isLocked && mod.lockedByAssignment && (
                      <div className="px-3.5 py-2 bg-amber-50 border-b border-amber-200 text-[11px] text-amber-900 flex items-center justify-between gap-2">
                        <span className="truncate">
                          Submit <strong>{mod.lockedByAssignment.title}</strong> to unlock
                        </span>
                        <Link
                          to={`/course/${course._id}/${mod.lockedByAssignment.type === 'assignment' ? 'assignment' : 'quiz'}/${mod.lockedByAssignment._id}`}
                          className="font-bold text-primary-700 underline shrink-0"
                        >
                          Open
                        </Link>
                      </div>
                    )}
                    <div className="divide-y divide-current/10">
                      {mod.lessons?.map((les) => {
                        const isActive = currentLesson?._id === les._id;
                        const isDone = completedLessonIds.has(les._id);
                        return (
                          <button
                            key={les._id}
                            type="button"
                            onClick={() => selectLesson(les)}
                            className={`w-full text-left px-3.5 py-2.5 text-xs flex items-center justify-between gap-2 transition ${
                              isActive
                                ? 'bg-primary-600 text-white font-bold'
                                : isDark
                                ? 'hover:bg-slate-800 text-slate-300'
                                : 'hover:bg-white text-dark-800'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              {isDone ? (
                                <HiOutlineCheckCircle
                                  className={`w-4 h-4 flex-shrink-0 ${
                                    isActive ? 'text-white' : 'text-secondary-500'
                                  }`}
                                />
                              ) : (
                                <span className="w-2 h-2 rounded-full bg-current opacity-40 flex-shrink-0" />
                              )}
                              <span className="truncate">{les.title}</span>
                            </div>
                            <span className="text-[10px] font-mono opacity-70 flex-shrink-0">
                              {les.locked && les.lockReason === 'scheduled' && les.releaseAt
                                ? `🔒 ${new Date(les.releaseAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`
                                : les.locked
                                ? '🔒'
                                : `${les.duration || 15}m`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Standalone Between-Module Checkpoint Card(s) */}
                  {moduleCheckpoints.length > 0 && (
                    <div className="space-y-2">
                      {moduleCheckpoints.map((cp) => {
                        const isAssign = cp.type === 'assignment';
                        const isExam = cp.type === 'exam';
                        const cpPath = isAuditLocked
                          ? `/courses/${course._id}`
                          : `/course/${course._id}/${isAssign ? 'assignment' : 'quiz'}/${cp._id}`;
                        const cardTheme = cp.alreadyAttempted
                          ? isDark
                            ? 'bg-emerald-950/50 hover:bg-emerald-950/70 border border-emerald-700/70 border-l-4 border-l-emerald-400 text-emerald-100'
                            : 'bg-emerald-50 hover:bg-emerald-100/90 border border-emerald-300 border-l-4 border-l-emerald-600 text-emerald-950 shadow-sm'
                          : isAssign
                          ? isDark
                            ? 'bg-orange-950/45 hover:bg-orange-950/65 border border-orange-700/70 border-l-4 border-l-orange-400 text-orange-100'
                            : 'bg-orange-50 hover:bg-orange-100/90 border border-orange-300 border-l-4 border-l-orange-500 text-orange-950 shadow-sm'
                          : isExam
                          ? isDark
                            ? 'bg-amber-950/45 hover:bg-amber-950/65 border border-amber-700/70 border-l-4 border-l-amber-400 text-amber-100'
                            : 'bg-amber-50 hover:bg-amber-100/90 border border-amber-300 border-l-4 border-l-amber-600 text-amber-950 shadow-sm'
                          : isDark
                          ? 'bg-indigo-950/45 hover:bg-indigo-950/65 border border-indigo-700/70 border-l-4 border-l-indigo-400 text-indigo-100'
                          : 'bg-indigo-50 hover:bg-indigo-100/90 border border-indigo-300 border-l-4 border-l-indigo-600 text-indigo-950 shadow-sm';

                        const pillTheme = cp.alreadyAttempted
                          ? 'bg-emerald-600 text-white'
                          : isAssign
                          ? 'bg-orange-500 text-white'
                          : isExam
                          ? 'bg-amber-600 text-white'
                          : 'bg-indigo-600 text-white';

                        const labelText = isAssign
                          ? 'ASSIGNMENT CHECKPOINT'
                          : isExam
                          ? 'EXAM CHECKPOINT'
                          : 'QUIZ CHECKPOINT';

                        return (
                          <Link
                            key={cp._id}
                            to={cpPath}
                            className={`block rounded-xl p-3 transition ${cardTheme}`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <span className="text-[10px] font-extrabold uppercase tracking-wider opacity-90 flex items-center gap-1">
                                <span>{isAssign ? '📝' : isExam ? '🎓' : '⚡'}</span>
                                <span>{labelText}</span>
                              </span>
                              <span className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded-full shrink-0 ${pillTheme}`}>
                                {cp.alreadyAttempted
                                  ? '✓ Submitted'
                                  : cp.unlocksNextModule
                                  ? '🔒 Unlock Gate'
                                  : isExam
                                  ? 'Exam'
                                  : isAssign
                                  ? 'Assignment'
                                  : 'Quiz'}
                              </span>
                            </div>

                            <p className="text-xs font-bold leading-snug line-clamp-2">
                              {cp.title}
                            </p>

                            <div className="mt-2 pt-2 border-t border-current/15 flex items-center justify-between gap-2 text-[10px]">
                              <span className="font-mono font-semibold opacity-85 truncate">
                                {cp.totalMarks} pts
                                {cp.duration > 0 ? ` • ${cp.duration}m` : ''}
                                {cp.unlocksNextModule && !isLastMod && !cp.alreadyAttempted
                                  ? ` • Unlocks Mod ${modIdx + 2}`
                                  : ''}
                              </span>
                              <span className="font-extrabold shrink-0 whitespace-nowrap">
                                {cp.alreadyAttempted ? 'View Submission' : 'Open →'}
                              </span>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Course Assignments, Quizzes & Exams */}
          {(assessments.length > 0 || canManageCourse) && (
            <div className="mt-6 pt-5 border-t border-current/10 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wider opacity-70 flex items-center gap-1.5">
                  <HiOutlineClipboardCheck className="w-4 h-4 text-gold-500" />
                  <span>Assignments &amp; Quizzes</span>
                </h4>
                {canManageCourse && (
                  <Link
                    to={`/edit-course/${course._id}#assessments`}
                    className="text-[10px] font-bold text-primary-600 hover:underline"
                  >
                    + Manage
                  </Link>
                )}
              </div>

              {(() => {
                const assignmentList = assessments.filter((a) => a.type === 'assignment');
                const quizList = assessments.filter((a) => a.type !== 'assignment');
                const isAuditLocked = trackType === 'audit' && Number(course.price) > 0;
                const renderItem = (a) => {
                  const isAssign = a.type === 'assignment';
                  const isExam = a.type === 'exam';
                  const toPath = isAuditLocked
                    ? `/courses/${course._id}`
                    : `/course/${course._id}/${isAssign ? 'assignment' : 'quiz'}/${a._id}`;
                  const itemCardTheme = a.alreadyAttempted
                    ? isDark
                      ? 'bg-emerald-950/50 border-emerald-700/70 border-l-4 border-l-emerald-400 text-emerald-100 hover:bg-emerald-950/70'
                      : 'bg-emerald-50/80 border-emerald-300 border-l-4 border-l-emerald-600 text-emerald-950 hover:bg-emerald-100/80'
                    : isAssign
                    ? isDark
                      ? 'bg-orange-950/45 border-orange-700/70 border-l-4 border-l-orange-400 text-orange-100 hover:bg-orange-950/65'
                      : 'bg-orange-50/80 border-orange-300 border-l-4 border-l-orange-500 text-orange-950 hover:bg-orange-100/80'
                    : isExam
                    ? isDark
                      ? 'bg-amber-950/45 border-amber-700/70 border-l-4 border-l-amber-400 text-amber-100 hover:bg-amber-950/65'
                      : 'bg-amber-50/80 border-amber-300 border-l-4 border-l-amber-600 text-amber-950 hover:bg-amber-100/80'
                    : isDark
                    ? 'bg-indigo-950/45 border-indigo-700/70 border-l-4 border-l-indigo-400 text-indigo-100 hover:bg-indigo-950/65'
                    : 'bg-indigo-50/80 border-indigo-300 border-l-4 border-l-indigo-600 text-indigo-950 hover:bg-indigo-100/80';

                  const badgeTheme = a.alreadyAttempted
                    ? 'bg-emerald-600 text-white'
                    : isAssign
                    ? 'bg-orange-500 text-white'
                    : isExam
                    ? 'bg-amber-600 text-white'
                    : 'bg-indigo-600 text-white';

                  return (
                    <Link
                      key={a._id}
                      to={toPath}
                      className={`block p-3 rounded-xl border text-xs font-semibold transition shadow-sm ${itemCardTheme}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-bold leading-snug line-clamp-2">{a.title}</span>
                        {isAuditLocked ? (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-accent-600 text-white font-bold shrink-0">
                            Verified
                          </span>
                        ) : (
                          <span className={`text-[9px] px-2 py-0.5 rounded-full uppercase font-bold shrink-0 ${badgeTheme}`}>
                            {a.alreadyAttempted ? '✓ Done' : a.type}
                          </span>
                        )}
                      </div>
                      {(a.afterModuleTitle || a.unlocksNextModule) && (
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                          {a.afterModuleTitle && (
                            <span
                              className={`text-[9px] font-bold px-1.5 py-0.5 rounded border ${
                                isDark
                                  ? 'bg-black/25 border-white/20 text-current'
                                  : 'bg-white/80 border-current/20 text-current'
                              }`}
                            >
                              After: {a.afterModuleTitle}
                            </span>
                          )}
                          {a.unlocksNextModule && !a.alreadyAttempted && (
                            <span
                              className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                                isDark
                                  ? 'bg-amber-500/25 text-amber-200 border border-amber-400/40'
                                  : 'bg-amber-100 text-amber-900 border border-amber-300'
                              }`}
                            >
                              🔒 Unlock Gate
                            </span>
                          )}
                        </div>
                      )}
                      <div className="text-[11px] opacity-80 font-mono mt-1.5">
                        {a.totalMarks} pts
                        {a.duration > 0 ? ` • ${a.duration}m` : ''}
                        {a.dueDate ? ` • Due ${new Date(a.dueDate).toLocaleDateString()}` : ''}
                      </div>
                    </Link>
                  );
                };

                return (
                  <div className="space-y-4">
                    {assignmentList.length > 0 && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wider border ${
                              isDark
                                ? 'bg-orange-950/60 border-orange-700/70 text-orange-200'
                                : 'bg-orange-100 border-orange-300 text-orange-900'
                            }`}
                          >
                            <span>📝</span>
                            <span>Assignments ({assignmentList.length})</span>
                          </span>
                        </div>
                        {assignmentList.map(renderItem)}
                      </div>
                    )}
                    {quizList.length > 0 && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wider border ${
                              isDark
                                ? 'bg-indigo-950/60 border-indigo-700/70 text-indigo-200'
                                : 'bg-indigo-100 border-indigo-300 text-indigo-900'
                            }`}
                          >
                            <span>⚡</span>
                            <span>Quizzes &amp; Exams ({quizList.length})</span>
                          </span>
                        </div>
                        {quizList.map(renderItem)}
                      </div>
                    )}
                    {assessments.length === 0 && (
                      <p className="text-[11px] opacity-60 italic">No assignments or quizzes yet.</p>
                    )}
                  </div>
                );
              })()}
            </div>
          )}
            </div>
          )}
        </aside>
      </div>

      {/* Inline Lesson / Raw Video / Transcript Editor Modal for Lecturer & Admin */}
      {canManageCourse && (
        <LessonEditorModal
          isOpen={lessonEditOpen}
          onClose={() => setLessonEditOpen(false)}
          courseId={course._id}
          moduleId={currentModuleId}
          lesson={currentLesson}
          onSaved={(saved) => fetchClassroomData(saved?._id || currentLesson?._id)}
        />
      )}
    </div>
  );
};

export default LearningPage;
