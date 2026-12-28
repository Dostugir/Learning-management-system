/**
 * ============================================================
 * SmartLearn LMS - EditCourse Studio (Lecturer & Admin)
 * ============================================================
 *
 * Full-control curriculum & media editor:
 * - Edit Course Metadata (title, description, price, category, outcomes, skills, etc.)
 * - Add / Edit / Reorder / Delete Modules
 * - Add / Edit / Watch / Delete Lessons (raw media upload, synced transcripts, info & notes)
 * - View / Edit / Publish / Delete Course Quizzes & AI Quiz Generation
 */

import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom';
import API from '../../api/axios';
import AIWriterButton from '../../components/common/AIWriterButton';
import { useAuth } from '../../context/AuthContext';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import Modal from '../../components/common/Modal';
import LessonEditorModal from '../../components/course/LessonEditorModal';
import VideoTranscriptPlayer from '../../components/player/VideoTranscriptPlayer';
import LessonDocumentViewer from '../../components/course/LessonDocumentViewer';
import QuestionBankModal from '../../components/assessment/QuestionBankModal';
import AssessmentBuilderModal from '../../components/assessment/AssessmentBuilderModal';
import CoursePricingCouponPanel from '../../components/instructor/CoursePricingCouponPanel';
import { formatMoney } from '../../utils/pricing';
import toast from 'react-hot-toast';
import {
  HiOutlinePlus,
  HiOutlineTrash,
  HiOutlineSparkles,
  HiOutlineBookOpen,
  HiOutlinePencilAlt,
  HiOutlinePlay,
  HiOutlineEye,
  HiOutlineClipboardCheck,
  HiOutlineTag,
  HiOutlineCalendar,
  HiOutlineUserGroup,
  HiOutlineChatAlt2,
} from 'react-icons/hi';

const CATEGORIES = [
  'Web Development',
  'Artificial Intelligence',
  'Computer Science',
  'Data Science',
  'Cyber Security',
  'Business & Leadership',
];

const EditCourse = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user, isAdmin } = useAuth();

  const [course, setCourse] = useState(null);
  const [assessments, setAssessments] = useState([]);
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pricingPanelOpen, setPricingPanelOpen] = useState(false);

  // Course metadata modal state
  const [courseInfoModalOpen, setCourseInfoModalOpen] = useState(false);
  const [courseInfoForm, setCourseInfoForm] = useState({
    title: '',
    description: '',
    category: 'Web Development',
    price: 0,
    thumbnail: '',
    level: 'Introductory',
    durationWeeks: 4,
    effortHours: 5,
    language: 'English',
    institutionName: 'SmartLearn Faculty',
    credentialType: 'Course',
    learningOutcomes: '',
    skills: '',
    auditAvailable: true,
  });
  const [savingCourseInfo, setSavingCourseInfo] = useState(false);

  // Add / Edit module modal state
  const [moduleModalOpen, setModuleModalOpen] = useState(false);
  const [editingModuleId, setEditingModuleId] = useState(null);
  const [moduleForm, setModuleForm] = useState({ title: '', description: '', order: 1 });

  // Add / Edit lesson modal state
  const [lessonModalOpen, setLessonModalOpen] = useState(false);
  const [selectedModuleId, setSelectedModuleId] = useState(null);
  const [editingLessonObj, setEditingLessonObj] = useState(null);

  // Video & Transcript Preview modal state
  const [previewLesson, setPreviewLesson] = useState(null);
  const [previewTheater, setPreviewTheater] = useState(false);

  // AI Quiz Generator modal state
  const [quizModalOpen, setQuizModalOpen] = useState(false);
  const [quizForm, setQuizForm] = useState({
    title: 'AI Generated Practice Quiz',
    lessonId: '',
    count: 3,
    difficulty: 'medium',
  });
  const [generatingQuiz, setGeneratingQuiz] = useState(false);

  // Edit / Create Assessment Builder Modal state
  const [builderOpen, setBuilderOpen] = useState(false);
  const [builderDefaultType, setBuilderDefaultType] = useState('assignment');
  const [builderDefaultModule, setBuilderDefaultModule] = useState('');
  const [editingAssessment, setEditingAssessment] = useState(null);
  const [questionBankFor, setQuestionBankFor] = useState(null);
  const [assessmentFilter, setAssessmentFilter] = useState('all'); // 'all' | 'assignment' | 'quiz'
  const [autoAssigning, setAutoAssigning] = useState(false);

  const openCreateAssessment = (type = 'assignment', afterModuleId = '') => {
    setEditingAssessment(null);
    setBuilderDefaultType(type);
    setBuilderDefaultModule(afterModuleId);
    setBuilderOpen(true);
  };

  const openEditAssessment = (a) => {
    setEditingAssessment(a);
    setBuilderDefaultType(a.type || 'quiz');
    setBuilderDefaultModule('');
    setBuilderOpen(true);
  };

  const handleAutoAssignModules = async () => {
    try {
      setAutoAssigning(true);
      const hasUnassigned = assessments.some((a) => a.type === 'assignment' && !a.afterModule);
      const { data } = await API.post(`/assessments/course/${id}/auto-assign-modules`, {
        mode: hasUnassigned ? 'unassigned' : 'rebalance',
      });
      toast.success(data.message || 'Assignments placed across modules!');
      fetchCourse();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Auto-assign failed.');
    } finally {
      setAutoAssigning(false);
    }
  };
  const [assessForm, setAssessForm] = useState({
    title: '',
    duration: 20,
    totalMarks: 25,
    passingMarks: 12,
    isPublished: true,
  });

  const fetchCourse = async () => {
    try {
      setLoading(true);
      const [courseRes, assessRes, setRes] = await Promise.all([
        API.get(`/courses/${id}`),
        API.get(`/assessments/course/${id}`).catch(() => ({ data: { assessments: [] } })),
        API.get('/settings').catch(() => ({ data: { settings: null } })),
      ]);
      const crs = courseRes.data.course;
      setCourse(crs);
      setAssessments(assessRes.data?.assessments || []);
      setSettings(setRes.data?.settings || null);

      const editLessonParam = searchParams.get('editLesson');
      if (editLessonParam && crs?.modules) {
        for (const mod of crs.modules) {
          const found = (mod.lessons || []).find((l) => l._id === editLessonParam);
          if (found) {
            setSelectedModuleId(mod._id);
            setEditingLessonObj(found);
            setLessonModalOpen(true);
            searchParams.delete('editLesson');
            setSearchParams(searchParams, { replace: true });
            break;
          }
        }
      }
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

  const openEditCourseInfo = () => {
    if (!course) return;
    setCourseInfoForm({
      title: course.title || '',
      description: course.description || '',
      category: course.category || 'Web Development',
      price: course.price ?? 0,
      thumbnail: course.thumbnail || '',
      level: course.level || 'Introductory',
      durationWeeks: course.durationWeeks || 4,
      effortHours: course.effortHours || 5,
      language: course.language || 'English',
      institutionName: course.institutionName || 'SmartLearn Faculty',
      credentialType: course.credentialType || 'Course',
      learningOutcomes: Array.isArray(course.learningOutcomes)
        ? course.learningOutcomes.join('\n')
        : course.learningOutcomes || '',
      skills: Array.isArray(course.skills) ? course.skills.join(', ') : course.skills || '',
      auditAvailable: course.auditAvailable !== false,
    });
    setCourseInfoModalOpen(true);
  };

  const handleSaveCourseInfo = async (e) => {
    e.preventDefault();
    try {
      setSavingCourseInfo(true);
      await API.put(`/courses/${id}`, courseInfoForm);
      toast.success('Course details updated!');
      setCourseInfoModalOpen(false);
      fetchCourse();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update course details.');
    } finally {
      setSavingCourseInfo(false);
    }
  };

  const openAddModuleModal = () => {
    setEditingModuleId(null);
    setModuleForm({
      title: '',
      description: '',
      order: (course?.modules?.length || 0) + 1,
    });
    setModuleModalOpen(true);
  };

  const openEditModuleModal = (mod) => {
    setEditingModuleId(mod._id);
    setModuleForm({
      title: mod.title || '',
      description: mod.description || '',
      order: mod.order ?? 1,
    });
    setModuleModalOpen(true);
  };

  const handleSaveModule = async (e) => {
    e.preventDefault();
    if (!moduleForm.title.trim() || moduleUploadLocked) return;

    try {
      if (editingModuleId) {
        await API.put(`/courses/modules/${editingModuleId}`, {
          title: moduleForm.title.trim(),
          description: moduleForm.description,
          order: Number(moduleForm.order),
        });
        toast.success('Module updated!');
      } else {
        await API.post(`/courses/${id}/modules`, {
          title: moduleForm.title.trim(),
          description: moduleForm.description,
          order: Number(moduleForm.order),
        });
        toast.success('Module added!');
      }
      setModuleModalOpen(false);
      setEditingModuleId(null);
      fetchCourse();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save module.');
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
    setEditingLessonObj(null);
    setLessonModalOpen(true);
  };

  const openEditLessonModal = (moduleId, lesson) => {
    setSelectedModuleId(moduleId);
    setEditingLessonObj(lesson);
    setLessonModalOpen(true);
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
    let createdAssessmentId = null;
    try {
      setGeneratingQuiz(true);
      const assessRes = await API.post('/assessments', {
        course: id,
        title: quizForm.title,
        type: 'quiz',
        totalMarks: quizForm.count * 2,
        passingMarks: Math.max(1, Math.ceil(quizForm.count * 2 * 0.5)),
        duration: quizForm.count * 5,
      });
      createdAssessmentId = assessRes.data.assessment?._id;

      const { data } = await API.post('/ai/generate-quiz', {
        courseId: id,
        lessonId: quizForm.lessonId || undefined,
        assessmentId: createdAssessmentId,
        count: quizForm.count,
        difficulty: quizForm.difficulty,
      });

      toast.success(
        data.meta?.usedFallback
          ? 'Generated quiz questions using offline extractive mode (check AI provider settings for live LLM).'
          : `Generated & saved ${data.questions?.length || quizForm.count} questions using ${data.meta?.modelUsed || 'AI'}!`
      );
      setQuizModalOpen(false);
      fetchCourse();
    } catch (err) {
      if (createdAssessmentId) {
        await API.delete(`/assessments/${createdAssessmentId}`).catch(() => {});
      }
      toast.error(err.response?.data?.message || 'Failed to generate AI quiz.');
    } finally {
      setGeneratingQuiz(false);
    }
  };

  const handleSaveAssessment = async (e) => {
    e.preventDefault();
    if (!editingAssessment) return;
    try {
      await API.put(`/assessments/${editingAssessment._id}`, assessForm);
      toast.success('Assessment updated!');
      setEditingAssessment(null);
      fetchCourse();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update assessment.');
    }
  };

  const handleDeleteAssessment = async (assessmentId) => {
    if (!window.confirm('Delete this quiz/assessment and its questions?')) return;
    try {
      await API.delete(`/assessments/${assessmentId}`);
      toast.success('Assessment deleted.');
      fetchCourse();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete assessment.');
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
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center pb-6 border-b border-gray-200 gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-blue-600 bg-blue-50 px-2.5 py-1 rounded-md">
              {isAdmin ? 'Admin Full Course Editor' : 'Lecturer Course Editor'}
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
          <h1 className="text-3xl font-black text-gray-900 mt-2">{course.title}</h1>
          <p className="text-xs text-gray-500 mt-1">
            {course.category} • {course.level} •{' '}
            {course.pricing?.hasActiveSale ? (
              <>
                <span className="line-through text-gray-400">${course.price || 0}</span>{' '}
                <span className="font-bold text-emerald-700">
                  {formatMoney(course.pricing.effectivePrice)} (
                  {course.pricing.saleLabel || `${course.pricing.savingsPercent}% OFF`})
                </span>
              </>
            ) : (
              `$${course.price || 0}`
            )}{' '}
            • {course.modules?.length || 0} modules
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to={`/course/${id}/learn`}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs shadow-sm transition"
          >
            <HiOutlinePlay className="w-4 h-4" />
            <span>Watch Videos &amp; Classroom</span>
          </Link>

          <button
            type="button"
            onClick={openEditCourseInfo}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white hover:bg-gray-50 text-gray-800 border border-gray-300 font-bold text-xs shadow-sm transition"
          >
            <HiOutlinePencilAlt className="w-4 h-4" />
            <span>Edit Course Info</span>
          </button>

          <button
            type="button"
            onClick={() => setPricingPanelOpen((p) => !p)}
            className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-bold text-xs shadow-sm border transition ${
              pricingPanelOpen
                ? 'bg-amber-600 border-amber-600 text-white'
                : 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-300'
            }`}
          >
            <HiOutlineTag className="w-4 h-4" />
            <span>Pricing &amp; Coupons</span>
          </button>

          <Link
            to={`/schedule?course=${id}`}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-primary-50 hover:bg-primary-100 text-primary-700 border border-primary-200 font-bold text-xs shadow-sm transition"
          >
            <HiOutlineCalendar className="w-4 h-4" />
            <span>Lecture Schedule</span>
          </Link>

          <Link
            to={`/instructor/students?course=${id}`}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 font-bold text-xs shadow-sm transition"
          >
            <HiOutlineUserGroup className="w-4 h-4" />
            <span>Students &amp; Announcements</span>
          </Link>

          <Link
            to={`/course/${id}/discussions`}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white hover:bg-gray-50 text-gray-800 border border-gray-300 font-bold text-xs shadow-sm transition"
          >
            <HiOutlineChatAlt2 className="w-4 h-4" />
            <span>Forum</span>
          </Link>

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

          <button
            type="button"
            onClick={() => openCreateAssessment('assignment')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-bold text-xs shadow-md transition"
          >
            <HiOutlineSparkles className="w-4 h-4 text-amber-300" />
            <span>+ Assignment / Quiz (AI)</span>
          </button>

          <button
            type="button"
            disabled={moduleUploadLocked}
            onClick={openAddModuleModal}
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
          className={`p-4 rounded-2xl border flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 text-xs ${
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
                : 'Course creation requires Admin approval first. Once Admin accepts this course, module and lesson editing will unlock.'}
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

      {/* Pricing, Flash Sale & Promotional Coupons Studio */}
      {pricingPanelOpen && (
        <CoursePricingCouponPanel
          course={course}
          isAdmin={isAdmin}
          onCourseUpdated={(updated) => setCourse((prev) => ({ ...prev, ...updated }))}
        />
      )}

      {/* Modules & Lessons List */}
      <div className="space-y-5">
        {course.modules && course.modules.length > 0 ? (
          course.modules.map((mod, modIdx) => (
            <div key={mod._id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
              <div className="flex flex-wrap items-center justify-between pb-4 border-b border-gray-100 mb-4 gap-3">
                <div className="flex items-start gap-3">
                  <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {modIdx + 1}
                  </span>
                  <div>
                    <h3 className="text-lg font-bold text-gray-800">{mod.title}</h3>
                    {mod.description && (
                      <p className="text-xs text-gray-500 mt-0.5">{mod.description}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={moduleUploadLocked}
                    onClick={() => openAddLessonModal(mod._id)}
                    className="px-3 py-1.5 rounded-lg bg-gray-50 hover:bg-blue-50 hover:text-blue-600 text-xs font-semibold border transition disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    + Add Lesson
                  </button>
                  <button
                    type="button"
                    onClick={() => openCreateAssessment('assignment', mod._id)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-xs font-semibold transition"
                    title="Attach an assignment right after this module"
                  >
                    + Assignment
                  </button>
                  <button
                    type="button"
                    disabled={moduleUploadLocked}
                    onClick={() => openEditModuleModal(mod)}
                    className="p-1.5 rounded-lg text-gray-500 hover:text-blue-600 hover:bg-blue-50 transition disabled:opacity-40 disabled:cursor-not-allowed"
                    title="Edit Module Title & Description"
                  >
                    <HiOutlinePencilAlt className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    disabled={moduleUploadLocked}
                    onClick={() => handleDeleteModule(mod._id)}
                    className="p-1.5 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 transition disabled:opacity-40 disabled:cursor-not-allowed"
                    title="Delete Module"
                  >
                    <HiOutlineTrash className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Lessons Under Module */}
              <div className="space-y-2">
                {mod.lessons && mod.lessons.length > 0 ? (
                  mod.lessons.map((les, lesIdx) => {
                    const cueCount = Array.isArray(les.transcriptCues) ? les.transcriptCues.length : 0;
                    const mediaSrc = les.contentUrl || les.videoUrl || '';
                    return (
                      <div
                        key={les._id}
                        className="p-3 bg-gray-50 rounded-xl flex flex-wrap items-center justify-between text-xs gap-2"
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
                          {les.lessonInfo && (
                            <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-700 font-semibold text-[10px]">
                              Info Attached
                            </span>
                          )}
                          {Array.isArray(les.attachments) && les.attachments.length > 0 && (
                            <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-semibold text-[10px]">
                              {les.attachments.length} {les.attachments.length === 1 ? 'File' : 'Files'}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setPreviewLesson({ ...les, moduleId: mod._id })}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 font-bold border border-teal-200 transition"
                            title="Watch Video, Transcript & Lesson Info"
                          >
                            <HiOutlineEye className="w-3.5 h-3.5" />
                            <span>Watch / Preview</span>
                          </button>
                          <button
                            type="button"
                            disabled={moduleUploadLocked}
                            onClick={() => openEditLessonModal(mod._id, les)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold border border-blue-200 transition disabled:opacity-40 disabled:cursor-not-allowed"
                            title="Edit Lesson, Video & Transcript"
                          >
                            <HiOutlinePencilAlt className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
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
              type="button"
              disabled={moduleUploadLocked}
              onClick={openAddModuleModal}
              className="px-6 py-2.5 rounded-xl bg-blue-600 text-white font-bold text-xs disabled:opacity-50 disabled:cursor-not-allowed"
            >
              + Create First Module
            </button>
          </div>
        )}
      </div>

      {/* Course Assignments, Quizzes & Exams Studio */}
      <div id="assessments" className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
        <div className="flex flex-wrap justify-between items-center gap-3 pb-3 border-b border-gray-100">
          <div>
            <h3 className="text-base font-bold text-gray-900 flex items-center gap-2">
              <HiOutlineClipboardCheck className="w-5 h-5 text-indigo-600" />
              <span>Course Assignments &amp; Quizzes ({assessments.length})</span>
            </h3>
            <p className="text-xs text-gray-500">
              Create with AI or manually configure assignments (with rubrics &amp; due dates), quizzes, and exams.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleAutoAssignModules}
              disabled={autoAssigning || assessments.filter((a) => a.type === 'assignment').length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-300 text-xs font-bold transition disabled:opacity-50"
              title="Automatically distribute assignments sequentially across modules"
            >
              {autoAssigning ? 'Assigning...' : 'Auto-Assign to Modules'}
            </button>
            <button
              type="button"
              onClick={() => openCreateAssessment('assignment')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition"
            >
              <HiOutlineSparkles className="w-3.5 h-3.5" />
              + New Assignment
            </button>
            <button
              type="button"
              onClick={() => openCreateAssessment('quiz')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition"
            >
              <HiOutlineSparkles className="w-3.5 h-3.5" />
              + New Quiz / Exam
            </button>
          </div>
        </div>

        {/* Filter Chips */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: `All (${assessments.length})` },
            {
              id: 'assignment',
              label: `Assignments (${assessments.filter((a) => a.type === 'assignment').length})`,
            },
            {
              id: 'quiz',
              label: `Quizzes & Exams (${assessments.filter((a) => a.type !== 'assignment').length})`,
            },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setAssessmentFilter(f.id)}
              className={`px-3 py-1 rounded-full text-xs font-bold border transition ${
                assessmentFilter === f.id
                  ? 'bg-primary-900 text-white border-primary-900'
                  : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {(() => {
          const visibleAssessments = assessments.filter((a) => {
            if (assessmentFilter === 'assignment') return a.type === 'assignment';
            if (assessmentFilter === 'quiz') return a.type !== 'assignment';
            return true;
          });
          if (visibleAssessments.length === 0) {
            return (
              <p className="text-xs text-gray-400 italic py-4">
                No {assessmentFilter === 'assignment' ? 'assignments' : assessmentFilter === 'quiz' ? 'quizzes/exams' : 'assignments or quizzes'} yet. Click &ldquo;+ New Assignment&rdquo; or &ldquo;+ New Quiz / Exam&rdquo; to create with AI or manually!
              </p>
            );
          }
          return (
            <div className="divide-y divide-gray-100">
              {visibleAssessments.map((a) => {
                const isAssign = a.type === 'assignment';
                const routePrefix = isAssign ? 'assignment' : 'quiz';
                return (
                  <div key={a._id} className="py-3.5 flex flex-wrap justify-between items-start gap-3 text-xs">
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            isAssign
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : a.type === 'exam'
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                          }`}
                        >
                          {a.type}
                        </span>
                        <span className="font-bold text-sm text-gray-900">{a.title}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            a.isPublished ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {a.isPublished ? 'Published' : 'Hidden'}
                        </span>
                        {a.afterModuleTitle && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary-50 text-primary-700 border border-primary-200">
                            After: {a.afterModuleTitle}
                          </span>
                        )}
                        {isAssign && a.unlocksNextModule && a.afterModuleTitle && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                            🔒 Unlocks Next Module
                          </span>
                        )}
                      </div>
                      {a.description && (
                        <p className="text-gray-600 line-clamp-1">{a.description}</p>
                      )}
                      <p className="text-gray-500 font-mono text-[11px]">
                        {a.questionCount ?? 0} {isAssign ? 'tasks' : 'questions'} • {a.totalMarks} marks (pass: {a.passingMarks})
                        {a.duration > 0 ? ` • ${a.duration} mins` : isAssign ? ' • Untimed' : ''}
                        {a.dueDate ? ` • Due: ${new Date(a.dueDate).toLocaleDateString()}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Link
                        to={`/course/${id}/${routePrefix}/${a._id}`}
                        className="px-2.5 py-1 rounded-lg bg-teal-50 text-teal-700 border border-teal-200 font-bold"
                      >
                        {isAssign ? 'Preview Assignment' : 'Preview Quiz'}
                      </Link>
                      <button
                        type="button"
                        onClick={() => setQuestionBankFor(a)}
                        className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold"
                      >
                        {isAssign ? 'Tasks (AI)' : 'Questions (AI)'}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditAssessment(a)}
                        className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 font-bold"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteAssessment(a._id)}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50"
                      >
                        <HiOutlineTrash className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })()}
      </div>

      {/* Edit Course Info Modal */}
      <Modal
        isOpen={courseInfoModalOpen}
        onClose={() => setCourseInfoModalOpen(false)}
        title="Edit Full Course Metadata & Info"
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveCourseInfo} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Course Title</label>
            <input
              type="text"
              required
              value={courseInfoForm.title}
              onChange={(e) => setCourseInfoForm({ ...courseInfoForm, title: e.target.value })}
              className="w-full px-3 py-2 border rounded-xl text-sm outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Category</label>
              <select
                value={courseInfoForm.category}
                onChange={(e) => setCourseInfoForm({ ...courseInfoForm, category: e.target.value })}
                className="w-full px-3 py-2 border rounded-xl text-sm bg-white outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Price ($)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={courseInfoForm.price}
                onChange={(e) => setCourseInfoForm({ ...courseInfoForm, price: e.target.value })}
                className="w-full px-3 py-2 border rounded-xl text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Level</label>
              <select
                value={courseInfoForm.level}
                onChange={(e) => setCourseInfoForm({ ...courseInfoForm, level: e.target.value })}
                className="w-full px-3 py-2 border rounded-xl text-sm bg-white outline-none"
              >
                <option value="Introductory">Introductory</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="block text-xs font-bold text-gray-700 uppercase">Description</label>
              <AIWriterButton
                size="xs"
                value={courseInfoForm.description}
                onChange={(text) => setCourseInfoForm({ ...courseInfoForm, description: text })}
                fieldType="course_description"
                fieldLabel="Course Description"
                context={{
                  title: courseInfoForm.title,
                  category: courseInfoForm.category,
                  level: courseInfoForm.level,
                }}
              />
            </div>
            <textarea
              rows={4}
              required
              value={courseInfoForm.description}
              onChange={(e) => setCourseInfoForm({ ...courseInfoForm, description: e.target.value })}
              className="w-full px-3 py-2 border rounded-xl text-sm outline-none"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Weeks</label>
              <input
                type="number"
                value={courseInfoForm.durationWeeks}
                onChange={(e) => setCourseInfoForm({ ...courseInfoForm, durationWeeks: e.target.value })}
                className="w-full px-3 py-2 border rounded-xl text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Hrs/Week</label>
              <input
                type="number"
                value={courseInfoForm.effortHours}
                onChange={(e) => setCourseInfoForm({ ...courseInfoForm, effortHours: e.target.value })}
                className="w-full px-3 py-2 border rounded-xl text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Language</label>
              <input
                type="text"
                value={courseInfoForm.language}
                onChange={(e) => setCourseInfoForm({ ...courseInfoForm, language: e.target.value })}
                className="w-full px-3 py-2 border rounded-xl text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Institution</label>
              <input
                type="text"
                value={courseInfoForm.institutionName}
                onChange={(e) => setCourseInfoForm({ ...courseInfoForm, institutionName: e.target.value })}
                className="w-full px-3 py-2 border rounded-xl text-sm outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
              Thumbnail Image URL
            </label>
            <input
              type="text"
              value={courseInfoForm.thumbnail}
              onChange={(e) => setCourseInfoForm({ ...courseInfoForm, thumbnail: e.target.value })}
              className="w-full px-3 py-2 border rounded-xl text-sm outline-none"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="block text-xs font-bold text-gray-700 uppercase">
                Learning Outcomes (one per line)
              </label>
              <AIWriterButton
                size="xs"
                value={courseInfoForm.learningOutcomes}
                onChange={(text) => setCourseInfoForm({ ...courseInfoForm, learningOutcomes: text })}
                fieldType="learning_outcomes"
                fieldLabel="Learning Outcomes"
                context={{
                  title: courseInfoForm.title,
                  category: courseInfoForm.category,
                  level: courseInfoForm.level,
                }}
              />
            </div>
            <textarea
              rows={3}
              value={courseInfoForm.learningOutcomes}
              onChange={(e) => setCourseInfoForm({ ...courseInfoForm, learningOutcomes: e.target.value })}
              className="w-full px-3 py-2 border rounded-xl text-sm outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
              Skills Gained (comma separated)
            </label>
            <input
              type="text"
              value={courseInfoForm.skills}
              onChange={(e) => setCourseInfoForm({ ...courseInfoForm, skills: e.target.value })}
              className="w-full px-3 py-2 border rounded-xl text-sm outline-none"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer">
            <input
              type="checkbox"
              checked={courseInfoForm.auditAvailable}
              onChange={(e) => setCourseInfoForm({ ...courseInfoForm, auditAvailable: e.target.checked })}
              className="rounded border-gray-300 text-primary-600"
            />
            <span>Allow Free Audit Track on Paid Course</span>
          </label>

          <button
            type="submit"
            disabled={savingCourseInfo}
            className="w-full py-2.5 bg-primary-600 hover:bg-primary-800 text-white font-bold rounded-xl text-xs disabled:opacity-50"
          >
            {savingCourseInfo ? 'Saving Course Info...' : 'Save Course Changes'}
          </button>
        </form>
      </Modal>

      {/* Add / Edit Module Modal */}
      <Modal
        isOpen={moduleModalOpen}
        onClose={() => {
          setModuleModalOpen(false);
          setEditingModuleId(null);
        }}
        title={editingModuleId ? 'Edit Module Details' : 'Add New Syllabus Module'}
      >
        <form onSubmit={handleSaveModule} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Module Title</label>
            <input
              type="text"
              required
              value={moduleForm.title}
              onChange={(e) => setModuleForm({ ...moduleForm, title: e.target.value })}
              placeholder="e.g. Chapter 1: Introduction to Node.js"
              className="w-full px-3 py-2 border rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="block text-xs font-bold text-gray-700 uppercase">
                Module Description / Info
              </label>
              <AIWriterButton
                size="xs"
                value={moduleForm.description}
                onChange={(text) => setModuleForm({ ...moduleForm, description: text })}
                fieldType="module_description"
                fieldLabel="Module Description"
                context={{ title: moduleForm.title, courseTitle: course?.title }}
              />
            </div>
            <textarea
              rows={2}
              value={moduleForm.description}
              onChange={(e) => setModuleForm({ ...moduleForm, description: e.target.value })}
              placeholder="What learners cover in this module..."
              className="w-full px-3 py-2 border rounded-xl text-sm outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Order</label>
            <input
              type="number"
              value={moduleForm.order}
              onChange={(e) => setModuleForm({ ...moduleForm, order: e.target.value })}
              className="w-full px-3 py-2 border rounded-xl text-sm outline-none"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 bg-blue-600 text-white font-bold rounded-xl text-xs hover:bg-blue-700"
          >
            {editingModuleId ? 'Update Module' : 'Create Module'}
          </button>
        </form>
      </Modal>

      {/* Shared Add / Edit Lesson, Video & Transcript Modal */}
      <LessonEditorModal
        isOpen={lessonModalOpen}
        onClose={() => {
          setLessonModalOpen(false);
          setEditingLessonObj(null);
        }}
        courseId={id}
        moduleId={selectedModuleId}
        lesson={editingLessonObj}
        onSaved={() => fetchCourse()}
      />

      {/* Video, Line-by-Line Transcript & Info Preview Modal */}
      <Modal
        isOpen={Boolean(previewLesson)}
        onClose={() => setPreviewLesson(null)}
        title={previewLesson ? `Watch & Inspect: ${previewLesson.title}` : 'Lesson Preview'}
        maxWidth={previewTheater ? 'max-w-7xl' : 'max-w-4xl'}
      >
        {previewLesson && (
          <div className="space-y-4">
            <VideoTranscriptPlayer
              lesson={previewLesson}
              instructorName={
                course?.instructor
                  ? `${course.instructor.firstName || ''} ${course.instructor.lastName || ''}`.trim()
                  : ''
              }
              onTheaterChange={setPreviewTheater}
            />
            <LessonDocumentViewer lesson={previewLesson} />
            {previewLesson.lessonInfo && (
              <div className="p-3.5 rounded-xl bg-primary-50 border border-primary-200 text-xs text-dark-800">
                <strong className="block uppercase text-[10px] text-primary-700 mb-1">Lesson Info</strong>
                <p className="whitespace-pre-wrap">{previewLesson.lessonInfo}</p>
              </div>
            )}
            {previewLesson.content && (
              <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-200 text-xs text-gray-800 whitespace-pre-wrap">
                <strong className="block uppercase text-[10px] text-gray-500 mb-1">Lecture Notes</strong>
                {previewLesson.content}
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              {!moduleUploadLocked && (
                <button
                  type="button"
                  onClick={() => {
                    const les = previewLesson;
                    setPreviewLesson(null);
                    openEditLessonModal(les.moduleId, les);
                  }}
                  className="px-4 py-2 rounded-lg bg-blue-600 text-white font-bold text-xs"
                >
                  Edit Video / Transcript / Info
                </button>
              )}
              <Link
                to={`/course/${id}/learn?lesson=${previewLesson._id}`}
                className="px-4 py-2 rounded-lg bg-teal-600 text-white font-bold text-xs"
              >
                Open Full Classroom →
              </Link>
            </div>
          </div>
        )}
      </Modal>

      <QuestionBankModal assessment={questionBankFor} onClose={() => { setQuestionBankFor(null); fetchCourse(); }} />

      <AssessmentBuilderModal
        isOpen={builderOpen}
        onClose={() => {
          setBuilderOpen(false);
          setEditingAssessment(null);
          setBuilderDefaultModule('');
        }}
        course={course}
        assessment={editingAssessment}
        defaultType={builderDefaultType}
        defaultAfterModule={builderDefaultModule}
        existingAssessments={assessments}
        onSaved={fetchCourse}
      />
    </div>
  );
};

export default EditCourse;
