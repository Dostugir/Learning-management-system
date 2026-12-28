/**
 * ============================================================
 * SmartLearn LMS - Instructor grading queue
 * ============================================================
 * Lists submissions for the instructor's courses, shows each answer next
 * to its question (with the correct option for objective questions),
 * lets the instructor run the AI essay grader on written answers, and
 * saves a score + feedback (optionally "returned" to the student).
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { HiOutlineClipboardCheck, HiOutlineSparkles, HiOutlineCheck, HiOutlineX } from 'react-icons/hi';
import API from '../../api/axios';
import AIWriterButton from '../../components/common/AIWriterButton';

const STATUS = [
  { id: 'submitted', label: 'Needs review' },
  { id: 'graded', label: 'Graded' },
  { id: 'returned', label: 'Returned' },
  { id: 'all', label: 'All' },
];

const ugcLetter = (pct) => {
  const p = Number(pct) || 0;
  if (p >= 80) return 'A+';
  if (p >= 75) return 'A';
  if (p >= 70) return 'A-';
  if (p >= 65) return 'B+';
  if (p >= 60) return 'B';
  if (p >= 55) return 'B-';
  if (p >= 50) return 'C+';
  if (p >= 45) return 'C';
  if (p >= 40) return 'D';
  return 'F';
};

const InstructorGrading = () => {
  const [status, setStatus] = useState('submitted');
  const [items, setItems] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [score, setScore] = useState('');
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);
  const [aiBusy, setAiBusy] = useState(null);
  const [aiResults, setAiResults] = useState({});

  const load = useCallback(async () => {
    try {
      const { data } = await API.get(`/submissions/instructor/queue?status=${status}`);
      setItems(data.submissions || []);
      setSelectedId((prev) => (data.submissions || []).find((s) => s._id === prev)?._id || data.submissions?.[0]?._id || null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load the grading queue.');
    }
  }, [status]);

  useEffect(() => {
    load();
  }, [load]);

  const selected = useMemo(() => items.find((s) => s._id === selectedId) || null, [items, selectedId]);

  useEffect(() => {
    if (!selected) return;
    setScore(String(selected.score ?? ''));
    setFeedback(selected.feedback || '');
    setAiResults({});
  }, [selected?._id]); // eslint-disable-line react-hooks/exhaustive-deps

  const answerFor = (q) => (selected?.answers || []).find((a) => String(a.question) === String(q._id)) || {};

  const runAiGrader = async (q) => {
    const answer = answerFor(q).textAnswer || '';
    if (!answer.trim()) {
      toast.error('No written answer to grade.');
      return;
    }
    try {
      setAiBusy(q._id);
      const { data } = await API.post('/ai/grade-essay', {
        questionPrompt: q.questionText,
        rubric: q.explanation || '',
        studentAnswer: answer,
        maxMarks: q.marks || 5,
      });
      setAiResults((r) => ({
        ...r,
        [q._id]: {
          ...(data.evaluation || {}),
          maxMarks: q.marks || 5,
          usedFallback: data.meta?.usedFallback,
          modelUsed: data.meta?.modelUsed,
        },
      }));
    } catch (err) {
      toast.error(err.response?.data?.message || 'AI grader unavailable.');
    } finally {
      setAiBusy(null);
    }
  };

  const save = async (returnToStudent) => {
    if (!selected) return;
    const n = Number(score);
    if (!Number.isFinite(n) || n < 0 || n > Number(selected.totalMarks)) {
      toast.error(`Score must be between 0 and ${selected.totalMarks}.`);
      return;
    }
    try {
      setSaving(true);
      const { data } = await API.put(`/submissions/grade/${selected._id}`, { score: n, feedback, returnToStudent });
      toast.success(data.message);
      load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save grade.');
    } finally {
      setSaving(false);
    }
  };

  const pct = selected && Number(selected.totalMarks) ? Math.round((Number(score || 0) / Number(selected.totalMarks)) * 1000) / 10 : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="pb-5 border-b border-surface-border flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-primary-700 bg-primary-50 px-2.5 py-1 rounded">Assessment review</span>
          <h1 className="font-display text-3xl font-semibold text-dark-900 mt-2 flex items-center gap-2">
            <HiOutlineClipboardCheck className="w-7 h-7 text-primary-600" /> Grading Queue
          </h1>
          <p className="text-xs text-dark-500 mt-1">
            Objective questions are scored automatically; written answers wait here. Grades use the UGC letter scale.
          </p>
        </div>
        <div className="flex gap-1.5">
          {STATUS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStatus(s.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                status === s.id ? 'bg-primary-900 text-white border-primary-900' : 'bg-white border-surface-border text-dark-700'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <aside className="lg:col-span-4 bg-white rounded-2xl border border-surface-border shadow-card overflow-hidden">
          <div className="px-4 py-3 border-b border-surface-border text-xs font-bold text-dark-700">{items.length} submission(s)</div>
          <div className="divide-y divide-surface-border max-h-[640px] overflow-y-auto">
            {items.map((s) => (
              <button
                key={s._id}
                type="button"
                onClick={() => setSelectedId(s._id)}
                className={`w-full text-left px-4 py-3 text-xs transition ${s._id === selectedId ? 'bg-primary-50' : 'hover:bg-surface-canvas'}`}
              >
                <p className="font-bold text-dark-900">
                  {s.user?.firstName} {s.user?.lastName}
                </p>
                <p className="text-dark-600 truncate">{s.assessmentTitle}</p>
                <p className="text-dark-500 truncate">{s.courseTitle}</p>
                <p className="mt-1 flex items-center justify-between">
                  <span className="font-mono">{new Date(s.submittedAt || s.createdAt).toLocaleString([], { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                  <span className="font-bold uppercase text-[10px]">
                    {s.status}
                    {s.letterGrade ? ` · ${s.letterGrade}` : ''}
                  </span>
                </p>
              </button>
            ))}
            {items.length === 0 && <p className="text-center text-xs text-dark-500 py-10">Nothing here — you are all caught up.</p>}
          </div>
        </aside>

        <section className="lg:col-span-8 space-y-4">
          {!selected ? (
            <div className="bg-white rounded-2xl border border-surface-border p-10 text-center text-sm text-dark-500">Select a submission.</div>
          ) : (
            <>
              <div className="bg-white rounded-2xl border border-surface-border shadow-card p-5">
                <h2 className="text-lg font-bold text-dark-900">{selected.assessmentTitle}</h2>
                <p className="text-xs text-dark-500">
                  {selected.courseTitle} · {selected.user?.firstName} {selected.user?.lastName} ({selected.user?.email}) · auto-score{' '}
                  {selected.score}/{selected.totalMarks}
                </p>
                {selected.fileUrl && (
                  <a href={selected.fileUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-primary-700 font-bold underline mt-1 inline-block">
                    Open attached file
                  </a>
                )}
              </div>

              {(selected.questions || []).map((q, i) => {
                const ans = answerFor(q);
                const objective = q.type === 'mcq' || q.type === 'truefalse';
                const correctIdx = q.type === 'mcq' ? (q.options || []).findIndex((o) => o.isCorrect) : -1;
                const isRight =
                  q.type === 'mcq'
                    ? Number(ans.selectedOption) === correctIdx
                    : q.type === 'truefalse'
                    ? String(ans.textAnswer || '').toLowerCase() === String(q.correctAnswer || '').toLowerCase()
                    : null;
                const ai = aiResults[q._id];
                return (
                  <div key={q._id} className="bg-white rounded-2xl border border-surface-border p-5 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm font-bold text-dark-900">
                        Q{i + 1}. {q.questionText}
                      </p>
                      <span className="text-[11px] font-bold text-dark-500 whitespace-nowrap uppercase">
                        {q.type} · {q.marks || 5} marks
                      </span>
                    </div>
                    {objective ? (
                      <p className={`text-xs flex items-center gap-1.5 ${isRight ? 'text-emerald-700' : 'text-rose-700'}`}>
                        {isRight ? <HiOutlineCheck className="w-4 h-4" /> : <HiOutlineX className="w-4 h-4" />}
                        Answer:{' '}
                        <b>{q.type === 'mcq' ? q.options?.[ans.selectedOption]?.text ?? '—' : ans.textAnswer || '—'}</b>
                        {!isRight && (
                          <span className="text-dark-500">
                            · correct: {q.type === 'mcq' ? q.options?.[correctIdx]?.text : q.correctAnswer}
                          </span>
                        )}
                      </p>
                    ) : (
                      <>
                        <div className="p-3 rounded-lg bg-surface-canvas border border-surface-border text-sm text-dark-800 whitespace-pre-wrap">
                          {ans.textAnswer || <span className="italic text-dark-400">No answer given.</span>}
                        </div>
                        {q.explanation && <p className="text-[11px] text-dark-500">Model answer / rubric: {q.explanation}</p>}
                        <button
                          type="button"
                          onClick={() => runAiGrader(q)}
                          disabled={aiBusy === q._id}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-ai-600 hover:bg-ai-700 text-white text-xs font-bold"
                        >
                          <HiOutlineSparkles className="w-4 h-4" />
                          {aiBusy === q._id ? 'Asking AI…' : 'Suggest score with AI'}
                        </button>
                        {ai && (
                          <div className="p-3 rounded-lg border border-ai-200 bg-ai-50 text-xs text-dark-800 space-y-1">
                            {ai.suggestedScore !== undefined && (
                              <p>
                                <b>Suggested:</b> {ai.suggestedScore} / {ai.maxMarks}
                              </p>
                            )}
                            {ai.feedback && <p>{ai.feedback}</p>}
                            {Array.isArray(ai.strengths) && ai.strengths.length > 0 && <p><b>Strengths:</b> {ai.strengths.join('; ')}</p>}
                            {Array.isArray(ai.areasForImprovement) && ai.areasForImprovement.length > 0 && (
                              <p>
                                <b>Improve:</b> {ai.areasForImprovement.join('; ')}
                              </p>
                            )}
                            <p className="text-[10px] text-dark-500">
                              {ai.usedFallback
                                ? 'Heuristic estimate (no live AI provider responded). '
                                : ai.modelUsed
                                  ? `Model: ${ai.modelUsed}. `
                                  : ''}
                              AI suggestions are advisory — the final grade is yours.
                            </p>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              })}

              <div className="bg-white rounded-2xl border border-surface-border shadow-card p-5 space-y-3 sticky bottom-4">
                <div className="flex flex-wrap items-end gap-4">
                  <label className="block">
                    <span className="text-xs font-bold text-dark-700 uppercase">Total score</span>
                    <div className="flex items-center gap-2 mt-1">
                      <input
                        type="number"
                        min={0}
                        max={selected.totalMarks}
                        step="0.5"
                        className="input-field w-28 text-sm"
                        value={score}
                        onChange={(e) => setScore(e.target.value)}
                      />
                      <span className="text-sm text-dark-600">/ {selected.totalMarks}</span>
                    </div>
                  </label>
                  <div className="text-sm">
                    <span className="font-mono font-bold">{pct}%</span>
                    <span className="ml-2 px-2 py-0.5 rounded bg-primary-50 text-primary-800 font-bold">{ugcLetter(pct)}</span>
                  </div>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-dark-700 uppercase">Feedback for student</span>
                    <AIWriterButton
                      size="xs"
                      value={feedback}
                      onChange={setFeedback}
                      fieldType="grading_feedback"
                      fieldLabel="Grading Feedback"
                      context={{
                        assessmentTitle: selected?.assessment?.title,
                        score,
                        totalMarks: selected?.totalMarks,
                        percentage: pct,
                      }}
                    />
                  </div>
                  <textarea
                    rows={3}
                    className="input-field text-sm"
                    placeholder="Feedback for the student…"
                    value={feedback}
                    onChange={(e) => setFeedback(e.target.value)}
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={saving} onClick={() => save(false)} className="btn-primary text-xs">
                    Publish grade
                  </button>
                  <button type="button" disabled={saving} onClick={() => save(true)} className="btn-outline text-xs">
                    Grade &amp; return for revision
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
};

export default InstructorGrading;
