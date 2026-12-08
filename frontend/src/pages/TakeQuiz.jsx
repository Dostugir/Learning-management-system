/**
 * ============================================================
 * SmartLearn LMS - TakeQuiz Page
 * ============================================================
 * 
 * Interactive exam & quiz testing interface. Supports countdown
 * timer, instant auto-grading, and post-submission score review.
 * 
 * @page
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import API from '../api/axios';
import QuizQuestion from '../components/QuizQuestion';
import LoadingSpinner from '../components/LoadingSpinner';
import toast from 'react-hot-toast';
import {
  HiOutlineClock,
  HiOutlineBadgeCheck,
  HiOutlineArrowLeft,
} from 'react-icons/hi';

const TakeQuiz = () => {
  const { courseId, assessmentId } = useParams();

  const [assessment, setAssessment] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({}); // { questionId: { selectedOption, textAnswer } }
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submissionResult, setSubmissionResult] = useState(null);

  // Timer in seconds
  const [timeLeft, setTimeLeft] = useState(0);
  const [timerStarted, setTimerStarted] = useState(false);

  const answersRef = useRef(answers);
  answersRef.current = answers;
  const submittingRef = useRef(false);

  useEffect(() => {
    const fetchAssessment = async () => {
      try {
        setLoading(true);
        const { data } = await API.get(`/assessments/${assessmentId}`);
        setAssessment(data.assessment);
        setQuestions(data.assessment.questions || []);
        setTimeLeft((data.assessment.duration || 30) * 60);
        setTimerStarted(true);
      } catch (err) {
        console.error('Error fetching assessment:', err);
        toast.error('Failed to load quiz questions.');
      } finally {
        setLoading(false);
      }
    };

    fetchAssessment();
  }, [assessmentId]);

  const handleSubmit = useCallback(async () => {
    if (submittingRef.current || submissionResult) return;

    try {
      submittingRef.current = true;
      setSubmitting(true);
      const answersPayload = Object.values(answersRef.current);

      const { data } = await API.post('/submissions', {
        assessmentId,
        answers: answersPayload,
      });

      setSubmissionResult(data);
      toast.success('Assessment submitted successfully!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit quiz.');
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }, [assessmentId, submissionResult]);

  // Countdown timer (single stable interval)
  useEffect(() => {
    if (!timerStarted || submissionResult) return;
    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [timerStarted, submissionResult]);

  // Auto-submit cleanly when timer hits 0
  useEffect(() => {
    if (timerStarted && timeLeft === 0 && !submissionResult && !submittingRef.current) {
      handleSubmit();
    }
  }, [timerStarted, timeLeft, submissionResult, handleSubmit]);

  const handleSelectOption = (questionId, optIndex) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: {
        question: questionId,
        selectedOption: optIndex,
      },
    }));
  };

  const handleTextChange = (questionId, text) => {
    setAnswers((prev) => ({
      ...prev,
      [questionId]: {
        question: questionId,
        textAnswer: text,
      },
    }));
  };

  const formatTimer = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  if (loading) {
    return <LoadingSpinner text="Preparing your quiz session..." />;
  }

  if (!assessment) {
    return (
      <div className="text-center py-20">
        <h2 className="text-xl font-bold">Assessment not found.</h2>
        <Link to={`/courses/${courseId}`} className="text-blue-600">Back to course</Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        {/* Top Header Card */}
        <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm mb-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <Link
              to={`/courses/${courseId}`}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 hover:text-gray-800 mb-2"
            >
              <HiOutlineArrowLeft className="w-4 h-4" />
              <span>Back to Course</span>
            </Link>
            <h1 className="text-2xl font-black text-gray-900">{assessment.title}</h1>
            <p className="text-xs text-gray-500 mt-1">
              Total Marks: {assessment.totalMarks} | Passing Score: {assessment.passingMarks}
            </p>
          </div>

          {!submissionResult && (
            <div className="flex items-center gap-2 px-4 py-2 bg-amber-50 text-amber-800 border border-amber-200 rounded-xl font-mono text-sm font-bold shadow-sm">
              <HiOutlineClock className="w-5 h-5 text-amber-600 animate-pulse" />
              <span>Time Left: {formatTimer(timeLeft)}</span>
            </div>
          )}
        </div>

        {/* Post-Submission Score Banner */}
        {submissionResult && (
          <div className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-2xl p-8 mb-8 shadow-xl text-center">
            <HiOutlineBadgeCheck className="w-16 h-16 mx-auto mb-3" />
            <h2 className="text-3xl font-black">Assessment Complete!</h2>
            <p className="text-emerald-100 text-sm mt-1 mb-6">
              Your test has been automatically graded and recorded in your gradebook.
            </p>

            <div className="inline-flex gap-8 bg-white/10 px-8 py-4 rounded-xl border border-white/20">
              <div>
                <span className="block text-xs uppercase tracking-wider text-emerald-200">Score Earned</span>
                <span className="text-3xl font-extrabold">{submissionResult.score} / {submissionResult.totalMarks}</span>
              </div>
              <div className="border-l border-white/20 pl-8">
                <span className="block text-xs uppercase tracking-wider text-emerald-200">Percentage</span>
                <span className="text-3xl font-extrabold">
                  {Math.round((submissionResult.score / (submissionResult.totalMarks || 1)) * 100)}%
                </span>
              </div>
            </div>

            <div className="mt-8 flex justify-center gap-4">
              <Link
                to={`/course/${courseId}/learn`}
                className="px-6 py-2.5 rounded-xl bg-white text-emerald-800 font-bold text-sm shadow hover:bg-emerald-50 transition"
              >
                Back to Classroom
              </Link>
              <Link
                to="/grades"
                className="px-6 py-2.5 rounded-xl bg-emerald-800/80 text-white font-bold text-sm hover:bg-emerald-800 transition"
              >
                View All Grades
              </Link>
            </div>
          </div>
        )}

        {/* Questions List */}
        <div className="space-y-6">
          {questions.map((q, idx) => (
            <QuizQuestion
              key={q._id || idx}
              question={q}
              index={idx}
              selectedAnswer={answers[q._id]}
              onSelectOption={handleSelectOption}
              onTextChange={handleTextChange}
              showResult={!!submissionResult}
              submittedOption={answers[q._id]?.selectedOption}
              submittedText={answers[q._id]?.textAnswer}
            />
          ))}
        </div>

        {/* Submit Quiz Button */}
        {!submissionResult && (
          <div className="mt-8 pt-6 border-t border-gray-200 flex justify-end">
            <button
              onClick={handleSubmit}
              disabled={submitting}
              className="px-8 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-lg shadow-blue-500/20 transition disabled:opacity-50"
            >
              {submitting ? 'Submitting Answers...' : 'Submit Assessment for Grading'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default TakeQuiz;
