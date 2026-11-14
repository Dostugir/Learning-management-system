/**
 * ============================================================
 * SmartLearn LMS - Learning Classroom Page
 * ============================================================
 * 
 * Interactive classroom where enrolled students watch lecture videos,
 * read materials, mark lessons complete, and request AI summaries.
 * 
 * @page
 */

import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import API from '../api/axios';
import LoadingSpinner from '../components/LoadingSpinner';
import Modal from '../components/Modal';
import toast from 'react-hot-toast';
import {
  HiOutlineCheckCircle,
  HiOutlineChevronRight,
  HiOutlineChevronLeft,
  HiOutlineSparkles,
  HiOutlineDocumentText,
  HiOutlinePlay,
  HiOutlineArrowLeft,
} from 'react-icons/hi';

const LearningPage = () => {
  const { courseId } = useParams();

  const [course, setCourse] = useState(null);
  const [currentLesson, setCurrentLesson] = useState(null);
  const [completedLessonIds, setCompletedLessonIds] = useState(new Set());
  const [progress, setProgress] = useState(0);
  const [loading, setLoading] = useState(true);

  // AI Summarization Modal state
  const [summaryModalOpen, setSummaryModalOpen] = useState(false);
  const [aiSummary, setAiSummary] = useState('');
  const [summarizing, setSummarizing] = useState(false);

  useEffect(() => {
    const fetchCourseAndProgress = async () => {
      try {
        setLoading(true);
        // Fetch course structure
        const courseRes = await API.get(`/courses/${courseId}`);
        const courseData = courseRes.data.course;
        setCourse(courseData);

        // Fetch student's enrollment progress
        const enrRes = await API.get('/enrollments/my-enrollments');
        const myEnr = (enrRes.data.enrollments || []).find(
          (e) => e.course?._id === courseData._id
        );

        if (myEnr) {
          setProgress(myEnr.progress || 0);
          setCompletedLessonIds(new Set(myEnr.completedLessons || []));
        }

        // Set initial active lesson to the first available lesson
        if (courseData.modules?.[0]?.lessons?.[0]) {
          setCurrentLesson(courseData.modules[0].lessons[0]);
        }
      } catch (err) {
        console.error('Failed to load learning page:', err);
        toast.error('Failed to load course lessons.');
      } finally {
        setLoading(false);
      }
    };

    fetchCourseAndProgress();
  }, [courseId]);

  const handleMarkComplete = async () => {
    if (!currentLesson) return;

    try {
      const { data } = await API.put('/enrollments/progress', {
        courseId,
        lessonId: currentLesson._id,
      });

      setProgress(data.progress);
      setCompletedLessonIds(new Set(data.completedLessons));
      toast.success('Lesson marked as completed! 🎉');
    } catch (err) {
      toast.error('Failed to update progress.');
    }
  };

  const handleRequestSummary = async () => {
    if (!currentLesson) return;

    try {
      setSummarizing(true);
      setSummaryModalOpen(true);
      const { data } = await API.post('/ai/summarize', {
        lessonId: currentLesson._id,
        text: currentLesson.content,
      });
      setAiSummary(data.summary);
    } catch (err) {
      toast.error('Failed to generate summary.');
    } finally {
      setSummarizing(false);
    }
  };

  if (loading) {
    return <LoadingSpinner text="Entering classroom..." />;
  }

  if (!course) {
    return (
      <div className="text-center py-20">
        <h2 className="text-xl font-bold">Course content not found.</h2>
        <Link to="/courses" className="text-blue-600">Back to courses</Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col">
      {/* Top Bar */}
      <div className="bg-slate-950 border-b border-slate-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link
            to={`/courses/${course._id}`}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
          >
            <HiOutlineArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-sm font-bold text-white line-clamp-1">{course.title}</h1>
            <p className="text-xs text-slate-400">Lesson: {currentLesson?.title || 'Select a lesson'}</p>
          </div>
        </div>

        {/* Course Progress Bar */}
        <div className="flex items-center gap-3">
          <div className="w-32 bg-slate-800 rounded-full h-2 hidden sm:block">
            <div
              className="bg-emerald-500 h-2 rounded-full transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
          <span className="text-xs font-bold text-emerald-400">{progress}% Done</span>
        </div>
      </div>

      {/* Main Split Layout */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
        {/* Main Content Area */}
        <div className="flex-1 p-6 lg:p-10 overflow-y-auto">
          {currentLesson ? (
            <div className="max-w-4xl mx-auto bg-slate-800/80 rounded-2xl border border-slate-700 p-8 shadow-xl">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-slate-700 gap-4 mb-6">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-blue-400 px-2 py-0.5 rounded bg-blue-500/10">
                    {currentLesson.contentType} Lesson
                  </span>
                  <h2 className="text-2xl font-black text-white mt-2">{currentLesson.title}</h2>
                </div>

                {/* AI Assistant Quick Summary Trigger */}
                <button
                  onClick={handleRequestSummary}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-bold text-xs shadow-md transition"
                >
                  <HiOutlineSparkles className="w-4 h-4" />
                  <span>AI Summarize Lesson</span>
                </button>
              </div>

              {/* Render by content type */}
              {currentLesson.contentType === 'video' && currentLesson.contentUrl && (
                <div className="aspect-video w-full rounded-xl overflow-hidden bg-black mb-6">
                  {currentLesson.contentUrl.includes('youtube.com') || currentLesson.contentUrl.includes('youtu.be') ? (
                    <iframe
                      src={currentLesson.contentUrl.replace('watch?v=', 'embed/')}
                      title={currentLesson.title}
                      className="w-full h-full border-0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ) : (
                    <video
                      controls
                      src={currentLesson.contentUrl}
                      className="w-full h-full"
                    />
                  )}
                </div>
              )}

              {/* Text / Markdown Body */}
              <div className="prose prose-invert max-w-none text-slate-200 text-sm leading-relaxed whitespace-pre-wrap">
                {currentLesson.content || 'No text content available for this lesson.'}
              </div>

              {/* Completion Action */}
              <div className="mt-10 pt-6 border-t border-slate-700 flex justify-between items-center">
                <span className="text-xs text-slate-400">Duration: ~{currentLesson.duration || 15} minutes</span>
                <button
                  onClick={handleMarkComplete}
                  className={`px-6 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition ${
                    completedLessonIds.has(currentLesson._id)
                      ? 'bg-emerald-600 text-white cursor-default'
                      : 'bg-blue-600 hover:bg-blue-700 text-white shadow-lg'
                  }`}
                >
                  <HiOutlineCheckCircle className="w-5 h-5" />
                  {completedLessonIds.has(currentLesson._id) ? 'Completed ✓' : 'Mark Lesson as Complete'}
                </button>
              </div>
            </div>
          ) : (
            <div className="text-center py-20 text-slate-400">
              Please select a lesson from the curriculum sidebar to begin.
            </div>
          )}
        </div>

        {/* Sidebar Curriculum Drawer */}
        <div className="w-full lg:w-96 bg-slate-950 border-t lg:border-t-0 lg:border-l border-slate-800 p-6 overflow-y-auto">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4">
            Course Syllabus
          </h3>

          <div className="space-y-4">
            {course.modules?.map((mod, modIdx) => (
              <div key={mod._id} className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden">
                <div className="p-3 bg-slate-850 text-xs font-bold text-slate-300">
                  Module {modIdx + 1}: {mod.title}
                </div>
                <div className="divide-y divide-slate-800">
                  {mod.lessons?.map((les) => {
                    const isActive = currentLesson?._id === les._id;
                    const isDone = completedLessonIds.has(les._id);

                    return (
                      <button
                        key={les._id}
                        onClick={() => setCurrentLesson(les)}
                        className={`w-full text-left p-3 text-xs flex items-center justify-between transition ${
                          isActive
                            ? 'bg-blue-600/20 text-blue-300 border-l-4 border-blue-500 font-bold'
                            : 'hover:bg-slate-800 text-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-2 line-clamp-1">
                          {isDone ? (
                            <HiOutlineCheckCircle className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                          ) : (
                            <span className="w-2 h-2 rounded-full bg-slate-600 flex-shrink-0" />
                          )}
                          <span className="line-clamp-1">{les.title}</span>
                        </div>
                        <span className="text-[10px] text-slate-500 flex-shrink-0 ml-2">{les.duration}m</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* AI Summary Modal */}
      <Modal
        isOpen={summaryModalOpen}
        onClose={() => setSummaryModalOpen(false)}
        title="🤖 AI Lesson Summary"
      >
        {summarizing ? (
          <div className="py-10 text-center">
            <LoadingSpinner text="AI is synthesizing key points..." />
          </div>
        ) : (
          <div className="prose max-w-none text-gray-800 text-sm whitespace-pre-wrap">
            {aiSummary}
          </div>
        )}
      </Modal>
    </div>
  );
};

export default LearningPage;
