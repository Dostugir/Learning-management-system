/**
 * ============================================================
 * SmartLearn LMS - EditCourse Page
 * ============================================================
 * 
 * Instructor curriculum builder:
 * - Module and lesson management
 * - AI Quiz Generation (Generates questions automatically from lessons)
 * 
 * @page
 */

import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';
import Modal from '../components/Modal';
import { parseTranscriptClient, resolveMediaUrl, isYouTubeUrl } from '../utils/mediaTranscript';
import toast from 'react-hot-toast';
import {
  HiOutlinePlus,
  HiOutlineTrash,
  HiOutlineSparkles,
  HiOutlineDocumentText,
  HiOutlineBookOpen,
  HiOutlinePencilAlt,
  HiOutlineUpload,
  HiOutlineFilm,
} from 'react-icons/hi';

const EMPTY_LESSON_FORM = {
  title: '',
  contentType: 'text',
  content: '',
  lessonInfo: '',
  transcriptText: '',
  contentUrl: '',
  duration: 15,
  durationSeconds: 0,
  isFreePreview: false,
};

const EditCourse = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();

  const [course, setCourse] = useState(null);
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);

  // New module modal state
  const [moduleModalOpen, setModuleModalOpen] = useState(false);
  const [newModuleTitle, setNewModuleTitle] = useState('');

  // Add / Edit lesson modal state
  const [lessonModalOpen, setLessonModalOpen] = useState(false);
  const [selectedModuleId, setSelectedModuleId] = useState(null);
  const [editingLessonId, setEditingLessonId] = useState(null);
  const [lessonForm, setLessonForm] = useState(EMPTY_LESSON_FORM);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadedFileName, setUploadedFileName] = useState('');

  // AI Quiz Generator modal state
  const [quizModalOpen, setQuizModalOpen] = useState(false);
  const [quizForm, setQuizForm] = useState({
    title: 'AI Generated Practice Quiz',
    count: 3,
    difficulty: 'medium',
  });
  const [generatingQuiz, setGeneratingQuiz] = useState(false);

  const fetchCourse = async () => {
    try {
      setLoading(true);
      const [courseRes, setRes] = await Promise.all([
        API.get(`/courses/${id}`),
        API.get('/settings').catch(() => ({ data: { settings: null } })),
      ]);
      setCourse(courseRes.data.course);
      setSettings(setRes.data?.settings || null);
    } catch (err) {
      toast.error('Failed to load course details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCourse();
  }, [id]);

  const moduleGlobalOff = !isAdmin && settings && !settings.allowModuleUpload;
  const moduleUserOff = !isAdmin && user && user.canUploadModule === false;
  const awaitingCourseApproval =
    !isAdmin &&
    (settings ? settings.requireAdminCourseApproval : true) &&
    course?.approvalStatus !== 'approved';
  const moduleUploadLocked = moduleGlobalOff || moduleUserOff || awaitingCourseApproval;

  const handleAddModule = async (e) => {
    e.preventDefault();
    if (!newModuleTitle || moduleUploadLocked) return;

    try {
      await API.post(`/courses/${id}/modules`, { title: newModuleTitle });
      toast.success('Module added!');
      setNewModuleTitle('');
      setModuleModalOpen(false);
      fetchCourse();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add module.');
    }
  };

  const handleDeleteModule = async (moduleId) => {
    if (moduleUploadLocked) return;
    if (!window.confirm('Are you sure you want to delete this module and its lessons?')) return;
    try {
      await API.delete(`/courses/modules/${moduleId}`);
      toast.success('Module removed.');
      fetchCourse();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete module.');
    }
  };

  const openAddLessonModal = (moduleId) => {
    setSelectedModuleId(moduleId);
    setEditingLessonId(null);
    setLessonForm(EMPTY_LESSON_FORM);
    setUploadProgress(0);
    setUploadedFileName('');
    setLessonModalOpen(true);
  };

  const openEditLessonModal = (moduleId, lesson) => {
    setSelectedModuleId(moduleId);
    setEditingLessonId(lesson._id);
    setLessonForm({
      title: lesson.title || '',
      contentType: lesson.contentType || 'text',
      content: lesson.content || '',
      lessonInfo: lesson.lessonInfo || '',
      transcriptText: lesson.transcriptText || '',
      contentUrl: lesson.contentUrl || lesson.videoUrl || '',
      duration: lesson.duration || 15,
      durationSeconds: (lesson.duration || 0) * 60,
      isFreePreview: Boolean(lesson.isFreePreview),
    });
    setUploadProgress(0);
    setUploadedFileName('');
    setLessonModalOpen(true);
  };

  const probeVideoDuration = (file) =>
    new Promise((resolve) => {
      try {
        const tempUrl = URL.createObjectURL(file);
        const vid = document.createElement('video');
        vid.preload = 'metadata';
        vid.onloadedmetadata = () => {
          const sec = Number.isFinite(vid.duration) ? Math.round(vid.duration) : 0;
          URL.revokeObjectURL(tempUrl);
          resolve(sec);
        };
        vid.onerror = () => {
          URL.revokeObjectURL(tempUrl);
          resolve(0);
        };
        vid.src = tempUrl;
      } catch {
        resolve(0);
      }
    });

  const handleRawVideoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const detectedSec = await probeVideoDuration(file);
    const formData = new FormData();
    formData.append('video', file);

    try {
      setUploadingVideo(true);
      setUploadProgress(5);
      const { data } = await API.post(`/courses/media/upload-video?courseId=${id}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (evt) => {
          if (evt.total) {
            setUploadProgress(Math.min(100, Math.round((evt.loaded / evt.total) * 100)));
          }
        },
      });
      setLessonForm((prev) => ({
        ...prev,
        contentType: 'video',
        contentUrl: data.videoUrl,
        durationSeconds: detectedSec || prev.durationSeconds,
        duration: detectedSec > 0 ? Math.max(1, Math.round(detectedSec / 60)) : prev.duration,
      }));
      setUploadedFileName(file.name);
      toast.success(data.message || 'Raw video uploaded to media folder!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Raw video upload failed.');
      setUploadProgress(0);
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleTranscriptFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const cues = parseTranscriptClient(
        text,
        lessonForm.durationSeconds || Number(lessonForm.duration || 10) * 60
      );
      setLessonForm((prev) => ({ ...prev, transcriptText: text }));
      toast.success(`Loaded "${file.name}" (${cues.length} transcript lines detected).`);
    } catch {
      toast.error('Could not read transcript file.');
    }
  };

  const handleSaveLesson = async (e) => {
    e.preventDefault();
    if (!lessonForm.title || !selectedModuleId || moduleUploadLocked || uploadingVideo) return;

    try {
      if (editingLessonId) {
        await API.put(`/courses/lessons/${editingLessonId}`, lessonForm);
        toast.success('Lesson updated!');
      } else {
        await API.post(`/courses/modules/${selectedModuleId}/lessons`, lessonForm);
        toast.success('Lesson created!');
      }
      setLessonModalOpen(false);
      setEditingLessonId(null);
      setLessonForm(EMPTY_LESSON_FORM);
      setUploadProgress(0);
      setUploadedFileName('');
      fetchCourse();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save lesson.');
    }
  };

  const handleDeleteLesson = async (lessonId) => {
    if (moduleUploadLocked) return;
    if (!window.confirm('Delete this lesson?')) return;
    try {
      await API.delete(`/courses/lessons/${lessonId}`);
      toast.success('Lesson deleted.');
      fetchCourse();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete lesson.');
    }
  };

  const handleResubmitForApproval = async () => {
    try {
      await API.put(`/courses/${id}`, { resubmitForApproval: true });
      toast.success('Course re-submitted for Admin acceptance!');
      fetchCourse();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to re-submit course.');
    }
  };

  const handleGenerateAIQuiz = async (e) => {
    e.preventDefault();
    try {
      setGeneratingQuiz(true);

      // 1. Create a parent assessment record
      const assessRes = await API.post('/assessments', {
        course: id,
        title: quizForm.title,
        type: 'quiz',
        totalMarks: quizForm.count * 5,
        passingMarks: Math.round(quizForm.count * 5 * 0.5),
        duration: quizForm.count * 5,
      });

      const newAssessmentId = assessRes.data.assessment._id;

      // 2. Call AI endpoint to auto-generate and save questions
      await API.post('/ai/generate-quiz', {
        courseId: id,
        assessmentId: newAssessmentId,
        count: quizForm.count,
        difficulty: quizForm.difficulty,
      });

      toast.success('🎉 AI generated and saved quiz questions successfully!');
      setQuizModalOpen(false);
    } catch (err) {
      toast.error('Failed to generate AI quiz.');
    } finally {
      setGeneratingQuiz(false);
    }
  };

  const handleToggleCourseStatus = async () => {
    if (!course) return;
    const nextStatus = course.status === 'published' ? 'draft' : 'published';
    try {
      const { data } = await API.put(`/courses/${id}`, { status: nextStatus });
      setCourse((prev) => ({ ...prev, status: data.course?.status || nextStatus }));
      toast.success(`Course is now ${nextStatus}.`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update course status.');
    }
  };

  if (loading) {
    return <LoadingSpinner text="Loading curriculum builder..." />;
  }

  if (!course) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Course not found</h2>
        <button
          type="button"
          onClick={() => navigate('/manage-courses')}
          className="px-5 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-bold"
        >
          Back to Manage Courses
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-6 border-b border-gray-200 gap-4 mb-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600 bg-blue-50 px-2.5 py-1 rounded-md">
              Course Editor
            </span>
            <span
              className={`text-xs font-bold uppercase px-2.5 py-1 rounded-md ${
                course.status === 'published'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {course.status}
            </span>
            <span
              className={`text-xs font-bold uppercase px-2.5 py-1 rounded-md ${
                course.approvalStatus === 'rejected'
                  ? 'bg-rose-100 text-rose-800'
                  : course.approvalStatus === 'pending'
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-teal-100 text-teal-800'
              }`}
            >
              {course.approvalStatus === 'pending'
                ? 'Pending Admin Acceptance'
                : course.approvalStatus === 'rejected'
                ? 'Rejected by Admin'
                : 'Admin Approved'}
            </span>
          </div>
          <h1 className="text-3xl font-black text-gray-900 mt-2">{course?.title}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={course.status !== 'published' && awaitingCourseApproval}
            onClick={handleToggleCourseStatus}
            className={`px-4 py-2.5 rounded-xl font-bold text-xs shadow-sm border transition disabled:opacity-50 disabled:cursor-not-allowed ${
              course.status === 'published'
                ? 'bg-white border-amber-300 text-amber-700 hover:bg-amber-50'
                : 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700'
            }`}
          >
            {course.status === 'published' ? 'Move to Draft' : 'Publish Course'}
          </button>
          {/* AI Quiz Generator Trigger */}
          <button
            onClick={() => setQuizModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold text-xs shadow-md transition"
          >
            <HiOutlineSparkles className="w-4 h-4 text-amber-300" />
            <span>AI Quiz Generator</span>
          </button>

          <button
            disabled={moduleUploadLocked}
            onClick={() => setModuleModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <HiOutlinePlus className="w-4 h-4" />
            <span>Add Module</span>
          </button>
        </div>
      </div>

      {/* Dynamic Permission / Admin Approval Lock Banner */}
      {moduleUploadLocked && (
        <div
          className={`mb-6 p-4 rounded-2xl border flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 text-xs ${
            course.approvalStatus === 'rejected' || moduleUserOff || moduleGlobalOff
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <div>
            <p className="font-bold text-sm">
              {moduleGlobalOff
                ? 'Module Uploads Currently Turned OFF by Admin'
                : moduleUserOff
                ? 'Module Upload Permission Disabled for Your Account'
                : course.approvalStatus === 'rejected'
                ? 'Course Creation Request Was Declined by Admin'
                : 'Waiting for Admin Course Creation Acceptance'}
            </p>
            <p className="mt-1">
              {moduleGlobalOff
                ? 'The Admin has turned OFF global module uploads. Curriculum editing will resume when enabled.'
                : moduleUserOff
                ? 'Contact Admin to re-enable your Module Upload permission.'
                : course.approvalStatus === 'rejected'
                ? course.approvalNote || 'Update course details and re-submit for Admin acceptance.'
                : 'Course creation requires Admin approval first. Once Admin accepts this course, Add Module and Add Lesson controls will unlock automatically.'}
            </p>
          </div>
          {course.approvalStatus === 'rejected' && !isAdmin && (
            <button
              type="button"
              onClick={handleResubmitForApproval}
              className="px-4 py-2 rounded-lg bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs shrink-0"
            >
              Re-submit for Admin Approval
            </button>
          )}
        </div>
      )}

      {/* Modules and Lessons List */}
      <div className="space-y-6">
        {course?.modules && course.modules.length > 0 ? (
          course.modules.map((mod, modIdx) => (
            <div key={mod._id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
              <div className="flex items-center justify-between pb-4 border-b border-gray-100 mb-4">
                <div className="flex items-center gap-3">
                  <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 text-xs font-bold flex items-center justify-center">
                    {modIdx + 1}
                  </span>
                  <h3 className="text-lg font-bold text-gray-800">{mod.title}</h3>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    disabled={moduleUploadLocked}
                    onClick={() => openAddLessonModal(mod._id)}
                    className="px-3 py-1.5 rounded-lg bg-gray-50 hover:bg-blue-50 hover:text-blue-600 text-xs font-semibold border transition disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    + Add Lesson
                  </button>
                  <button
                    disabled={moduleUploadLocked}
                    onClick={() => handleDeleteModule(mod._id)}
                    className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 transition disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <HiOutlineTrash className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Lessons Under this Module */}
              <div className="space-y-2">
                {mod.lessons && mod.lessons.length > 0 ? (
                  mod.lessons.map((les, lesIdx) => {
                    const cueCount = Array.isArray(les.transcriptCues) ? les.transcriptCues.length : 0;
                    const mediaSrc = les.contentUrl || les.videoUrl || '';
                    return (
                      <div
                        key={les._id}
                        className="p-3 bg-gray-50 rounded-xl flex items-center justify-between text-xs gap-2"
                      >
                        <div className="flex flex-wrap items-center gap-2 min-w-0">
                          <span className="text-gray-400 font-semibold">{lesIdx + 1}.</span>
                          <span className="font-bold text-gray-800 truncate">{les.title}</span>
                          <span className="px-2 py-0.5 rounded bg-gray-200 text-gray-600 uppercase text-[10px]">
                            {les.contentType}
                          </span>
                          {mediaSrc.startsWith('/media/') && (
                            <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 font-semibold text-[10px]">
                              Raw Media
                            </span>
                          )}
                          {cueCount > 0 && (
                            <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-700 font-semibold text-[10px]">
                              {cueCount} Transcript Lines
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            disabled={moduleUploadLocked}
                            onClick={() => openEditLessonModal(mod._id, les)}
                            className="p-1.5 rounded-lg text-gray-500 hover:text-blue-600 hover:bg-blue-50 transition disabled:opacity-40 disabled:cursor-not-allowed"
                            title="Edit Lesson, Video & Transcript"
                          >
                            <HiOutlinePencilAlt className="w-4 h-4" />
                          </button>
                          <button
                            disabled={moduleUploadLocked}
                            onClick={() => handleDeleteLesson(les._id)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 transition disabled:opacity-40 disabled:cursor-not-allowed"
                            title="Delete Lesson"
                          >
                            <HiOutlineTrash className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p className="text-xs text-gray-400 italic">No lessons in this module yet.</p>
                )}
              </div>
            </div>
          ))
        ) : (
          <div className="bg-white rounded-2xl p-12 text-center border border-gray-100 shadow-sm">
            <HiOutlineBookOpen className="w-12 h-12 text-blue-500 mx-auto mb-3" />
            <h3 className="text-lg font-bold text-gray-800">Your Course Has No Modules Yet</h3>
            <p className="text-sm text-gray-500 mb-6">
              {moduleUploadLocked
                ? 'Module uploads are locked until Admin approves your course creation permission.'
                : 'Start building your syllabus by adding modules and video/text lessons.'}
            </p>
            <button
              disabled={moduleUploadLocked}
              onClick={() => setModuleModalOpen(true)}
              className="px-6 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-xs disabled:opacity-50 disabled:cursor-not-allowed"
            >
              + Create First Module
            </button>
          </div>
        )}
      </div>

      {/* Add Module Modal */}
      <Modal
        isOpen={moduleModalOpen}
        onClose={() => setModuleModalOpen(false)}
        title="Add New Syllabus Module"
      >
        <form onSubmit={handleAddModule} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
              Module Title
            </label>
            <input
              type="text"
              required
              value={newModuleTitle}
              onChange={(e) => setNewModuleTitle(e.target.value)}
              placeholder="e.g. Chapter 1: Introduction to Node.js"
              className="w-full px-3 py-2 border rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 bg-blue-600 text-white font-bold rounded-xl text-xs hover:bg-blue-700"
          >
            Create Module
          </button>
        </form>
      </Modal>

      {/* Add / Edit Lesson Modal */}
      <Modal
        isOpen={lessonModalOpen}
        onClose={() => {
          setLessonModalOpen(false);
          setEditingLessonId(null);
        }}
        title={editingLessonId ? 'Edit Lesson, Raw Video & Transcript' : 'Add Lesson to Module'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveLesson} className="space-y-4 max-h-[75vh] overflow-y-auto pr-1">
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
              Lesson Title
            </label>
            <input
              type="text"
              required
              value={lessonForm.title}
              onChange={(e) => setLessonForm({ ...lessonForm, title: e.target.value })}
              placeholder="e.g. 01. Getting Started"
              className="w-full px-3 py-2 border rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                Content Type
              </label>
              <select
                value={lessonForm.contentType}
                onChange={(e) => setLessonForm({ ...lessonForm, contentType: e.target.value })}
                className="w-full px-3 py-2 border rounded-xl text-sm outline-none bg-white"
              >
                <option value="text">Text / Notes</option>
                <option value="video">Video Lecture</option>
                <option value="pdf">PDF Document</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                Estimated Mins
              </label>
              <input
                type="number"
                value={lessonForm.duration}
                onChange={(e) => setLessonForm({ ...lessonForm, duration: e.target.value })}
                className="w-full px-3 py-2 border rounded-xl text-sm outline-none"
              />
            </div>
          </div>

          {lessonForm.contentType === 'video' && (
            <div className="space-y-3 p-3.5 rounded-xl bg-gray-50 border border-gray-200">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-bold text-gray-700 uppercase flex items-center gap-1.5">
                  <HiOutlineFilm className="w-4 h-4 text-primary-600" />
                  <span>Upload Raw Video (Saved in Media Folder)</span>
                </label>

                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-600 hover:bg-primary-700 text-white text-xs font-bold cursor-pointer transition">
                  <HiOutlineUpload className="w-3.5 h-3.5" />
                  <span>{uploadingVideo ? `Uploading ${uploadProgress}%...` : 'Choose Raw Video'}</span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime,video/x-matroska,video/x-msvideo,video/*"
                    onChange={handleRawVideoUpload}
                    disabled={uploadingVideo}
                    className="hidden"
                  />
                </label>
              </div>

              {uploadingVideo && (
                <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
                  <div
                    className="bg-primary-600 h-2 transition-all duration-200"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              )}

              {uploadedFileName && (
                <p className="text-[11px] font-semibold text-emerald-700">
                  Saved to media folder: {uploadedFileName} → <span className="font-mono">{lessonForm.contentUrl}</span>
                </p>
              )}

              <div>
                <label className="block text-[11px] font-bold text-gray-600 uppercase mb-1">
                  Video URL (Auto-filled on upload, or paste YouTube / MP4 link)
                </label>
                <input
                  type="text"
                  value={lessonForm.contentUrl}
                  onChange={(e) => setLessonForm({ ...lessonForm, contentUrl: e.target.value })}
                  placeholder="/media/video-...mp4 or https://www.youtube.com/watch?v=..."
                  className="w-full px-3 py-2 border bg-white rounded-xl text-xs font-mono outline-none"
                />
              </div>

              {lessonForm.contentUrl && !isYouTubeUrl(lessonForm.contentUrl) && (
                <video
                  src={resolveMediaUrl(lessonForm.contentUrl)}
                  controls
                  className="w-full max-h-40 rounded-lg bg-black border border-gray-200"
                />
              )}

              {/* Transcript Input + File Import */}
              <div className="pt-2 border-t border-gray-200 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold text-gray-700 uppercase">
                    Video Transcript (Line-by-Line Sync)
                  </label>
                  <div className="flex items-center gap-1.5">
                    <label className="px-2.5 py-1 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-bold cursor-pointer">
                      Upload .SRT / .VTT / .TXT
                      <input
                        type="file"
                        accept=".srt,.vtt,.txt"
                        onChange={handleTranscriptFileUpload}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setLessonForm((prev) => ({
                          ...prev,
                          transcriptText:
                            '00:00 Welcome to this lecture unit.\n00:06 Here we review the core concepts step by step.\n00:12 Notice how clicking any transcript line seeks directly to that moment.',
                        }))
                      }
                      className="px-2.5 py-1 rounded-lg border border-gray-300 bg-white hover:bg-gray-100 text-gray-700 text-[11px] font-semibold"
                    >
                      Sample Format
                    </button>
                  </div>
                </div>
                <textarea
                  rows={4}
                  value={lessonForm.transcriptText}
                  onChange={(e) => setLessonForm({ ...lessonForm, transcriptText: e.target.value })}
                  placeholder={'Paste .SRT/.VTT subtitles, [mm:ss] lines, or plain lines:\n00:00 Welcome to Getting Started\n00:08 First we configure the environment...'}
                  className="w-full px-3 py-2 border bg-white rounded-xl text-xs font-mono outline-none focus:ring-2 focus:ring-blue-500"
                />
                {lessonForm.transcriptText?.trim() && (
                  <p className="text-[11px] font-semibold text-blue-700">
                    {
                      parseTranscriptClient(
                        lessonForm.transcriptText,
                        lessonForm.durationSeconds || Number(lessonForm.duration || 10) * 60
                      ).length
                    }{' '}
                    synchronized transcript lines ready for playback
                  </p>
                )}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
              Lesson Info / Unit Summary
            </label>
            <textarea
              rows={2}
              value={lessonForm.lessonInfo}
              onChange={(e) => setLessonForm({ ...lessonForm, lessonInfo: e.target.value })}
              placeholder="Brief info, key objectives, prerequisites, or instructor notes for this video/lesson..."
              className="w-full px-3 py-2 border rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
              Lesson Content / Lecture Notes
            </label>
            <textarea
              rows={4}
              value={lessonForm.content}
              onChange={(e) => setLessonForm({ ...lessonForm, content: e.target.value })}
              placeholder="Write lecture notes here. The AI Quiz generator uses this text!"
              className="w-full px-3 py-2 border rounded-xl text-sm outline-none"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer">
            <input
              type="checkbox"
              checked={lessonForm.isFreePreview}
              onChange={(e) => setLessonForm({ ...lessonForm, isFreePreview: e.target.checked })}
              className="rounded border-gray-300 text-primary-600"
            />
            <span>Make this unit available as a Free Syllabus Preview</span>
          </label>

          <button
            type="submit"
            disabled={uploadingVideo}
            className="w-full py-2.5 bg-primary-600 text-white font-bold rounded-xl text-xs hover:bg-primary-800 disabled:opacity-50"
          >
            {uploadingVideo
              ? 'Uploading Video...'
              : editingLessonId
              ? 'Update Lesson'
              : 'Save Lesson'}
          </button>
        </form>
      </Modal>

      {/* AI Quiz Generator Modal */}
      <Modal
        isOpen={quizModalOpen}
        onClose={() => setQuizModalOpen(false)}
        title="🤖 AI Automated Quiz Generator"
      >
        <form onSubmit={handleGenerateAIQuiz} className="space-y-4">
          <p className="text-xs text-gray-500">
            The AI engine analyzes your course notes to automatically generate multiple-choice questions with answer keys and explanations!
          </p>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
              Assessment Name
            </label>
            <input
              type="text"
              required
              value={quizForm.title}
              onChange={(e) => setQuizForm({ ...quizForm, title: e.target.value })}
              className="w-full px-3 py-2 border rounded-xl text-sm outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                Number of Questions
              </label>
              <select
                value={quizForm.count}
                onChange={(e) => setQuizForm({ ...quizForm, count: Number(e.target.value) })}
                className="w-full px-3 py-2 border rounded-xl text-sm outline-none bg-white"
              >
                <option value={3}>3 Questions</option>
                <option value={5}>5 Questions</option>
                <option value={10}>10 Questions</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                Difficulty
              </label>
              <select
                value={quizForm.difficulty}
                onChange={(e) => setQuizForm({ ...quizForm, difficulty: e.target.value })}
                className="w-full px-3 py-2 border rounded-xl text-sm outline-none bg-white"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={generatingQuiz}
            className="w-full py-3 bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-bold rounded-xl text-xs hover:from-purple-700 hover:to-indigo-700 shadow-md transition disabled:opacity-50"
          >
            {generatingQuiz ? 'AI is Generating Questions...' : 'Generate & Publish Quiz →'}
          </button>
        </form>
      </Modal>
    </div>
  );
};

export default EditCourse;
