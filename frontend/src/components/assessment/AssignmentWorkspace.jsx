/**
 * ============================================================
 * SmartLearn Academy - Calm Assignment Submission Workspace
 * ============================================================
 * Dedicated untimed/open-book submission UI for `type === 'assignment'`
 * assessments (no fullscreen lock or tab-switch warnings).
 * Supports written essay/short-answer tasks, optional project/file URL,
 * rubric preview, previous submission status & instructor feedback.
 */

import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  HiOutlineDocumentText,
  HiOutlineClock,
  HiOutlineCheckCircle,
  HiOutlineExclamationCircle,
  HiOutlineLink,
  HiOutlineArrowLeft,
  HiOutlineClipboardList,
} from 'react-icons/hi';
import API from '../../api/axios';
import { useAuth } from '../../context/AuthContext';

const AssignmentWorkspace = ({ courseId, assessment, questions = [] }) => {
  const { isStudent } = useAuth();

  const [answers, setAnswers] = useState({});
  const [fileUrl, setFileUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [existingSubmission, setExistingSubmission] = useState(null);
  const [submittedNow, setSubmittedNow] = useState(false);
  const [unlockedNextModule, setUnlockedNextModule] = useState(null);

  // Check if student already submitted this assignment
  useEffect(() => {
    if (!isStudent || !assessment?._id) return;
    API.get('/submissions/my-submissions')
      .then(({ data }) => {
        const match = (data.submissions || []).find(
          (s) => String(s.assessment?._id || s.assessment) === String(assessment._id)
        );
        if (match) {
          setExistingSubmission(match);
          setFileUrl(match.fileUrl || '');
          const map = {};
          (match.answers || []).forEach((a) => {
            if (a?.question) {
              map[String(a.question)] = {
                textAnswer: a.textAnswer || '',
                selectedOption: a.selectedOption,
              };
            }
          });
          setAnswers(map);
        }
      })
      .catch(() => {});
  }, [isStudent, assessment?._id]);

  const isPastDue = Boolean(assessment?.dueDate && new Date(assessment.dueDate) < new Date());
  const allowFile = assessment?.allowFileSubmission !== false;

  const setTextAnswer = (questionId, textAnswer) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: { ...(prev[questionId] || {}), textAnswer },
    }));
  };

  const setOptionAnswer = (questionId, selectedOption) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: { ...(prev[questionId] || {}), selectedOption },
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isStudent) {
      toast('Faculty preview mode — student submissions are disabled.');
      return;
    }
    if (isPastDue) {
      toast.error('The due date for this assignment has passed.');
      return;
    }

    const answerList = questions.map((q) => ({
      question: q._id,
      textAnswer: answers[q._id]?.textAnswer || '',
      selectedOption:
        typeof answers[q._id]?.selectedOption === 'number'
          ? answers[q._id].selectedOption
          : undefined,
    }));

    const hasAnyAnswer =
      answerList.some((a) => String(a.textAnswer || '').trim() || typeof a.selectedOption === 'number') ||
      String(fileUrl || '').trim().length > 0;

    if (!hasAnyAnswer) {
      toast.error('Please enter your response or attach a deliverable link before submitting.');
      return;
    }

    try {
      setSubmitting(true);
      const { data } = await API.post('/submissions', {
        assessmentId: assessment._id,
        answers: answerList,
        fileUrl: allowFile ? fileUrl.trim() : '',
      });
      toast.success(data?.message || 'Assignment submitted successfully!');
      setExistingSubmission(data?.submission || { status: 'submitted', submittedAt: new Date().toISOString() });
      if (data?.unlockedNextModule) {
        setUnlockedNextModule(data.unlockedNextModule);
      }
      setSubmittedNow(true);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not submit assignment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Top Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={`/course/${courseId}/learn`}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-primary-700 hover:underline"
        >
          <HiOutlineArrowLeft className="w-4 h-4" />
          Back to Classroom
        </Link>
        <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-bold uppercase tracking-wider">
          Open-Book Assignment · No Tab Lock
        </span>
      </div>

      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-surface-border shadow-card p-6 sm:p-7 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-emerald-700">
              <HiOutlineDocumentText className="w-4 h-4" />
              Course Assignment
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold text-dark-900 mt-1">
              {assessment.title}
            </h1>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-mono font-bold">
            <span className="px-3 py-1 rounded-lg bg-primary-50 border border-primary-200 text-primary-800">
              {assessment.totalMarks} Total Marks
            </span>
            <span className="px-3 py-1 rounded-lg bg-surface-canvas border border-surface-border text-dark-700">
              Pass: {assessment.passingMarks}
            </span>
          </div>
        </div>

        {assessment.dueDate && (
          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
              isPastDue
                ? 'bg-rose-50 border border-rose-200 text-rose-800'
                : 'bg-amber-50 border border-amber-200 text-amber-900'
            }`}
          >
            <HiOutlineClock className="w-4 h-4" />
            {isPastDue ? 'Due date passed: ' : 'Due: '}
            {new Date(assessment.dueDate).toLocaleString()}
          </div>
        )}

        {assessment.description && (
          <div className="text-sm text-dark-700 leading-relaxed whitespace-pre-line">
            {assessment.description}
          </div>
        )}

        {(assessment.submissionInstructions || assessment.rubric) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-surface-border">
            {assessment.submissionInstructions && (
              <div className="p-4 rounded-xl bg-surface-canvas border border-surface-border text-xs space-y-1">
                <p className="font-bold uppercase text-[10px] tracking-wider text-dark-600">
                  Submission Guidelines
                </p>
                <p className="text-dark-700 whitespace-pre-line leading-relaxed">
                  {assessment.submissionInstructions}
                </p>
              </div>
            )}
            {assessment.rubric && (
              <div className="p-4 rounded-xl bg-primary-50/50 border border-primary-100 text-xs space-y-1">
                <p className="font-bold uppercase text-[10px] tracking-wider text-primary-700 flex items-center gap-1">
                  <HiOutlineClipboardList className="w-3.5 h-3.5" />
                  Grading Rubric
                </p>
                <p className="text-dark-700 whitespace-pre-line leading-relaxed">
                  {assessment.rubric}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Next Module Unlocked Celebration Banner */}
      {unlockedNextModule && (
        <div className="rounded-2xl border-2 border-emerald-300 bg-gradient-to-r from-emerald-50 via-white to-teal-50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
          <div className="space-y-1">
            <span className="inline-block px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold uppercase tracking-wider">
              Next Module Unlocked!
            </span>
            <h2 className="text-base font-bold text-dark-900">
              {unlockedNextModule.title}
            </h2>
            <p className="text-xs text-dark-600">
              Great work! Submitting this assignment unlocked the next module in your course.
            </p>
          </div>
          <Link
            to={`/course/${courseId}/learn`}
            className="btn-primary text-xs py-2.5 px-5 whitespace-nowrap shrink-0"
          >
            Continue to Next Module →
          </Link>
        </div>
      )}

      {/* Existing Submission / Feedback Status Banner */}
      {existingSubmission && (
        <div
          className={`rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
            existingSubmission.status === 'graded'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : existingSubmission.status === 'returned'
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-primary-50 border-primary-200 text-primary-900'
          }`}
        >
          <div className="space-y-1">
            <p className="font-bold text-sm flex items-center gap-1.5">
              {existingSubmission.status === 'graded' ? (
                <HiOutlineCheckCircle className="w-5 h-5 text-emerald-600" />
              ) : (
                <HiOutlineExclamationCircle className="w-5 h-5 text-primary-600" />
              )}
              {submittedNow
                ? 'Assignment Submitted!'
                : `Status: ${String(existingSubmission.status || 'submitted').toUpperCase()}`}
            </p>
            {existingSubmission.submittedAt && (
              <p className="opacity-80">
                Submitted: {new Date(existingSubmission.submittedAt).toLocaleString()}
              </p>
            )}
            {existingSubmission.feedback && (
              <p className="mt-1 font-medium">
                <strong>Instructor Feedback:</strong> {existingSubmission.feedback}
              </p>
            )}
          </div>
          {existingSubmission.status === 'graded' && (
            <div className="px-4 py-2 rounded-xl bg-white border border-emerald-200 font-mono text-lg font-extrabold text-emerald-700 shrink-0">
              {existingSubmission.score ?? 0} / {existingSubmission.totalMarks || assessment.totalMarks}
            </div>
          )}
        </div>
      )}

      {/* Submission Form */}
      <form onSubmit={handleSubmit} className="space-y-5">
        {questions.length > 0 ? (
          questions.map((q, idx) => (
            <div key={q._id} className="bg-white rounded-2xl border border-surface-border shadow-card p-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-primary-700">
                  Task {idx + 1} · {q.type}
                </span>
                <span className="px-2.5 py-0.5 rounded bg-surface-canvas border border-surface-border font-mono text-[11px] font-bold text-dark-700">
                  {q.marks || 10} marks
                </span>
              </div>
              <p className="text-sm font-semibold text-dark-900 whitespace-pre-line">
                {q.questionText}
              </p>

              {q.type === 'mcq' && Array.isArray(q.options) ? (
                <div className="space-y-2 pt-1">
                  {q.options.map((opt, optIdx) => (
                    <label
                      key={optIdx}
                      className="flex items-center gap-2.5 p-3 rounded-xl border border-surface-border hover:bg-surface-canvas cursor-pointer text-xs"
                    >
                      <input
                        type="radio"
                        name={`assign-q-${q._id}`}
                        checked={answers[q._id]?.selectedOption === optIdx}
                        onChange={() => setOptionAnswer(q._id, optIdx)}
                      />
                      <span>{opt.text}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <textarea
                  rows={q.type === 'essay' ? 6 : 3}
                  value={answers[q._id]?.textAnswer || ''}
                  onChange={(e) => setTextAnswer(q._id, e.target.value)}
                  placeholder="Write your clear, well-structured response here..."
                  className="input-field text-sm leading-relaxed"
                />
              )}
            </div>
          ))
        ) : (
          <div className="bg-white rounded-2xl border border-surface-border shadow-card p-6 space-y-2">
            <label className="block text-xs font-bold uppercase text-dark-700">
              Your Assignment Response
            </label>
            <p className="text-xs text-dark-500">
              This assignment accepts a direct deliverable link below or written notes.
            </p>
          </div>
        )}

        {allowFile && (
          <div className="bg-white rounded-2xl border border-surface-border shadow-card p-6 space-y-2">
            <label className="flex items-center gap-1.5 text-xs font-bold uppercase text-dark-700">
              <HiOutlineLink className="w-4 h-4 text-primary-600" />
              Project / File Deliverable URL (optional)
            </label>
            <input
              type="url"
              value={fileUrl}
              onChange={(e) => setFileUrl(e.target.value)}
              placeholder="https://github.com/... or https://drive.google.com/..."
              className="input-field text-sm"
            />
            <p className="text-[11px] text-dark-500">
              Attach a shareable link to your GitHub repository, Google Doc/PDF, slide deck, or deployed demo.
            </p>
          </div>
        )}

        <div className="flex flex-wrap justify-between items-center gap-3 pt-2">
          <Link to={`/course/${courseId}/learn`} className="btn-outline text-xs py-2.5">
            Save &amp; Return Later
          </Link>
          <button
            type="submit"
            disabled={submitting || !isStudent || isPastDue}
            className="btn-primary text-xs py-2.5 px-6 disabled:opacity-50"
          >
            {!isStudent
              ? 'Preview Mode (Instructor/Admin)'
              : submitting
              ? 'Submitting Assignment...'
              : existingSubmission
              ? 'Resubmit Assignment'
              : 'Submit Assignment'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default AssignmentWorkspace;
