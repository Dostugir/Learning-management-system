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

import React, { useState, useEffect, useRef } from 'react';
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
  HiOutlineAdjustments,
  HiOutlineSwitchVertical,
  HiOutlineChevronUp,
  HiOutlineChevronDown,
  HiOutlineCheck,
  HiOutlineRefresh,
  HiOutlineClock,
} from 'react-icons/hi';

const GripHandle = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 16 16"
    fill="currentColor"
    className={className}
    aria-hidden="true"
  >
    <circle cx="5.5" cy="3.5" r="1.25" />
    <circle cx="10.5" cy="3.5" r="1.25" />
    <circle cx="5.5" cy="8" r="1.25" />
    <circle cx="10.5" cy="8" r="1.25" />
    <circle cx="5.5" cy="12.5" r="1.25" />
    <circle cx="10.5" cy="12.5" r="1.25" />
  </svg>
);

const ALIGN_STORAGE_KEY = 'smartlearn_curriculum_align_v1';
const DEFAULT_ALIGN_SETTINGS = {
  dragEnabled: true,
  allowCrossModule: true,
  showMoveButtons: true,
  autoSave: true,
  compactMode: false,
};

const loadAlignSettings = () => {
  try {
    const raw = localStorage.getItem(ALIGN_STORAGE_KEY);
    if (!raw) return DEFAULT_ALIGN_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      dragEnabled: parsed.dragEnabled !== false,
      allowCrossModule: parsed.allowCrossModule !== false,
      showMoveButtons: parsed.showMoveButtons !== false,
      autoSave: parsed.autoSave !== false,
      compactMode: Boolean(parsed.compactMode),
    };
  } catch {
    return DEFAULT_ALIGN_SETTINGS;
  }
};

const renumberModules = (modules) =>
  (modules || []).map((mod, mIdx) => ({
    ...mod,
    order: mIdx + 1,
    lessons: (mod.lessons || []).map((les, lIdx) => ({
      ...les,
      module: mod._id,
      order: lIdx + 1,
    })),
  }));

const mediaTypeRank = (contentType = '') => {
  const t = String(contentType).toLowerCase();
  if (t === 'video') return 0;
  if (['pdf', 'doc', 'docx', 'html', 'document', 'slides', 'ppt', 'pptx'].includes(t)) return 1;
  return 2;
};

const getLessonTimestampMs = (les) => {
  const raw = les?.createdAt || les?.releaseAt || '';
  if (!raw) return 0;
  const ms = new Date(raw).getTime();
  return Number.isFinite(ms) ? ms : 0;
};

const getLessonDurationMin = (les) => {
  const n = Number(les?.duration);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

const formatShortTimestamp = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
};

const tieBreakLessons = (a, b) => {
  const orderDiff = Number(a?.order || 0) - Number(b?.order || 0);
  if (orderDiff !== 0) return orderDiff;
  return String(a?._id || '').localeCompare(String(b?._id || ''));
};

const didModulesOrderChange = (prevMods = [], nextMods = []) => {
  if (prevMods.length !== nextMods.length) return true;
  for (let i = 0; i < prevMods.length; i += 1) {
    if (String(prevMods[i]?._id) !== String(nextMods[i]?._id)) return true;
    const prevLessons = prevMods[i]?.lessons || [];
    const nextLessons = nextMods[i]?.lessons || [];
    if (prevLessons.length !== nextLessons.length) return true;
    for (let j = 0; j < prevLessons.length; j += 1) {
      if (String(prevLessons[j]?._id) !== String(nextLessons[j]?._id)) return true;
    }
  }
  return false;
};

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

  // Curriculum drag-and-drop & alignment settings state
  const [alignSettings, setAlignSettings] = useState(loadAlignSettings);
  const [alignPanelOpen, setAlignPanelOpen] = useState(false);
  const [collapsedModules, setCollapsedModules] = useState({});
  const [dragItem, setDragItem] = useState(null);
  const [dropTarget, setDropTarget] = useState(null);
  const [savingOrder, setSavingOrder] = useState(false);
  const [hasUnsavedOrder, setHasUnsavedOrder] = useState(false);
  const [savedModulesSnapshot, setSavedModulesSnapshot] = useState(null);
  const [sortScope, setSortScope] = useState('all');
  const [lastOrderSnapshot, setLastOrderSnapshot] = useState(null);
  const reorderSeqRef = useRef(0);

  useEffect(() => {
    try {
      localStorage.setItem(ALIGN_STORAGE_KEY, JSON.stringify(alignSettings));
    } catch {
      // Ignore storage errors
    }
  }, [alignSettings]);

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
      setHasUnsavedOrder(false);
      setSavedModulesSnapshot(null);
      setLastOrderSnapshot(null);
      setSortScope((prev) =>
        prev === 'all' || (crs?.modules || []).some((m) => String(m._id) === String(prev))
          ? prev
          : 'all'
      );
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

  /* ── Drag-and-Drop & Alignment Controls ──────────────────── */
  const toggleAlignSetting = (key) => {
    setAlignSettings((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleModuleCollapse = (moduleId) => {
    setCollapsedModules((prev) => ({ ...prev, [moduleId]: !prev[moduleId] }));
  };

  const allModulesCollapsed =
    Boolean(course?.modules?.length) &&
    course.modules.every((m) => Boolean(collapsedModules[m._id]));

  const toggleAllModulesCollapsed = () => {
    if (!course?.modules?.length) return;
    if (allModulesCollapsed) {
      setCollapsedModules({});
    } else {
      const next = {};
      course.modules.forEach((m) => {
        next[m._id] = true;
      });
      setCollapsedModules(next);
    }
  };

  const clearDragState = () => {
    setDragItem(null);
    setDropTarget(null);
  };

  const persistCurriculumOrder = async (
    nextModules,
    previousModules,
    successMessage = 'Curriculum order saved'
  ) => {
    const seq = ++reorderSeqRef.current;
    try {
      setSavingOrder(true);
      const payload = {
        modules: nextModules.map((m) => ({
          moduleId: m._id,
          lessonIds: (m.lessons || []).map((l) => l._id),
        })),
      };
      const { data } = await API.put(`/courses/${id}/reorder`, payload);
      if (seq !== reorderSeqRef.current) return;
      const serverModules = Array.isArray(data.modules)
        ? data.modules
        : renumberModules(nextModules);
      setCourse((prev) => (prev ? { ...prev, modules: serverModules } : prev));
      setHasUnsavedOrder(false);
      setSavedModulesSnapshot(null);
      toast.success(successMessage);
    } catch (err) {
      if (seq !== reorderSeqRef.current) return;
      if (previousModules) {
        setCourse((prev) => (prev ? { ...prev, modules: previousModules } : prev));
      }
      setHasUnsavedOrder(false);
      setSavedModulesSnapshot(null);
      toast.error(err.response?.data?.message || 'Failed to save curriculum order.');
    } finally {
      if (seq === reorderSeqRef.current) {
        setSavingOrder(false);
      }
    }
  };

  const commitModulesOrder = (
    nextModulesRaw,
    previousModules,
    successMessage = 'Curriculum order saved',
    { recordUndo = true } = {}
  ) => {
    const nextModules = renumberModules(nextModulesRaw);
    if (!didModulesOrderChange(previousModules, nextModules)) return false;

    if (recordUndo) {
      setLastOrderSnapshot(previousModules);
    }
    setCourse((prev) => (prev ? { ...prev, modules: nextModules } : prev));

    if (alignSettings.autoSave) {
      persistCurriculumOrder(nextModules, previousModules, successMessage);
    } else {
      if (!hasUnsavedOrder) {
        setSavedModulesSnapshot(previousModules);
      }
      setHasUnsavedOrder(true);
      if (successMessage && successMessage !== 'Curriculum order saved') {
        toast.success(`${successMessage} (click Save Alignment to persist)`);
      }
    }
    return true;
  };

  const handleUndoLastOrder = () => {
    if (!lastOrderSnapshot || !course?.modules || savingOrder) return;
    const snapshot = lastOrderSnapshot;
    setLastOrderSnapshot(null);
    commitModulesOrder(snapshot, course.modules, 'Restored previous curriculum order', {
      recordUndo: false,
    });
  };

  const handleSaveManualOrder = () => {
    if (!course?.modules || savingOrder) return;
    persistCurriculumOrder(course.modules, savedModulesSnapshot || course.modules);
  };

  const handleDiscardOrder = () => {
    if (savedModulesSnapshot) {
      setCourse((prev) => (prev ? { ...prev, modules: savedModulesSnapshot } : prev));
    }
    setHasUnsavedOrder(false);
    setSavedModulesSnapshot(null);
    toast('Reverted unsaved alignment changes.');
  };

  const handleMoveModuleStep = (modIdx, direction) => {
    if (moduleUploadLocked || !course?.modules) return;
    const targetIdx = modIdx + direction;
    if (targetIdx < 0 || targetIdx >= course.modules.length) return;
    const previous = course.modules;
    const next = [...previous];
    const [moved] = next.splice(modIdx, 1);
    next.splice(targetIdx, 0, moved);
    commitModulesOrder(next, previous);
  };

  const handleMoveLessonStep = (moduleId, lesIdx, direction) => {
    if (moduleUploadLocked || !course?.modules) return;
    const previous = course.modules;
    const next = previous.map((mod) => {
      if (mod._id !== moduleId) return mod;
      const lessons = [...(mod.lessons || [])];
      const targetIdx = lesIdx + direction;
      if (targetIdx < 0 || targetIdx >= lessons.length) return mod;
      const [moved] = lessons.splice(lesIdx, 1);
      lessons.splice(targetIdx, 0, moved);
      return { ...mod, lessons };
    });
    commitModulesOrder(next, previous);
  };

  const handleMoveLessonToModule = (sourceModuleId, lessonId, targetModuleId, insertAtIndex = null) => {
    if (moduleUploadLocked || !course?.modules || !targetModuleId) return;
    if (sourceModuleId === targetModuleId && insertAtIndex === null) return;
    const previous = course.modules;
    let movedLesson = null;

    const stripped = previous.map((mod) => {
      if (mod._id !== sourceModuleId) return mod;
      const remaining = [];
      for (const les of mod.lessons || []) {
        if (les._id === lessonId) {
          movedLesson = { ...les, module: targetModuleId };
        } else {
          remaining.push(les);
        }
      }
      return { ...mod, lessons: remaining };
    });

    if (!movedLesson) return;

    const next = stripped.map((mod) => {
      if (mod._id !== targetModuleId) return mod;
      const lessons = [...(mod.lessons || [])];
      if (insertAtIndex === null || insertAtIndex < 0 || insertAtIndex > lessons.length) {
        lessons.push(movedLesson);
      } else {
        lessons.splice(insertAtIndex, 0, movedLesson);
      }
      return { ...mod, lessons };
    });

    commitModulesOrder(next, previous);
  };

  const applyScopedLessonSort = (comparator, label) => {
    if (moduleUploadLocked || !course?.modules?.length) return;
    const previous = course.modules;
    const validScope =
      sortScope === 'all' || previous.some((m) => String(m._id) === String(sortScope))
        ? sortScope
        : 'all';

    const next = previous.map((mod) => {
      if (validScope !== 'all' && String(mod._id) !== String(validScope)) return mod;
      const sorted = [...(mod.lessons || [])].sort((a, b) => {
        const diff = comparator(a, b);
        if (diff !== 0) return diff;
        return tieBreakLessons(a, b);
      });
      return { ...mod, lessons: sorted };
    });

    if (!didModulesOrderChange(previous, next)) {
      toast('Lectures are already aligned in that order.');
      return;
    }

    const scopeSuffix =
      validScope === 'all'
        ? ''
        : ` in Module ${previous.findIndex((m) => String(m._id) === String(validScope)) + 1}`;
    commitModulesOrder(next, previous, `${label}${scopeSuffix}`);
  };

  const handleSortLessonsByTime = (direction = 'asc') => {
    applyScopedLessonSort(
      (a, b) =>
        direction === 'asc'
          ? getLessonTimestampMs(a) - getLessonTimestampMs(b)
          : getLessonTimestampMs(b) - getLessonTimestampMs(a),
      direction === 'asc' ? 'Sorted by time (Oldest → Newest)' : 'Sorted by time (Newest → Oldest)'
    );
  };

  const handleSortLessonsByDuration = (direction = 'asc') => {
    applyScopedLessonSort(
      (a, b) =>
        direction === 'asc'
          ? getLessonDurationMin(a) - getLessonDurationMin(b)
          : getLessonDurationMin(b) - getLessonDurationMin(a),
      direction === 'asc'
        ? 'Sorted by duration (Shortest → Longest)'
        : 'Sorted by duration (Longest → Shortest)'
    );
  };

  const handleSortLessonsAlpha = (direction = 'asc') => {
    applyScopedLessonSort(
      (a, b) =>
        direction === 'asc'
          ? String(a.title || '').localeCompare(String(b.title || ''), undefined, { sensitivity: 'base' })
          : String(b.title || '').localeCompare(String(a.title || ''), undefined, { sensitivity: 'base' }),
      direction === 'asc' ? 'Lectures sorted A → Z' : 'Lectures sorted Z → A'
    );
  };

  const handleGroupLessonsByType = () => {
    applyScopedLessonSort(
      (a, b) => mediaTypeRank(a.contentType) - mediaTypeRank(b.contentType),
      'Lectures grouped by media type'
    );
  };

  const handleModuleDragStart = (e, moduleId) => {
    if (moduleUploadLocked || !alignSettings.dragEnabled) {
      e.preventDefault();
      return;
    }
    if (e.target?.closest?.('button, a, input, select, textarea')) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', JSON.stringify({ type: 'module', moduleId }));
    setDragItem({ type: 'module', moduleId });
  };

  const handleModuleDragOver = (e, targetModuleId) => {
    if (!dragItem || moduleUploadLocked || !alignSettings.dragEnabled) return;
    if (dragItem.type === 'module') {
      if (dragItem.moduleId === targetModuleId) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      const rect = e.currentTarget.getBoundingClientRect();
      const position = e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
      if (
        dropTarget?.type !== 'module' ||
        dropTarget?.moduleId !== targetModuleId ||
        dropTarget?.position !== position
      ) {
        setDropTarget({ type: 'module', moduleId: targetModuleId, position });
      }
      return;
    }
    if (dragItem.type === 'lesson' && dragItem.sourceModuleId !== targetModuleId) {
      if (!alignSettings.allowCrossModule) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (dropTarget?.type !== 'module-empty' || dropTarget?.moduleId !== targetModuleId) {
        setDropTarget({ type: 'module-empty', moduleId: targetModuleId });
      }
    }
  };

  const handleModuleDrop = (e, targetModuleId) => {
    e.preventDefault();
    if (!dragItem || moduleUploadLocked || !alignSettings.dragEnabled || !course?.modules) {
      clearDragState();
      return;
    }

    if (dragItem.type === 'module') {
      const sourceModuleId = dragItem.moduleId;
      if (sourceModuleId !== targetModuleId) {
        const previous = course.modules;
        const sourceIdx = previous.findIndex((m) => m._id === sourceModuleId);
        const targetIdx = previous.findIndex((m) => m._id === targetModuleId);
        if (sourceIdx !== -1 && targetIdx !== -1) {
          const rect = e.currentTarget.getBoundingClientRect();
          const position =
            dropTarget?.type === 'module' && dropTarget?.moduleId === targetModuleId
              ? dropTarget.position
              : e.clientY < rect.top + rect.height / 2
              ? 'before'
              : 'after';
          const next = [...previous];
          const [moved] = next.splice(sourceIdx, 1);
          let insertIdx = next.findIndex((m) => m._id === targetModuleId);
          if (position === 'after') insertIdx += 1;
          next.splice(insertIdx, 0, moved);
          commitModulesOrder(next, previous);
        }
      }
    } else if (
      dragItem.type === 'lesson' &&
      dragItem.sourceModuleId !== targetModuleId &&
      alignSettings.allowCrossModule
    ) {
      handleMoveLessonToModule(dragItem.sourceModuleId, dragItem.lessonId, targetModuleId, null);
    }

    clearDragState();
  };

  const handleLessonDragStart = (e, lessonId, sourceModuleId) => {
    e.stopPropagation();
    if (moduleUploadLocked || !alignSettings.dragEnabled) {
      e.preventDefault();
      return;
    }
    if (e.target?.closest?.('button, a, input, select, textarea')) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', JSON.stringify({ type: 'lesson', lessonId, sourceModuleId }));
    setDragItem({ type: 'lesson', lessonId, sourceModuleId });
  };

  const handleLessonDragOver = (e, targetModuleId, targetLessonId) => {
    if (!dragItem || dragItem.type !== 'lesson' || moduleUploadLocked || !alignSettings.dragEnabled) {
      return;
    }
    if (dragItem.sourceModuleId !== targetModuleId && !alignSettings.allowCrossModule) {
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    if (dragItem.lessonId === targetLessonId) return;
    e.dataTransfer.dropEffect = 'move';
    const rect = e.currentTarget.getBoundingClientRect();
    const position = e.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
    if (
      dropTarget?.type !== 'lesson' ||
      dropTarget?.moduleId !== targetModuleId ||
      dropTarget?.lessonId !== targetLessonId ||
      dropTarget?.position !== position
    ) {
      setDropTarget({
        type: 'lesson',
        moduleId: targetModuleId,
        lessonId: targetLessonId,
        position,
      });
    }
  };

  const handleLessonDrop = (e, targetModuleId, targetLessonId) => {
    e.preventDefault();
    e.stopPropagation();
    if (!dragItem || dragItem.type !== 'lesson' || moduleUploadLocked || !alignSettings.dragEnabled) {
      clearDragState();
      return;
    }
    const { lessonId, sourceModuleId } = dragItem;
    if (lessonId === targetLessonId) {
      clearDragState();
      return;
    }
    if (sourceModuleId !== targetModuleId && !alignSettings.allowCrossModule) {
      clearDragState();
      return;
    }

    const previous = course.modules;
    const rect = e.currentTarget.getBoundingClientRect();
    const position =
      dropTarget?.type === 'lesson' && dropTarget?.lessonId === targetLessonId
        ? dropTarget.position
        : e.clientY < rect.top + rect.height / 2
        ? 'before'
        : 'after';

    let movedLesson = null;
    const stripped = previous.map((mod) => {
      if (mod._id !== sourceModuleId) return mod;
      const remaining = [];
      for (const les of mod.lessons || []) {
        if (les._id === lessonId) {
          movedLesson = { ...les, module: targetModuleId };
        } else {
          remaining.push(les);
        }
      }
      return { ...mod, lessons: remaining };
    });

    if (!movedLesson) {
      clearDragState();
      return;
    }

    const next = stripped.map((mod) => {
      if (mod._id !== targetModuleId) return mod;
      const lessons = [...(mod.lessons || [])];
      let insertIdx = lessons.findIndex((l) => l._id === targetLessonId);
      if (insertIdx === -1) {
        lessons.push(movedLesson);
      } else {
        if (position === 'after') insertIdx += 1;
        lessons.splice(insertIdx, 0, movedLesson);
      }
      return { ...mod, lessons };
    });

    commitModulesOrder(next, previous);
    clearDragState();
  };

  const handleEmptyModuleDragOver = (e, targetModuleId) => {
    if (!dragItem || dragItem.type !== 'lesson' || moduleUploadLocked || !alignSettings.dragEnabled) {
      return;
    }
    if (dragItem.sourceModuleId !== targetModuleId && !alignSettings.allowCrossModule) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    if (dropTarget?.type !== 'module-empty' || dropTarget?.moduleId !== targetModuleId) {
      setDropTarget({ type: 'module-empty', moduleId: targetModuleId });
    }
  };

  const handleEmptyModuleDrop = (e, targetModuleId) => {
    e.preventDefault();
    e.stopPropagation();
    if (!dragItem || dragItem.type !== 'lesson' || moduleUploadLocked || !alignSettings.dragEnabled) {
      clearDragState();
      return;
    }
    if (dragItem.sourceModuleId !== targetModuleId && !alignSettings.allowCrossModule) {
      clearDragState();
      return;
    }
    handleMoveLessonToModule(dragItem.sourceModuleId, dragItem.lessonId, targetModuleId, null);
    clearDragState();
  };

  /* ── Dynamic Between-Module Assessment Placement & Gates ── */
  const formatSlotLabel = (modId) => {
    if (!modId || !course?.modules?.length) return 'Course-Wide';
    const idx = course.modules.findIndex((m) => String(m._id) === String(modId));
    if (idx === -1) return 'Course-Wide';
    if (idx < course.modules.length - 1) return `Between M${idx + 1} & M${idx + 2}`;
    return `After M${idx + 1} (End)`;
  };

  const handleMoveAssessmentToSlot = async (assessmentId, targetModuleId) => {
    const target = assessments.find((a) => String(a._id) === String(assessmentId));
    if (!target) return;
    const normalizedTarget = targetModuleId ? String(targetModuleId) : null;
    const currentMod = target.afterModule ? String(target.afterModule) : null;
    if (currentMod === normalizedTarget) return;

    const targetIdx = normalizedTarget
      ? (course?.modules || []).findIndex((m) => String(m._id) === normalizedTarget)
      : -1;
    const targetMod = targetIdx >= 0 ? course.modules[targetIdx] : null;
    const isLastModule = targetIdx >= 0 && targetIdx === (course?.modules?.length || 0) - 1;
    const nextUnlocks =
      normalizedTarget && !isLastModule ? Boolean(target.unlocksNextModule) : false;

    const previousAssessments = assessments;
    setAssessments((prev) =>
      prev.map((a) =>
        String(a._id) === String(assessmentId)
          ? {
              ...a,
              afterModule: normalizedTarget,
              afterModuleTitle: targetMod ? targetMod.title : null,
              afterModuleOrder: targetMod ? targetMod.order ?? targetIdx + 1 : null,
              unlocksNextModule: nextUnlocks,
            }
          : a
      )
    );

    try {
      await API.put(`/assessments/${assessmentId}`, {
        afterModule: normalizedTarget,
        unlocksNextModule: nextUnlocks,
      });
      toast.success(
        normalizedTarget
          ? `Moved "${target.title}" to ${formatSlotLabel(normalizedTarget)}`
          : `Moved "${target.title}" to Course-Wide`
      );
    } catch (err) {
      setAssessments(previousAssessments);
      toast.error(err.response?.data?.message || 'Failed to update assessment placement.');
    }
  };

  const handleToggleAssessmentGate = async (assessment) => {
    if (!assessment?.afterModule) return;
    const nextGate = !assessment.unlocksNextModule;
    const previousAssessments = assessments;
    setAssessments((prev) =>
      prev.map((a) =>
        String(a._id) === String(assessment._id)
          ? { ...a, unlocksNextModule: nextGate }
          : a
      )
    );
    try {
      await API.put(`/assessments/${assessment._id}`, {
        unlocksNextModule: nextGate,
      });
      toast.success(
        nextGate
          ? `Next module will stay locked until "${assessment.title}" is completed.`
          : `"${assessment.title}" is now optional (does not lock next module).`
      );
    } catch (err) {
      setAssessments(previousAssessments);
      toast.error(err.response?.data?.message || 'Failed to toggle unlock gate.');
    }
  };

  const handleAssessmentDragStart = (e, assessment) => {
    e.stopPropagation();
    if (!alignSettings.dragEnabled) {
      e.preventDefault();
      return;
    }
    if (e.target?.closest?.('button, a, input, select, textarea')) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData(
      'text/plain',
      JSON.stringify({
        type: 'assessment',
        assessmentId: assessment._id,
        sourceModuleId: assessment.afterModule || null,
      })
    );
    setDragItem({
      type: 'assessment',
      assessmentId: assessment._id,
      sourceModuleId: assessment.afterModule || null,
    });
  };

  const handleSlotDragOver = (e, targetModuleId) => {
    if (!dragItem || dragItem.type !== 'assessment' || !alignSettings.dragEnabled) return;
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    const key = targetModuleId || '__unplaced__';
    if (dropTarget?.type !== 'assessment-slot' || dropTarget?.moduleId !== key) {
      setDropTarget({ type: 'assessment-slot', moduleId: key });
    }
  };

  const handleSlotDrop = (e, targetModuleId) => {
    e.preventDefault();
    e.stopPropagation();
    if (!dragItem || dragItem.type !== 'assessment' || !alignSettings.dragEnabled) {
      clearDragState();
      return;
    }
    handleMoveAssessmentToSlot(dragItem.assessmentId, targetModuleId || null);
    clearDragState();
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

      {/* Curriculum Alignment Toolbar & Settings */}
      {course.modules && course.modules.length > 0 && (
        <div id="assessments" className="bg-white rounded-2xl border border-gray-200 shadow-sm p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold text-gray-800">
                <HiOutlineSwitchVertical className="w-4 h-4 text-primary-600" />
                <span>
                  {course.modules.length} {course.modules.length === 1 ? 'Module' : 'Modules'} •{' '}
                  {course.modules.reduce((acc, m) => acc + (m.lessons?.length || 0), 0)} Lectures •{' '}
                  {assessments.length} {assessments.length === 1 ? 'Checkpoint' : 'Checkpoints'}
                </span>
              </span>
              {!moduleUploadLocked && alignSettings.dragEnabled && (
                <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary-50 text-primary-700 font-semibold text-[11px] border border-primary-100">
                  <GripHandle className="w-3 h-3" />
                  <span>Drag handles to reorder modules &amp; lectures</span>
                </span>
              )}
              {savingOrder && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 font-bold text-[11px] border border-blue-200">
                  <HiOutlineRefresh className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving order...</span>
                </span>
              )}
              {hasUnsavedOrder && !savingOrder && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 font-bold text-[11px] border border-amber-200">
                  Unsaved alignment changes
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {hasUnsavedOrder && (
                <>
                  <button
                    type="button"
                    onClick={handleDiscardOrder}
                    disabled={savingOrder}
                    className="px-3 py-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 text-xs font-bold transition disabled:opacity-50"
                  >
                    Discard
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveManualOrder}
                    disabled={savingOrder}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition disabled:opacity-50"
                  >
                    <HiOutlineCheck className="w-4 h-4" />
                    <span>{savingOrder ? 'Saving...' : 'Save Alignment'}</span>
                  </button>
                </>
              )}

              {assessments.some((a) => a.type === 'assignment' && !a.afterModule) && (
                <button
                  type="button"
                  onClick={handleAutoAssignModules}
                  disabled={autoAssigning}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-300 text-xs font-bold transition disabled:opacity-50"
                  title="Automatically place unplaced assignments sequentially across modules"
                >
                  {autoAssigning ? 'Assigning...' : 'Auto-Assign to Modules'}
                </button>
              )}

              <button
                type="button"
                onClick={toggleAllModulesCollapsed}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gray-50 hover:bg-gray-100 text-gray-700 border border-gray-200 text-xs font-semibold transition"
              >
                {allModulesCollapsed ? (
                  <>
                    <HiOutlineChevronDown className="w-3.5 h-3.5" />
                    <span>Expand All</span>
                  </>
                ) : (
                  <>
                    <HiOutlineChevronUp className="w-3.5 h-3.5" />
                    <span>Collapse All</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setAlignPanelOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition ${
                  alignPanelOpen
                    ? 'bg-primary-900 text-white border-primary-900'
                    : 'bg-white hover:bg-primary-50 text-primary-700 border-primary-200'
                }`}
              >
                <HiOutlineAdjustments className="w-4 h-4" />
                <span>Alignment Settings</span>
              </button>
            </div>
          </div>

          {alignPanelOpen && (
            <div className="pt-4 border-t border-gray-100 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {[
                  {
                    key: 'dragEnabled',
                    label: 'Drag & Drop Reordering',
                    desc: 'Move modules & lectures using ⋮⋮ drag handles.',
                  },
                  {
                    key: 'allowCrossModule',
                    label: 'Cross-Module Lecture Move',
                    desc: 'Allow dragging or sending lectures to another module.',
                  },
                  {
                    key: 'showMoveButtons',
                    label: 'Up / Down & Module Arrows',
                    desc: 'Show step arrows and Move-to-module selector.',
                  },
                  {
                    key: 'autoSave',
                    label: 'Auto-Save Order on Drop',
                    desc: 'Off lets you batch edits and click Save Alignment.',
                  },
                  {
                    key: 'compactMode',
                    label: 'Compact Arranging View',
                    desc: 'Tighter lecture rows for faster bulk sorting.',
                  },
                ].map((opt) => {
                  const checked = Boolean(alignSettings[opt.key]);
                  return (
                    <div
                      key={opt.key}
                      onClick={() => toggleAlignSetting(opt.key)}
                      className="flex items-start justify-between gap-3 p-3 rounded-xl border border-gray-200 bg-gray-50/70 hover:bg-gray-50 cursor-pointer transition"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-gray-900">{opt.label}</p>
                        <p className="text-[11px] text-gray-500 mt-0.5 leading-snug">{opt.desc}</p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={checked}
                        aria-label={opt.label}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleAlignSetting(opt.key);
                        }}
                        className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent transition-colors focus:outline-none ${
                          checked ? 'bg-primary-600' : 'bg-gray-300'
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                            checked ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>

              {!moduleUploadLocked && (
                <div className="space-y-3 pt-3 border-t border-gray-100">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                      Quick Alignment Actions
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-gray-600">
                        <span>Apply to:</span>
                        <select
                          aria-label="Sort scope"
                          value={
                            sortScope === 'all' ||
                            course.modules.some((m) => String(m._id) === String(sortScope))
                              ? sortScope
                              : 'all'
                          }
                          onChange={(e) => setSortScope(e.target.value)}
                          className="px-2 py-1 rounded-lg border border-gray-200 bg-white text-[11px] font-bold text-gray-800 outline-none cursor-pointer"
                        >
                          <option value="all">All Modules</option>
                          {course.modules.map((m, idx) => (
                            <option key={m._id} value={m._id}>
                              Module {idx + 1}: {m.title.slice(0, 26)}
                            </option>
                          ))}
                        </select>
                      </label>
                      {lastOrderSnapshot && (
                        <button
                          type="button"
                          onClick={handleUndoLastOrder}
                          disabled={savingOrder}
                          className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-bold transition disabled:opacity-50"
                        >
                          Undo Last Order
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleAutoAssignModules}
                      disabled={autoAssigning || assessments.filter((a) => a.type === 'assignment').length === 0}
                      className="px-3 py-1.5 rounded-lg bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-300 text-xs font-bold transition disabled:opacity-50"
                      title="Automatically distribute assignments sequentially across modules"
                    >
                      {autoAssigning ? 'Assigning...' : 'Auto-Assign to Modules'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSortLessonsByTime('asc')}
                      disabled={savingOrder}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white hover:bg-teal-50 text-teal-700 border border-teal-200 text-xs font-bold transition disabled:opacity-50"
                      title="Sort lectures from oldest upload time to newest"
                    >
                      <HiOutlineClock className="w-3.5 h-3.5" />
                      <span>Time ↑ (Oldest)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSortLessonsByTime('desc')}
                      disabled={savingOrder}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white hover:bg-teal-50 text-teal-700 border border-teal-200 text-xs font-bold transition disabled:opacity-50"
                      title="Sort lectures from newest upload time to oldest"
                    >
                      <HiOutlineClock className="w-3.5 h-3.5" />
                      <span>Time ↓ (Newest)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSortLessonsByDuration('asc')}
                      disabled={savingOrder}
                      className="px-3 py-1.5 rounded-lg bg-white hover:bg-cyan-50 text-cyan-700 border border-cyan-200 text-xs font-bold transition disabled:opacity-50"
                      title="Sort lectures from shortest duration to longest"
                    >
                      Duration ↑ (Shortest)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSortLessonsByDuration('desc')}
                      disabled={savingOrder}
                      className="px-3 py-1.5 rounded-lg bg-white hover:bg-cyan-50 text-cyan-700 border border-cyan-200 text-xs font-bold transition disabled:opacity-50"
                      title="Sort lectures from longest duration to shortest"
                    >
                      Duration ↓ (Longest)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSortLessonsAlpha('asc')}
                      disabled={savingOrder}
                      className="px-3 py-1.5 rounded-lg bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold transition disabled:opacity-50"
                    >
                      Title A → Z
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSortLessonsAlpha('desc')}
                      disabled={savingOrder}
                      className="px-3 py-1.5 rounded-lg bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 text-xs font-bold transition disabled:opacity-50"
                    >
                      Title Z → A
                    </button>
                    <button
                      type="button"
                      onClick={handleGroupLessonsByType}
                      disabled={savingOrder}
                      className="px-3 py-1.5 rounded-lg bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold transition disabled:opacity-50"
                    >
                      Group by Media Type (Video → Doc → Text)
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Modules & Lessons List */}
      <div className="space-y-5">
        {course.modules && course.modules.length > 0 ? (
          course.modules.map((mod, modIdx) => {
            const isCollapsed = Boolean(collapsedModules[mod._id]);
            const isDraggingThisMod = dragItem?.type === 'module' && dragItem?.moduleId === mod._id;
            const isModDropBefore =
              dropTarget?.type === 'module' &&
              dropTarget?.moduleId === mod._id &&
              dropTarget?.position === 'before';
            const isModDropAfter =
              dropTarget?.type === 'module' &&
              dropTarget?.moduleId === mod._id &&
              dropTarget?.position === 'after';
            const isLessonDropOnModule =
              dropTarget?.type === 'module-empty' && dropTarget?.moduleId === mod._id;
            const showCrossDropZone =
              dragItem?.type === 'lesson' &&
              dragItem.sourceModuleId !== mod._id &&
              alignSettings.allowCrossModule &&
              !moduleUploadLocked;

            const isLastMod = modIdx === course.modules.length - 1;
            const validModuleIds = new Set((course.modules || []).map((m) => String(m._id)));
            const slotCheckpoints = assessments.filter((a) => {
              const modRef = a.afterModule ? String(a.afterModule) : '';
              if (modRef === String(mod._id)) return true;
              if (isLastMod && (!modRef || !validModuleIds.has(modRef))) return true;
              return false;
            });
            const isSlotDropActive =
              dropTarget?.type === 'assessment-slot' &&
              dropTarget?.moduleId === String(mod._id);
            const isDraggingAssessment = dragItem?.type === 'assessment';

            return (
              <React.Fragment key={mod._id}>
              <div
                draggable={!moduleUploadLocked && alignSettings.dragEnabled}
                onDragStart={(e) => handleModuleDragStart(e, mod._id)}
                onDragOver={(e) => handleModuleDragOver(e, mod._id)}
                onDrop={(e) => handleModuleDrop(e, mod._id)}
                onDragEnd={clearDragState}
                className={`relative bg-white rounded-2xl border shadow-sm p-6 transition ${
                  isDraggingThisMod
                    ? 'opacity-50 border-primary-400 ring-2 ring-primary-200'
                    : isLessonDropOnModule
                    ? 'border-emerald-400 ring-2 ring-emerald-200 bg-emerald-50/20'
                    : 'border-gray-100'
                } ${isModDropBefore ? 'border-t-4 border-t-blue-600' : ''} ${
                  isModDropAfter ? 'border-b-4 border-b-blue-600' : ''
                }`}
              >
                <div className="flex flex-wrap items-center justify-between pb-4 border-b border-gray-100 mb-4 gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    {!moduleUploadLocked && alignSettings.dragEnabled && (
                      <span
                        className="mt-1 p-1 rounded text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-grab active:cursor-grabbing shrink-0"
                        title="Drag to reorder module"
                      >
                        <GripHandle className="w-4 h-4" />
                      </span>
                    )}
                    <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {modIdx + 1}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-lg font-bold text-gray-800">{mod.title}</h3>
                      {mod.description && !alignSettings.compactMode && (
                        <p className="text-xs text-gray-500 mt-0.5">{mod.description}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {!moduleUploadLocked && alignSettings.showMoveButtons && (
                      <div className="flex items-center border border-gray-200 rounded-lg overflow-hidden bg-white mr-1">
                        <button
                          type="button"
                          disabled={modIdx === 0 || savingOrder}
                          onClick={() => handleMoveModuleStep(modIdx, -1)}
                          className="p-1.5 text-gray-600 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition"
                          title="Move Module Up"
                        >
                          <HiOutlineChevronUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={modIdx === course.modules.length - 1 || savingOrder}
                          onClick={() => handleMoveModuleStep(modIdx, 1)}
                          className="p-1.5 text-gray-600 hover:bg-gray-100 border-l border-gray-200 disabled:opacity-30 disabled:cursor-not-allowed transition"
                          title="Move Module Down"
                        >
                          <HiOutlineChevronDown className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => toggleModuleCollapse(mod._id)}
                      className="px-2.5 py-1.5 rounded-lg bg-gray-50 hover:bg-gray-100 text-gray-600 border border-gray-200 text-xs font-semibold transition"
                      title={isCollapsed ? 'Expand lectures' : 'Collapse lectures'}
                    >
                      {isCollapsed ? `Show (${mod.lessons?.length || 0})` : 'Hide'}
                    </button>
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
                {!isCollapsed && (
                  <div className="space-y-2">
                    {mod.lessons && mod.lessons.length > 0 ? (
                      mod.lessons.map((les, lesIdx) => {
                        const cueCount = Array.isArray(les.transcriptCues) ? les.transcriptCues.length : 0;
                        const mediaSrc = les.contentUrl || les.videoUrl || '';
                        const isDraggingThisLesson =
                          dragItem?.type === 'lesson' && dragItem?.lessonId === les._id;
                        const isLesDropBefore =
                          dropTarget?.type === 'lesson' &&
                          dropTarget?.lessonId === les._id &&
                          dropTarget?.position === 'before';
                        const isLesDropAfter =
                          dropTarget?.type === 'lesson' &&
                          dropTarget?.lessonId === les._id &&
                          dropTarget?.position === 'after';

                        return (
                          <div
                            key={les._id}
                            draggable={!moduleUploadLocked && alignSettings.dragEnabled}
                            onDragStart={(e) => handleLessonDragStart(e, les._id, mod._id)}
                            onDragOver={(e) => handleLessonDragOver(e, mod._id, les._id)}
                            onDrop={(e) => handleLessonDrop(e, mod._id, les._id)}
                            onDragEnd={clearDragState}
                            className={`${
                              alignSettings.compactMode ? 'p-2' : 'p-3'
                            } bg-gray-50 rounded-xl flex flex-wrap items-center justify-between text-xs gap-2 border transition ${
                              isDraggingThisLesson
                                ? 'opacity-40 border-blue-400 ring-1 ring-blue-300'
                                : 'border-transparent hover:border-gray-200'
                            } ${isLesDropBefore ? 'border-t-2 border-t-blue-600 bg-blue-50/40' : ''} ${
                              isLesDropAfter ? 'border-b-2 border-b-blue-600 bg-blue-50/40' : ''
                            }`}
                          >
                            <div className="flex flex-wrap items-center gap-2 min-w-0">
                              {!moduleUploadLocked && alignSettings.dragEnabled && (
                                <span
                                  className="p-0.5 rounded text-gray-400 hover:text-gray-700 cursor-grab active:cursor-grabbing shrink-0"
                                  title="Drag to reorder lecture"
                                >
                                  <GripHandle className="w-3.5 h-3.5" />
                                </span>
                              )}
                              <span className="text-gray-400 font-semibold">{lesIdx + 1}.</span>
                              <span className="font-bold text-gray-800 truncate">{les.title}</span>
                              <span className="px-2 py-0.5 rounded bg-gray-200 text-gray-600 uppercase text-[10px]">
                                {les.contentType}
                              </span>
                              {getLessonDurationMin(les) > 0 && (
                                <span className="px-2 py-0.5 rounded bg-cyan-50 text-cyan-700 border border-cyan-200 font-mono font-semibold text-[10px]">
                                  {getLessonDurationMin(les)}m
                                </span>
                              )}
                              {!alignSettings.compactMode && (
                                <>
                                  {les.createdAt && formatShortTimestamp(les.createdAt) && (
                                    <span
                                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white text-gray-500 border border-gray-200 font-mono text-[10px]"
                                      title={`Uploaded: ${new Date(les.createdAt).toLocaleString()}`}
                                    >
                                      <HiOutlineClock className="w-3 h-3" />
                                      <span>{formatShortTimestamp(les.createdAt)}</span>
                                    </span>
                                  )}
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
                                </>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              {!moduleUploadLocked && alignSettings.showMoveButtons && (
                                <>
                                  <div className="flex items-center border border-gray-200 rounded-lg overflow-hidden bg-white">
                                    <button
                                      type="button"
                                      disabled={lesIdx === 0 || savingOrder}
                                      onClick={() => handleMoveLessonStep(mod._id, lesIdx, -1)}
                                      className="p-1 text-gray-600 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition"
                                      title="Move Lecture Up"
                                    >
                                      <HiOutlineChevronUp className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={lesIdx === mod.lessons.length - 1 || savingOrder}
                                      onClick={() => handleMoveLessonStep(mod._id, lesIdx, 1)}
                                      className="p-1 text-gray-600 hover:bg-gray-100 border-l border-gray-200 disabled:opacity-30 disabled:cursor-not-allowed transition"
                                      title="Move Lecture Down"
                                    >
                                      <HiOutlineChevronDown className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                  {course.modules.length > 1 && alignSettings.allowCrossModule && (
                                    <select
                                      aria-label={`Move ${les.title} to module`}
                                      value=""
                                      disabled={savingOrder}
                                      onChange={(e) => {
                                        if (e.target.value) {
                                          handleMoveLessonToModule(mod._id, les._id, e.target.value, null);
                                        }
                                      }}
                                      className="px-2 py-1 rounded-lg border border-gray-200 bg-white text-[11px] font-semibold text-gray-600 hover:border-primary-300 outline-none cursor-pointer"
                                    >
                                      <option value="">Move to...</option>
                                      {course.modules.map((targetMod, tIdx) =>
                                        targetMod._id !== mod._id ? (
                                          <option key={targetMod._id} value={targetMod._id}>
                                            M{tIdx + 1}: {targetMod.title.slice(0, 22)}
                                          </option>
                                        ) : null
                                      )}
                                    </select>
                                  )}
                                </>
                              )}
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
                      <div
                        onDragOver={(e) => handleEmptyModuleDragOver(e, mod._id)}
                        onDrop={(e) => handleEmptyModuleDrop(e, mod._id)}
                        className={`rounded-xl border-2 border-dashed p-5 text-center text-xs transition ${
                          isLessonDropOnModule
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-800 font-bold'
                            : 'border-gray-200 text-gray-400 italic'
                        }`}
                      >
                        {isLessonDropOnModule
                          ? 'Drop lecture here to move into this module'
                          : 'No lessons in this module yet. Drop a lecture here or click "+ Add Lesson".'}
                      </div>
                    )}

                    {mod.lessons && mod.lessons.length > 0 && showCrossDropZone && (
                      <div
                        onDragOver={(e) => handleEmptyModuleDragOver(e, mod._id)}
                        onDrop={(e) => handleEmptyModuleDrop(e, mod._id)}
                        className={`rounded-xl border-2 border-dashed px-4 py-2.5 text-center text-xs font-semibold transition ${
                          isLessonDropOnModule
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                            : 'border-emerald-200 bg-emerald-50/30 text-emerald-700'
                        }`}
                      >
                        Drop lecture here to move into this module
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Dynamic Between-Module Checkpoint Zone (Assignments, Quizzes & Exams) */}
              <div
                onDragOver={(e) => handleSlotDragOver(e, mod._id)}
                onDrop={(e) => handleSlotDrop(e, mod._id)}
                className={`relative ml-4 sm:ml-6 pl-4 sm:pl-5 border-l-2 border-dashed transition ${
                  isSlotDropActive
                    ? 'border-indigo-500'
                    : slotCheckpoints.length > 0
                    ? 'border-primary-300'
                    : 'border-gray-200'
                }`}
              >
                <div
                  className={`rounded-xl border px-3.5 py-2.5 transition space-y-2.5 ${
                    isSlotDropActive
                      ? 'bg-indigo-50 border-indigo-400 border-dashed ring-2 ring-indigo-200'
                      : slotCheckpoints.length > 0
                      ? 'bg-white border-primary-200/80 shadow-sm'
                      : isDraggingAssessment
                      ? 'bg-indigo-50/40 border-dashed border-indigo-300'
                      : 'bg-gray-50/70 border-dashed border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-gray-600">
                        <HiOutlineClipboardCheck className="w-3.5 h-3.5 text-indigo-500" />
                        {isLastMod
                          ? `After Module ${modIdx + 1} (End of Course)`
                          : `Between Module ${modIdx + 1} & Module ${modIdx + 2}`}
                      </span>
                      {slotCheckpoints.length > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-bold text-[10px]">
                          {slotCheckpoints.length}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openCreateAssessment('assignment', mod._id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[11px] font-bold transition"
                      >
                        <HiOutlinePlus className="w-3 h-3" />
                        <span>Add Assignment</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openCreateAssessment('quiz', mod._id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-[11px] font-bold transition"
                      >
                        <HiOutlinePlus className="w-3 h-3" />
                        <span>Add Quiz</span>
                      </button>
                    </div>
                  </div>

                  {isSlotDropActive && (
                    <div className="rounded-lg bg-indigo-100/80 border border-indigo-300 px-3 py-2 text-center text-xs font-bold text-indigo-800">
                      {isLastMod
                        ? `Drop here to place after Module ${modIdx + 1}`
                        : `Drop here to place between Module ${modIdx + 1} & Module ${modIdx + 2}`}
                    </div>
                  )}

                  {slotCheckpoints.length > 0 && (
                    <div className="space-y-2">
                      {slotCheckpoints.map((cp) => {
                        const isAssign = cp.type === 'assignment';
                        const routePrefix = isAssign ? 'assignment' : 'quiz';
                        const isDraggingThisCp =
                          dragItem?.type === 'assessment' &&
                          String(dragItem?.assessmentId) === String(cp._id);
                        return (
                          <div
                            key={cp._id}
                            draggable={alignSettings.dragEnabled}
                            onDragStart={(e) => handleAssessmentDragStart(e, cp)}
                            onDragEnd={clearDragState}
                            className={`rounded-xl border p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs transition ${
                              isDraggingThisCp
                                ? 'opacity-40 border-indigo-400 ring-1 ring-indigo-300'
                                : isAssign
                                ? 'bg-emerald-50/50 border-emerald-200 hover:border-emerald-300'
                                : cp.type === 'exam'
                                ? 'bg-amber-50/50 border-amber-200 hover:border-amber-300'
                                : 'bg-indigo-50/50 border-indigo-200 hover:border-indigo-300'
                            }`}
                          >
                            <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
                              {alignSettings.dragEnabled && (
                                <span
                                  className="p-0.5 rounded text-gray-400 hover:text-gray-700 cursor-grab active:cursor-grabbing shrink-0"
                                  title="Drag to another module slot"
                                >
                                  <GripHandle className="w-3.5 h-3.5" />
                                </span>
                              )}
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                  isAssign
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : cp.type === 'exam'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-indigo-100 text-indigo-800'
                                }`}
                              >
                                {cp.type}
                              </span>
                              <span className="font-bold text-gray-900 truncate">{cp.title}</span>
                              <span
                                className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                                  cp.isPublished
                                    ? 'bg-white text-emerald-700 border border-emerald-200'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {cp.isPublished ? 'Published' : 'Hidden'}
                              </span>
                              {!cp.afterModule && (
                                <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-gray-200 text-gray-700">
                                  Course-Wide
                                </span>
                              )}
                              <span className="font-mono text-[10px] text-gray-500">
                                {cp.questionCount ?? 0} {isAssign ? 'tasks' : 'qs'} • {cp.totalMarks} pts
                              </span>
                              {!isLastMod && cp.afterModule && (
                                <button
                                  type="button"
                                  onClick={() => handleToggleAssessmentGate(cp)}
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold border transition ${
                                    cp.unlocksNextModule
                                      ? 'bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200'
                                      : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-100'
                                  }`}
                                  title="Toggle whether students must complete this before Module unlocks"
                                >
                                  {cp.unlocksNextModule
                                    ? `🔒 Unlocks Mod ${modIdx + 2}`
                                    : '🔓 Optional'}
                                </button>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              <select
                                aria-label={`Move ${cp.title} to slot`}
                                value={String(cp.afterModule || '')}
                                onChange={(e) => handleMoveAssessmentToSlot(cp._id, e.target.value)}
                                className="px-2 py-1 rounded-lg border border-gray-200 bg-white text-[10px] font-semibold text-gray-700 outline-none cursor-pointer"
                              >
                                {!cp.afterModule && <option value="">Course-Wide (Select slot)</option>}
                                {course.modules.map((mOpt, mOptIdx) => (
                                  <option key={mOpt._id} value={mOpt._id}>
                                    {mOptIdx < course.modules.length - 1
                                      ? `Between M${mOptIdx + 1} & M${mOptIdx + 2}`
                                      : `After M${mOptIdx + 1} (End)`}
                                  </option>
                                ))}
                              </select>
                              <Link
                                to={`/course/${id}/${routePrefix}/${cp._id}`}
                                className="px-2 py-1 rounded-lg bg-white text-teal-700 border border-teal-200 text-[10px] font-bold hover:bg-teal-50"
                              >
                                Preview
                              </Link>
                              <button
                                type="button"
                                onClick={() => setQuestionBankFor(cp)}
                                className="px-2 py-1 rounded-lg bg-white text-indigo-700 border border-indigo-200 text-[10px] font-bold hover:bg-indigo-50"
                              >
                                {isAssign ? 'Tasks' : 'Qs'} (AI)
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditAssessment(cp)}
                                className="px-2 py-1 rounded-lg bg-white text-blue-700 border border-blue-200 text-[10px] font-bold hover:bg-blue-50"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteAssessment(cp._id)}
                                className="p-1 rounded-lg text-rose-500 hover:bg-rose-50"
                                title="Delete"
                              >
                                <HiOutlineTrash className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
              </React.Fragment>
            );
          })
        ) : (
          <div className="bg-white rounded-2xl p-12 text-center border border-gray-100 shadow-sm space-y-4">
            <HiOutlineBookOpen className="w-12 h-12 text-blue-500 mx-auto" />
            <h3 className="text-lg font-bold text-gray-800">Your Course Has No Modules Yet</h3>
            <p className="text-sm text-gray-500">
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

            {assessments.length > 0 && (
              <div className="mt-6 pt-5 border-t border-gray-100 text-left space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  Existing Checkpoints ({assessments.length})
                </p>
                {assessments.map((cp) => {
                  const isAssign = cp.type === 'assignment';
                  const routePrefix = isAssign ? 'assignment' : 'quiz';
                  return (
                    <div
                      key={cp._id}
                      className="rounded-xl border border-gray-200 bg-gray-50 p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="px-2 py-0.5 rounded bg-white border text-[10px] font-bold uppercase">
                          {cp.type}
                        </span>
                        <span className="font-bold text-gray-900 truncate">{cp.title}</span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Link
                          to={`/course/${id}/${routePrefix}/${cp._id}`}
                          className="px-2 py-1 rounded-lg bg-white text-teal-700 border border-teal-200 text-[10px] font-bold"
                        >
                          Preview
                        </Link>
                        <button
                          type="button"
                          onClick={() => setQuestionBankFor(cp)}
                          className="px-2 py-1 rounded-lg bg-white text-indigo-700 border border-indigo-200 text-[10px] font-bold"
                        >
                          {isAssign ? 'Tasks' : 'Qs'} (AI)
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditAssessment(cp)}
                          className="px-2 py-1 rounded-lg bg-white text-blue-700 border border-blue-200 text-[10px] font-bold"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAssessment(cp._id)}
                          className="p-1 rounded-lg text-rose-500 hover:bg-rose-50"
                        >
                          <HiOutlineTrash className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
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
