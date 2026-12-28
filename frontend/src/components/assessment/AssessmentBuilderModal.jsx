/**
 * ============================================================
 * SmartLearn Academy - Unified Assignment & Quiz Builder Modal
 * ============================================================
 * Supports BOTH AI-Assisted Generation AND Full Manual Configuration
 * for Assignments, Quizzes, and Exams inside a single clean studio modal.
 */

import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  HiOutlineSparkles,
  HiOutlinePlus,
  HiOutlineTrash,
  HiOutlineClipboardCheck,
  HiOutlineDocumentText,
  HiOutlineAcademicCap,
  HiOutlineChevronDown,
  HiOutlineChevronUp,
} from 'react-icons/hi';
import API from '../../api/axios';
import Modal from '../common/Modal';
import AIWriterButton from '../common/AIWriterButton';

const ASSESSMENT_TYPES = [
  { id: 'assignment', label: 'Assignment', icon: HiOutlineDocumentText, color: 'emerald' },
  { id: 'quiz', label: 'Quiz', icon: HiOutlineClipboardCheck, color: 'indigo' },
  { id: 'exam', label: 'Exam', icon: HiOutlineAcademicCap, color: 'amber' },
];

const ASSIGNMENT_STYLES = [
  { value: 'written', label: 'Written / Analytical Essay' },
  { value: 'project', label: 'Practical Applied Project' },
  { value: 'case_study', label: 'Case Study Analysis' },
  { value: 'coding', label: 'Coding / Technical Lab' },
  { value: 'research', label: 'Research Review' },
];

const toLocalDateTimeInput = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

const blankManualQuestion = (assessmentType) =>
  assessmentType === 'assignment'
    ? {
        questionText: '',
        type: 'essay',
        options: [],
        correctAnswer: '',
        marks: 15,
        explanation: '',
      }
    : {
        questionText: '',
        type: 'mcq',
        options: [
          { text: '', isCorrect: true },
          { text: '', isCorrect: false },
          { text: '', isCorrect: false },
          { text: '', isCorrect: false },
        ],
        correctAnswer: '',
        marks: 5,
        explanation: '',
      };

const AssessmentBuilderModal = ({
  isOpen,
  onClose,
  course,
  assessment = null,
  defaultType = 'assignment',
  defaultAfterModule = '',
  existingAssessments = [],
  onSaved,
}) => {
  const isEditing = Boolean(assessment?._id);

  const [form, setForm] = useState({
    type: defaultType,
    title: '',
    description: '',
    submissionInstructions: '',
    rubric: '',
    allowFileSubmission: true,
    totalMarks: defaultType === 'assignment' ? 50 : 20,
    passingMarks: defaultType === 'assignment' ? 20 : 8,
    duration: defaultType === 'assignment' ? 0 : 20,
    dueDate: '',
    isPublished: true,
    placementMode: defaultAfterModule ? 'manual' : 'auto',
    afterModule: defaultAfterModule || '',
    unlocksNextModule: defaultType === 'assignment',
  });
  const [aiRecommendedModId, setAiRecommendedModId] = useState('');

  // Inline tasks/questions list used in Create mode (and previewable after AI draft)
  const [items, setItems] = useState([]);

  // AI Assistant state
  const [aiOpen, setAiOpen] = useState(!isEditing);
  const [aiConfig, setAiConfig] = useState({
    lessonId: '',
    topic: '',
    assignmentStyle: 'written',
    count: defaultType === 'assignment' ? 3 : 5,
    difficulty: 'medium',
    customPrompt: '',
  });
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (assessment?._id) {
      const existingMod = assessment.afterModule && typeof assessment.afterModule === 'object'
        ? assessment.afterModule._id
        : assessment.afterModule || '';
      setForm({
        type: assessment.type || 'quiz',
        title: assessment.title || '',
        description: assessment.description || '',
        submissionInstructions: assessment.submissionInstructions || '',
        rubric: assessment.rubric || '',
        allowFileSubmission: assessment.allowFileSubmission !== false,
        totalMarks: assessment.totalMarks ?? 25,
        passingMarks: assessment.passingMarks ?? 10,
        duration: assessment.duration ?? (assessment.type === 'assignment' ? 0 : 20),
        dueDate: toLocalDateTimeInput(assessment.dueDate),
        isPublished: assessment.isPublished !== false,
        placementMode: existingMod ? 'manual' : 'manual',
        afterModule: existingMod ? String(existingMod) : '',
        unlocksNextModule: Boolean(assessment.unlocksNextModule),
      });
      setItems([]);
      setAiOpen(false);
      setAiRecommendedModId('');
    } else {
      const nextType = ['assignment', 'quiz', 'exam'].includes(defaultType) ? defaultType : 'assignment';
      setForm({
        type: nextType,
        title: '',
        description: '',
        submissionInstructions: '',
        rubric: '',
        allowFileSubmission: true,
        totalMarks: nextType === 'assignment' ? 50 : 25,
        passingMarks: nextType === 'assignment' ? 20 : 10,
        duration: nextType === 'assignment' ? 0 : 20,
        dueDate: '',
        isPublished: true,
        placementMode: defaultAfterModule ? 'manual' : 'auto',
        afterModule: defaultAfterModule || '',
        unlocksNextModule: nextType === 'assignment',
      });
      setItems([]);
      setAiOpen(true);
      setAiRecommendedModId('');
      setAiConfig({
        lessonId: '',
        topic: '',
        assignmentStyle: 'written',
        count: nextType === 'assignment' ? 3 : 5,
        difficulty: 'medium',
        customPrompt: '',
      });
    }
  }, [isOpen, assessment, defaultType, defaultAfterModule]);

  const courseModules = course?.modules || [];
  const lessonsList = courseModules.flatMap((m) =>
    (m.lessons || []).map((l) => ({ _id: l._id, moduleId: m._id, label: `${m.title} → ${l.title}` }))
  );

  // Compute smart auto-placement module
  const computeAutoModule = () => {
    if (courseModules.length === 0) return null;
    if (aiRecommendedModId) {
      const found = courseModules.find((m) => String(m._id) === String(aiRecommendedModId));
      if (found) return found;
    }
    if (aiConfig.lessonId) {
      const les = lessonsList.find((l) => String(l._id) === String(aiConfig.lessonId));
      if (les) {
        const found = courseModules.find((m) => String(m._id) === String(les.moduleId));
        if (found) return found;
      }
    }
    const usedModIds = new Set(
      (existingAssessments || [])
        .filter((a) => a.type === 'assignment' && a.afterModule)
        .map((a) => String(typeof a.afterModule === 'object' ? a.afterModule._id : a.afterModule))
    );
    return courseModules.find((m) => !usedModIds.has(String(m._id))) || courseModules[courseModules.length - 1];
  };

  const autoModule = computeAutoModule();
  const effectiveAfterModule = form.placementMode === 'auto' ? (autoModule?._id || '') : form.afterModule;

  const isAssignment = form.type === 'assignment';

  const handleTypeChange = (nextType) => {
    setForm((prev) => ({
      ...prev,
      type: nextType,
      duration: nextType === 'assignment' ? 0 : prev.duration > 0 ? prev.duration : 20,
    }));
    setAiConfig((prev) => ({
      ...prev,
      count: nextType === 'assignment' ? 3 : 5,
    }));
  };

  const handleDraftWithAI = async () => {
    if (generating) return;
    try {
      setGenerating(true);
      if (isAssignment) {
        const { data } = await API.post('/ai/generate-assignment', {
          courseId: course?._id,
          lessonId: aiConfig.lessonId || undefined,
          topic: aiConfig.topic.trim(),
          assignmentStyle: aiConfig.assignmentStyle,
          taskCount: Number(aiConfig.count) || 3,
          difficulty: aiConfig.difficulty,
          totalMarks: Number(form.totalMarks) || 50,
          customPrompt: aiConfig.customPrompt.trim(),
        });
        const draft = data?.assignmentDraft || {};
        const generatedTasks = Array.isArray(draft.tasks) ? draft.tasks : [];
        const sumMarks = generatedTasks.reduce((s, t) => s + Number(t.marks || 10), 0);
        if (data?.recommendedModuleId) {
          setAiRecommendedModId(String(data.recommendedModuleId));
        }

        setForm((prev) => ({
          ...prev,
          title: draft.title || prev.title,
          description: draft.description || prev.description,
          submissionInstructions: draft.submissionInstructions || prev.submissionInstructions,
          rubric: draft.rubric || prev.rubric,
          totalMarks: sumMarks > 0 ? sumMarks : prev.totalMarks,
          passingMarks: sumMarks > 0 ? Math.round(sumMarks * 0.4) : prev.passingMarks,
        }));
        if (!isEditing && generatedTasks.length > 0) {
          setItems(generatedTasks);
        }
        toast.success(
          data?.meta?.usedFallback
            ? 'AI drafted assignment (offline template) — review & customize below!'
            : 'AI drafted full assignment, rubric & tasks!'
        );
      } else {
        const { data } = await API.post('/ai/generate-quiz', {
          courseId: course?._id,
          lessonId: aiConfig.lessonId || undefined,
          topic: aiConfig.topic.trim(),
          customPrompt: aiConfig.customPrompt.trim(),
          count: Number(aiConfig.count) || 5,
          difficulty: aiConfig.difficulty,
        });
        const generated = Array.isArray(data?.questions) ? data.questions : [];
        const sumMarks = generated.reduce((s, q) => s + Number(q.marks || 2), 0);
        setForm((prev) => ({
          ...prev,
          title:
            prev.title ||
            `${form.type === 'exam' ? 'Exam' : 'Quiz'}: ${aiConfig.topic.trim() || course?.title || 'Practice'}`,
          totalMarks: !isEditing && sumMarks > 0 ? sumMarks : prev.totalMarks,
          passingMarks: !isEditing && sumMarks > 0 ? Math.round(sumMarks * 0.4) : prev.passingMarks,
        }));
        if (!isEditing && generated.length > 0) {
          setItems(generated);
        }
        toast.success(
          data?.meta?.usedFallback
            ? `Generated ${generated.length} questions (offline template) — review below!`
            : `AI generated ${generated.length} questions ready for review!`
        );
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'AI generation failed. Try adding a topic or note.');
    } finally {
      setGenerating(false);
    }
  };

  const updateItem = (idx, patch) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };

  const updateItemOption = (idx, optIdx, patch) => {
    setItems((prev) =>
      prev.map((it, i) => {
        if (i !== idx) return it;
        const nextOpts = (it.options || []).map((o, j) =>
          j === optIdx ? { ...o, ...patch } : patch.isCorrect ? { ...o, isCorrect: false } : o
        );
        return { ...it, options: nextOpts };
      })
    );
  };

  const removeItem = (idx) => {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const addManualItem = () => {
    setItems((prev) => [...prev, blankManualQuestion(form.type)]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      toast.error('Title is required.');
      return;
    }

    try {
      setSaving(true);
      const basePayload = {
        title: form.title.trim(),
        description: form.description,
        type: form.type,
        totalMarks: Number(form.totalMarks) || (isAssignment ? 50 : 25),
        passingMarks: Number(form.passingMarks) || 0,
        duration: Number(form.duration) || 0,
        dueDate: form.dueDate ? new Date(form.dueDate).toISOString() : null,
        isPublished: Boolean(form.isPublished),
        rubric: isAssignment ? form.rubric : '',
        submissionInstructions: isAssignment ? form.submissionInstructions : '',
        allowFileSubmission: isAssignment ? Boolean(form.allowFileSubmission) : false,
        afterModule: effectiveAfterModule || null,
        unlocksNextModule: Boolean(effectiveAfterModule) ? Boolean(form.unlocksNextModule) : false,
      };

      if (isEditing) {
        await API.put(`/assessments/${assessment._id}`, basePayload);
        toast.success(`${isAssignment ? 'Assignment' : 'Assessment'} updated!`);
      } else {
        const cleanItems = items.filter((it) => String(it.questionText || '').trim().length > 0);
        const { data } = await API.post('/assessments', {
          course: course._id,
          ...basePayload,
          questions: cleanItems,
        });
        toast.success(data?.message || 'Created successfully!');
      }

      onSaved?.();
      onClose?.();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save assessment.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        isEditing
          ? `Edit ${isAssignment ? 'Assignment' : form.type === 'exam' ? 'Exam' : 'Quiz'}`
          : 'Create Assignment, Quiz or Exam (AI & Manual)'
      }
      maxWidth="max-w-3xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Type Selector */}
        <div className="grid grid-cols-3 gap-2">
          {ASSESSMENT_TYPES.map((t) => {
            const Icon = t.icon;
            const active = form.type === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleTypeChange(t.id)}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs font-bold transition ${
                  active
                    ? 'bg-primary-900 text-white border-primary-900 shadow-sm'
                    : 'bg-surface-canvas text-dark-700 border-surface-border hover:bg-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* AI Assistant Panel */}
        <div className="rounded-xl border border-indigo-200 bg-gradient-to-br from-indigo-50/80 via-violet-50/60 to-white overflow-hidden">
          <button
            type="button"
            onClick={() => setAiOpen((o) => !o)}
            className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left"
          >
            <span className="inline-flex items-center gap-2 text-xs font-bold text-indigo-900">
              <HiOutlineSparkles className="w-4 h-4 text-indigo-600" />
              {isAssignment
                ? 'AI Assignment Assistant — Auto-draft instructions, rubric & tasks'
                : 'AI Quiz Assistant — Auto-generate MCQs & answer keys'}
            </span>
            {aiOpen ? (
              <HiOutlineChevronUp className="w-4 h-4 text-indigo-700" />
            ) : (
              <HiOutlineChevronDown className="w-4 h-4 text-indigo-700" />
            )}
          </button>

          {aiOpen && (
            <div className="px-4 pb-4 space-y-3 border-t border-indigo-100 pt-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-[11px] font-bold text-indigo-900 uppercase">Source Lesson</span>
                  <select
                    value={aiConfig.lessonId}
                    onChange={(e) => setAiConfig({ ...aiConfig, lessonId: e.target.value })}
                    className="input-field text-xs mt-1 bg-white"
                  >
                    <option value="">Entire Course (notes &amp; transcripts)</option>
                    {lessonsList.map((l) => (
                      <option key={l._id} value={l._id}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="text-[11px] font-bold text-indigo-900 uppercase">
                    Topic / Focus {lessonsList.length === 0 ? '*' : '(optional)'}
                  </span>
                  <input
                    type="text"
                    value={aiConfig.topic}
                    onChange={(e) => setAiConfig({ ...aiConfig, topic: e.target.value })}
                    placeholder={
                      isAssignment
                        ? 'e.g. REST API Security Design'
                        : 'e.g. React Hooks & State'
                    }
                    className="input-field text-xs mt-1 bg-white"
                  />
                </label>

                {isAssignment && (
                  <label className="block">
                    <span className="text-[11px] font-bold text-indigo-900 uppercase">Assignment Style</span>
                    <select
                      value={aiConfig.assignmentStyle}
                      onChange={(e) => setAiConfig({ ...aiConfig, assignmentStyle: e.target.value })}
                      className="input-field text-xs mt-1 bg-white"
                    >
                      {ASSIGNMENT_STYLES.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-[11px] font-bold text-indigo-900 uppercase">
                      {isAssignment ? 'Tasks' : 'Questions'}
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={isAssignment ? 10 : 20}
                      value={aiConfig.count}
                      onChange={(e) => setAiConfig({ ...aiConfig, count: e.target.value })}
                      className="input-field text-xs mt-1 bg-white"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] font-bold text-indigo-900 uppercase">Difficulty</span>
                    <select
                      value={aiConfig.difficulty}
                      onChange={(e) => setAiConfig({ ...aiConfig, difficulty: e.target.value })}
                      className="input-field text-xs mt-1 bg-white"
                    >
                      <option value="easy">Easy</option>
                      <option value="medium">Medium</option>
                      <option value="hard">Hard</option>
                    </select>
                  </label>
                </div>
              </div>

              <label className="block">
                <span className="text-[11px] font-bold text-indigo-900 uppercase">
                  Extra AI Instructions (optional)
                </span>
                <input
                  type="text"
                  value={aiConfig.customPrompt}
                  onChange={(e) => setAiConfig({ ...aiConfig, customPrompt: e.target.value })}
                  placeholder={
                    isAssignment
                      ? 'e.g. Include a GitHub deliverable and focus on real-world edge cases'
                      : 'e.g. Focus on conceptual understanding rather than trivia'
                  }
                  className="input-field text-xs mt-1 bg-white"
                />
              </label>

              <button
                type="button"
                disabled={generating}
                onClick={handleDraftWithAI}
                className="w-full py-2 px-4 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white text-xs font-bold inline-flex items-center justify-center gap-2 shadow-sm transition disabled:opacity-60"
              >
                <HiOutlineSparkles className={`w-4 h-4 ${generating ? 'animate-spin' : ''}`} />
                <span>
                  {generating
                    ? `Drafting ${isAssignment ? 'Assignment' : 'Questions'} with AI...`
                    : `Draft ${isAssignment ? 'Assignment, Rubric & Tasks' : 'Quiz Questions'} with AI`}
                </span>
              </button>
            </div>
          )}
        </div>

        {/* Manual Configuration Fields */}
        <div className="space-y-3">
          <label className="block">
            <span className="text-xs font-bold text-dark-700 uppercase">Title *</span>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder={
                isAssignment
                  ? 'e.g. Assignment 1: Designing a Scalable REST API'
                  : 'e.g. Module 2 Knowledge Check Quiz'
              }
              className="input-field text-sm mt-1"
            />
          </label>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="block">
              <span className="text-[11px] font-bold text-dark-700 uppercase">Total Marks</span>
              <input
                type="number"
                min={1}
                value={form.totalMarks}
                onChange={(e) => setForm({ ...form, totalMarks: e.target.value })}
                className="input-field text-sm mt-1 font-mono"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-bold text-dark-700 uppercase">Passing Marks</span>
              <input
                type="number"
                min={0}
                value={form.passingMarks}
                onChange={(e) => setForm({ ...form, passingMarks: e.target.value })}
                className="input-field text-sm mt-1 font-mono"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-bold text-dark-700 uppercase">
                Duration (m)
              </span>
              <input
                type="number"
                min={0}
                value={form.duration}
                onChange={(e) => setForm({ ...form, duration: e.target.value })}
                placeholder="0 = untimed"
                className="input-field text-sm mt-1 font-mono"
              />
            </label>
            <label className="block">
              <span className="text-[11px] font-bold text-dark-700 uppercase">Due Date</span>
              <input
                type="datetime-local"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className="input-field text-xs mt-1"
              />
            </label>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-xs font-bold text-dark-700 uppercase">
                {isAssignment ? 'Assignment Instructions / Description' : 'Quiz Description'}
              </span>
              <AIWriterButton
                size="xs"
                value={form.description}
                onChange={(text) => setForm({ ...form, description: text })}
                fieldType="lesson_summary"
                fieldLabel="Instructions"
                context={{ title: form.title, courseTitle: course?.title }}
              />
            </div>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder={
                isAssignment
                  ? 'Describe the assignment objectives, background, and expectations...'
                  : 'Optional instructions shown before students start...'
              }
              className="input-field text-xs"
            />
          </div>

          {isAssignment && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[11px] font-bold text-dark-700 uppercase">Submission Guidelines</span>
                  <AIWriterButton
                    size="xs"
                    value={form.submissionInstructions}
                    onChange={(text) => setForm({ ...form, submissionInstructions: text })}
                    fieldType="general"
                    fieldLabel="Submission Guidelines"
                    context={{ title: form.title }}
                  />
                </div>
                <textarea
                  rows={2}
                  value={form.submissionInstructions}
                  onChange={(e) => setForm({ ...form, submissionInstructions: e.target.value })}
                  placeholder="File format, GitHub link, or word count expectations..."
                  className="input-field text-xs"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[11px] font-bold text-dark-700 uppercase">Grading Rubric</span>
                  <AIWriterButton
                    size="xs"
                    value={form.rubric}
                    onChange={(text) => setForm({ ...form, rubric: text })}
                    fieldType="general"
                    fieldLabel="Grading Rubric"
                    context={{ title: form.title, totalMarks: form.totalMarks }}
                  />
                </div>
                <textarea
                  rows={2}
                  value={form.rubric}
                  onChange={(e) => setForm({ ...form, rubric: e.target.value })}
                  placeholder="e.g. Accuracy 40%, Depth 35%, Clarity 25%"
                  className="input-field text-xs"
                />
              </div>
            </div>
          )}

          {/* Module Placement & Next-Module Unlock Control */}
          {courseModules.length > 0 && (
            <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/50 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-900">
                  Module Placement &amp; Next-Module Unlock Gate
                </span>
                <div className="inline-flex rounded-lg border border-emerald-200 bg-white p-0.5 text-[10px] font-bold">
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, placementMode: 'auto' }))}
                    className={`px-2.5 py-1 rounded-md transition ${
                      form.placementMode === 'auto' ? 'bg-emerald-600 text-white' : 'text-dark-600'
                    }`}
                  >
                    Auto (Smart)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((p) => ({
                        ...p,
                        placementMode: 'manual',
                        afterModule: p.afterModule || autoModule?._id || '',
                      }))
                    }
                    className={`px-2.5 py-1 rounded-md transition ${
                      form.placementMode === 'manual' ? 'bg-emerald-600 text-white' : 'text-dark-600'
                    }`}
                  >
                    Manual
                  </button>
                </div>
              </div>

              {form.placementMode === 'auto' ? (
                <p className="text-xs text-emerald-900">
                  Automatically placed after{' '}
                  <strong>
                    Module {courseModules.findIndex((m) => String(m._id) === String(autoModule?._id)) + 1}:{' '}
                    {autoModule?.title || '—'}
                  </strong>
                  {aiRecommendedModId ? ' (AI recommended)' : aiConfig.lessonId ? ' (matched to selected lesson)' : ' (first open module)'}.
                </p>
              ) : (
                <select
                  value={form.afterModule}
                  onChange={(e) => setForm((p) => ({ ...p, afterModule: e.target.value }))}
                  className="input-field text-xs bg-white"
                >
                  <option value="">Course-wide (no module link)</option>
                  {courseModules.map((m, idx) => (
                    <option key={m._id} value={m._id}>
                      {idx < courseModules.length - 1
                        ? `Between Module ${idx + 1} & Module ${idx + 2} (After: ${m.title})`
                        : `After Module ${idx + 1}: ${m.title} (End of course)`}
                    </option>
                  ))}
                </select>
              )}

              {effectiveAfterModule && (
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-950 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(form.unlocksNextModule)}
                    onChange={(e) => setForm((p) => ({ ...p, unlocksNextModule: e.target.checked }))}
                    className="rounded border-emerald-400 text-emerald-600"
                  />
                  <span>
                    Lock next module until student completes this {isAssignment ? 'assignment' : form.type}
                  </span>
                </label>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-5 text-xs font-semibold text-dark-700">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isPublished}
                onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
                className="rounded border-gray-300 text-primary-600"
              />
              <span>Publish immediately to enrolled students</span>
            </label>
            {isAssignment && (
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.allowFileSubmission}
                  onChange={(e) => setForm({ ...form, allowFileSubmission: e.target.checked })}
                  className="rounded border-gray-300 text-primary-600"
                />
                <span>Allow file / project URL link submission</span>
              </label>
            )}
          </div>
        </div>

        {/* Inline Tasks / Questions Builder (Create mode) */}
        {!isEditing && (
          <div className="border-t border-surface-border pt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-dark-800">
                {isAssignment ? `Assignment Tasks (${items.length})` : `Quiz Questions (${items.length})`}
              </h4>
              <button
                type="button"
                onClick={addManualItem}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-surface-border bg-surface-canvas hover:bg-primary-50 text-xs font-bold text-primary-700"
              >
                <HiOutlinePlus className="w-3.5 h-3.5" />
                Add Manual {isAssignment ? 'Task' : 'Question'}
              </button>
            </div>

            {items.length > 0 ? (
              <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                {items.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-surface-canvas border border-surface-border space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-dark-800">
                        {isAssignment ? `Task ${idx + 1}` : `Question ${idx + 1}`}
                      </span>
                      <div className="flex items-center gap-2">
                        <select
                          value={item.type}
                          onChange={(e) => updateItem(idx, { type: e.target.value })}
                          className="px-2 py-1 rounded border border-surface-border bg-white text-[11px]"
                        >
                          <option value="essay">Essay</option>
                          <option value="shortanswer">Short answer</option>
                          <option value="mcq">MCQ</option>
                          <option value="truefalse">True/False</option>
                        </select>
                        <input
                          type="number"
                          min={1}
                          value={item.marks}
                          onChange={(e) => updateItem(idx, { marks: Number(e.target.value) || 1 })}
                          className="w-14 px-2 py-1 rounded border border-surface-border bg-white text-[11px] font-mono"
                          title="Marks"
                        />
                        <button
                          type="button"
                          onClick={() => removeItem(idx)}
                          className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                        >
                          <HiOutlineTrash className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <textarea
                      rows={2}
                      value={item.questionText}
                      onChange={(e) => updateItem(idx, { questionText: e.target.value })}
                      placeholder={isAssignment ? 'Describe the task prompt...' : 'Question text...'}
                      className="input-field text-xs bg-white"
                    />

                    {item.type === 'mcq' && Array.isArray(item.options) && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {item.options.map((opt, optIdx) => (
                          <div key={optIdx} className="flex items-center gap-1.5">
                            <input
                              type="radio"
                              name={`inline-correct-${idx}`}
                              checked={Boolean(opt.isCorrect)}
                              onChange={() => updateItemOption(idx, optIdx, { isCorrect: true })}
                            />
                            <input
                              type="text"
                              value={opt.text}
                              onChange={(e) => updateItemOption(idx, optIdx, { text: e.target.value })}
                              placeholder={`Option ${String.fromCharCode(65 + optIdx)}`}
                              className="flex-1 px-2 py-1 rounded border border-surface-border bg-white text-[11px]"
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    <input
                      type="text"
                      value={item.explanation || ''}
                      onChange={(e) => updateItem(idx, { explanation: e.target.value })}
                      placeholder={
                        isAssignment
                          ? 'Model answer / marking guide (for grader & AI Grader)...'
                          : 'Answer explanation (optional)...'
                      }
                      className="w-full px-2.5 py-1 rounded border border-surface-border bg-white text-[11px]"
                    />
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-dark-500 italic">
                Use "Draft with AI" above to auto-populate {isAssignment ? 'tasks' : 'questions'}, or click "+ Add Manual {isAssignment ? 'Task' : 'Question'}". You can also add/edit them later via the Questions button.
              </p>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t border-surface-border">
          <button type="button" onClick={onClose} className="btn-outline text-xs py-2">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="btn-primary text-xs py-2 px-5">
            {saving
              ? 'Saving...'
              : isEditing
              ? 'Save Changes'
              : `Create ${isAssignment ? 'Assignment' : form.type === 'exam' ? 'Exam' : 'Quiz'}`}
          </button>
        </div>
      </form>
    </Modal>
  );
};

export default AssessmentBuilderModal;
