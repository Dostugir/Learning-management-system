/**
 * SmartLearn LMS - Manual question authoring for an assessment
 * Add, edit, reorder and delete MCQ, true/false, short-answer and essay
 * questions. Objective questions are auto-graded; written ones go to the
 * instructor grading queue (model answer is shown to the grader and AI).
 */
import React, { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { HiOutlineTrash, HiOutlinePencil, HiOutlinePlus, HiOutlineArrowUp, HiOutlineArrowDown, HiOutlineSparkles } from 'react-icons/hi';
import API from '../../api/axios';
import Modal from '../common/Modal';
import AIWriterButton from '../common/AIWriterButton';

const TYPES = [
  { id: 'mcq', label: 'Multiple choice' },
  { id: 'truefalse', label: 'True / false' },
  { id: 'shortanswer', label: 'Short answer' },
  { id: 'essay', label: 'Essay' },
];

const blank = () => ({
  questionText: '',
  type: 'mcq',
  options: [
    { text: '', isCorrect: true },
    { text: '', isCorrect: false },
    { text: '', isCorrect: false },
    { text: '', isCorrect: false },
  ],
  correctAnswer: 'true',
  marks: 5,
  explanation: '',
});

const QuestionBankModal = ({ assessment, onClose }) => {
  const [questions, setQuestions] = useState([]);
  const [form, setForm] = useState(blank());
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [aiTopic, setAiTopic] = useState('');
  const [aiCount, setAiCount] = useState(assessment?.type === 'assignment' ? 2 : 3);
  const [generatingAi, setGeneratingAi] = useState(false);

  const load = useCallback(async () => {
    if (!assessment?._id) return;
    try {
      const { data } = await API.get(`/assessments/${assessment._id}`);
      setQuestions(data.assessment?.questions || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load questions.');
    }
  }, [assessment?._id]);

  useEffect(() => {
    load();
    setForm(blank());
    setEditingId(null);
  }, [load]);

  const totalMarks = questions.reduce((s, q) => s + Number(q.marks || 0), 0);

  const startEdit = (q) => {
    setEditingId(q._id);
    setForm({
      questionText: q.questionText || '',
      type: q.type || 'mcq',
      options:
        q.type === 'mcq' && Array.isArray(q.options) && q.options.length
          ? q.options.map((o) => ({ text: o.text || '', isCorrect: Boolean(o.isCorrect) }))
          : blank().options,
      correctAnswer: q.correctAnswer || 'true',
      marks: q.marks || 5,
      explanation: q.explanation || '',
    });
  };

  const payload = () => {
    const base = {
      questionText: form.questionText.trim(),
      type: form.type,
      marks: Number(form.marks) || 1,
      explanation: form.explanation,
    };
    if (form.type === 'mcq') base.options = form.options.filter((o) => o.text.trim()).map((o) => ({ text: o.text.trim(), isCorrect: o.isCorrect }));
    else base.options = [];
    base.correctAnswer = form.type === 'truefalse' ? form.correctAnswer : '';
    return base;
  };

  const save = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      if (editingId) {
        await API.put(`/assessments/questions/${editingId}`, payload());
        toast.success('Question updated.');
      } else {
        await API.post(`/assessments/${assessment._id}/questions`, payload());
        toast.success('Question added.');
      }
      setForm(blank());
      setEditingId(null);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not save the question.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (q) => {
    if (!window.confirm('Delete this question?')) return;
    try {
      await API.delete(`/assessments/questions/${q._id}`);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed.');
    }
  };

  const move = async (idx, dir) => {
    const a = questions[idx];
    const b = questions[idx + dir];
    if (!a || !b) return;
    try {
      await Promise.all([
        API.put(`/assessments/questions/${a._id}`, { order: b.order ?? idx + dir + 1 }),
        API.put(`/assessments/questions/${b._id}`, { order: a.order ?? idx + 1 }),
      ]);
      load();
    } catch (err) {
      toast.error('Reorder failed.');
    }
  };

  const setOption = (i, patch) =>
    setForm((f) => ({
      ...f,
      options: f.options.map((o, j) => (j === i ? { ...o, ...patch } : patch.isCorrect ? { ...o, isCorrect: false } : o)),
    }));

  const isAssignment = assessment?.type === 'assignment';

  const handleGenerateMore = async () => {
    if (!assessment?._id || generatingAi) return;
    try {
      setGeneratingAi(true);
      if (isAssignment) {
        const { data } = await API.post('/ai/generate-assignment', {
          assessmentId: assessment._id,
          topic: aiTopic.trim() || assessment.title,
          taskCount: Number(aiCount) || 2,
          totalMarks: Number(assessment.totalMarks) || 30,
        });
        toast.success(`Added ${data?.savedQuestions?.length || 0} AI-generated task(s)!`);
      } else {
        const { data } = await API.post('/ai/generate-quiz', {
          assessmentId: assessment._id,
          topic: aiTopic.trim() || assessment.title,
          count: Number(aiCount) || 3,
        });
        toast.success(`Added ${data?.savedCount || data?.questions?.length || 0} AI-generated question(s)!`);
      }
      setAiTopic('');
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'AI generation failed.');
    } finally {
      setGeneratingAi(false);
    }
  };

  return (
    <Modal isOpen={Boolean(assessment)} onClose={onClose} title={`${isAssignment ? 'Tasks' : 'Questions'} · ${assessment?.title || ''}`} maxWidth="max-w-3xl">
      <div className="space-y-4">
        {/* Inline AI Generator Bar */}
        <div className="p-3 rounded-xl border border-indigo-200 bg-indigo-50/70 flex flex-wrap items-center gap-2">
          <HiOutlineSparkles className="w-4 h-4 text-indigo-600 shrink-0" />
          <input
            type="text"
            value={aiTopic}
            onChange={(e) => setAiTopic(e.target.value)}
            placeholder={`Optional topic to generate more ${isAssignment ? 'tasks' : 'questions'}...`}
            className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg border border-indigo-200 bg-white text-xs outline-none"
          />
          <input
            type="number"
            min={1}
            max={10}
            value={aiCount}
            onChange={(e) => setAiCount(e.target.value)}
            className="w-14 px-2 py-1.5 rounded-lg border border-indigo-200 bg-white text-xs font-mono"
            title="Count"
          />
          <button
            type="button"
            disabled={generatingAi}
            onClick={handleGenerateMore}
            className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold whitespace-nowrap disabled:opacity-60"
          >
            {generatingAi ? 'Generating...' : `Generate with AI`}
          </button>
        </div>

        <div className="flex items-center justify-between text-xs text-gray-600">
          <span>
            {questions.length} question(s) · <b>{totalMarks}</b> marks in total
            {assessment?.totalMarks && totalMarks !== Number(assessment.totalMarks) && (
              <span className="text-amber-700"> (assessment is set to {assessment.totalMarks})</span>
            )}
          </span>
        </div>

        <div className="divide-y divide-gray-100 max-h-64 overflow-y-auto border border-gray-100 rounded-xl">
          {questions.map((q, i) => (
            <div key={q._id} className={`p-3 text-xs flex items-start justify-between gap-3 ${editingId === q._id ? 'bg-blue-50' : ''}`}>
              <div className="min-w-0">
                <p className="font-bold text-gray-900">
                  {i + 1}. {q.questionText}
                </p>
                <p className="text-gray-500 uppercase text-[10px] mt-0.5">
                  {q.type} · {q.marks} marks
                  {q.type === 'mcq' && ` · correct: ${(q.options || []).find((o) => o.isCorrect)?.text || '—'}`}
                  {q.type === 'truefalse' && ` · answer: ${q.correctAnswer}`}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="p-1 rounded hover:bg-gray-100 disabled:opacity-30" aria-label="Move up">
                  <HiOutlineArrowUp className="w-3.5 h-3.5" />
                </button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === questions.length - 1} className="p-1 rounded hover:bg-gray-100 disabled:opacity-30" aria-label="Move down">
                  <HiOutlineArrowDown className="w-3.5 h-3.5" />
                </button>
                <button type="button" onClick={() => startEdit(q)} className="p-1 rounded hover:bg-gray-100" aria-label="Edit">
                  <HiOutlinePencil className="w-3.5 h-3.5" />
                </button>
                <button type="button" onClick={() => remove(q)} className="p-1 rounded text-rose-600 hover:bg-rose-50" aria-label="Delete">
                  <HiOutlineTrash className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
          {questions.length === 0 && <p className="p-6 text-center text-xs text-gray-400">No questions yet — add the first one below.</p>}
        </div>

        <form onSubmit={save} className="space-y-3 p-4 rounded-xl bg-gray-50 border border-gray-200">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase text-gray-700">{editingId ? 'Edit question' : 'Add a question'}</p>
            <AIWriterButton
              size="xs"
              value={form.questionText}
              onChange={(text) => setForm({ ...form, questionText: text })}
              fieldType="general"
              fieldLabel="Question Prompt"
              context={{ title: assessment?.title, type: form.type }}
            />
          </div>
          <textarea
            required
            rows={2}
            className="input-field text-sm"
            placeholder="Question text"
            value={form.questionText}
            onChange={(e) => setForm({ ...form, questionText: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-3">
            <select className="input-field text-sm" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              {TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-2 text-xs">
              <span className="font-bold text-gray-700">Marks</span>
              <input type="number" min={1} max={100} className="input-field text-sm" value={form.marks} onChange={(e) => setForm({ ...form, marks: e.target.value })} />
            </label>
          </div>

          {form.type === 'mcq' && (
            <div className="space-y-2">
              {form.options.map((o, i) => (
                <div key={i} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="correct"
                    checked={o.isCorrect}
                    onChange={() => setOption(i, { isCorrect: true })}
                    aria-label={`Option ${i + 1} is correct`}
                  />
                  <input
                    className="input-field text-sm"
                    placeholder={`Option ${String.fromCharCode(65 + i)}`}
                    value={o.text}
                    onChange={(e) => setOption(i, { text: e.target.value })}
                  />
                  {form.options.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, options: f.options.filter((_, j) => j !== i) }))}
                      className="text-rose-600 p-1"
                      aria-label="Remove option"
                    >
                      <HiOutlineTrash className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
              {form.options.length < 6 && (
                <button
                  type="button"
                  onClick={() => setForm((f) => ({ ...f, options: [...f.options, { text: '', isCorrect: false }] }))}
                  className="text-xs font-bold text-primary-700 inline-flex items-center gap-1"
                >
                  <HiOutlinePlus className="w-3.5 h-3.5" /> Add option
                </button>
              )}
              <p className="text-[11px] text-gray-500">Select the radio button next to the correct answer.</p>
            </div>
          )}

          {form.type === 'truefalse' && (
            <select className="input-field text-sm" value={form.correctAnswer} onChange={(e) => setForm({ ...form, correctAnswer: e.target.value })}>
              <option value="true">Correct answer: True</option>
              <option value="false">Correct answer: False</option>
            </select>
          )}

          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-gray-600 uppercase">
                {form.type === 'mcq' || form.type === 'truefalse' ? 'Explanation' : 'Model Answer / Marking Guide'}
              </span>
              <AIWriterButton
                size="xs"
                value={form.explanation}
                onChange={(text) => setForm({ ...form, explanation: text })}
                fieldType="grading_feedback"
                fieldLabel="Marking Guide"
                context={{ title: form.questionText }}
              />
            </div>
            <textarea
              rows={2}
              className="input-field text-sm"
              placeholder={
                form.type === 'mcq' || form.type === 'truefalse'
                  ? 'Explanation shown after grading (optional)'
                  : 'Model answer / marking guide (shown to the grader and the AI grader)'
              }
              value={form.explanation}
              onChange={(e) => setForm({ ...form, explanation: e.target.value })}
            />
          </div>

          <div className="flex gap-2">
            <button type="submit" disabled={saving} className="btn-primary text-xs">
              {saving ? 'Saving…' : editingId ? 'Update question' : 'Add question'}
            </button>
            {editingId && (
              <button
                type="button"
                className="btn-outline text-xs"
                onClick={() => {
                  setEditingId(null);
                  setForm(blank());
                }}
              >
                Cancel edit
              </button>
            )}
          </div>
        </form>
      </div>
    </Modal>
  );
};

export default QuestionBankModal;
