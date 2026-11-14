/**
 * ============================================================
 * SmartLearn LMS - AI Assignment Grader & Plagiarism Scanner
 * ============================================================
 * 
 * Teacher evaluation cockpit powered by Google Gemini:
 * - AI Essay / Short-Answer Auto-Grading with rubric breakdown
 * - AI Plagiarism & Originality Detection scan
 * 
 * @page
 */

import React, { useState } from 'react';
import API from '../api/axios';
import LoadingSpinner from '../components/LoadingSpinner';
import toast from 'react-hot-toast';
import {
  HiOutlineSparkles,
  HiOutlineShieldCheck,
  HiOutlineClipboardCheck,
  HiOutlineDocumentSearch,
} from 'react-icons/hi';

const AIAssignmentGrader = () => {
  const [questionPrompt, setQuestionPrompt] = useState(
    'Discuss the architectural differences between Monolithic and Microservices design patterns, focusing on scalability and deployment complexity.'
  );
  const [studentAnswer, setStudentAnswer] = useState(
    'Monolithic architecture bundles all components and services into a single unified deployment unit. While easy to develop initially and straightforward to test, scaling requires scaling the entire application even if only one service requires more resources. Microservices architecture breaks the application down into loosely coupled, independently deployable services that communicate over HTTP/gRPC. Each microservice can be written in different programming languages and scaled independently based on load, though it introduces operational complexity with distributed databases and network latency.'
  );
  const [maxMarks, setMaxMarks] = useState(20);

  const [gradingResult, setGradingResult] = useState(null);
  const [plagiarismResult, setPlagiarismResult] = useState(null);
  const [loadingGrade, setLoadingGrade] = useState(false);
  const [loadingPlagiarism, setLoadingPlagiarism] = useState(false);

  const handleEvaluateAI = async (e) => {
    e.preventDefault();
    if (!studentAnswer.trim()) {
      toast.error('Please enter student submission text.');
      return;
    }

    try {
      setLoadingGrade(true);
      const { data } = await API.post('/ai/grade-essay', {
        questionPrompt,
        studentAnswer,
        maxMarks: Number(maxMarks),
      });

      setGradingResult(data.evaluation);
      toast.success('AI Rubric Evaluation completed!');
    } catch (err) {
      toast.error('Failed to grade assignment with AI.');
    } finally {
      setLoadingGrade(false);
    }
  };

  const handleCheckPlagiarism = async () => {
    if (!studentAnswer.trim()) {
      toast.error('Please enter student submission text.');
      return;
    }

    try {
      setLoadingPlagiarism(true);
      const { data } = await API.post('/ai/check-plagiarism', {
        text: studentAnswer,
      });

      setPlagiarismResult(data.report);
      toast.success('Plagiarism & originality scan completed!');
    } catch (err) {
      toast.error('Failed to complete plagiarism scan.');
    } finally {
      setLoadingPlagiarism(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold uppercase tracking-wider mb-2 border border-purple-200">
          <HiOutlineSparkles className="w-4 h-4 text-purple-600" />
          Instructor AI Evaluation Suite
        </span>
        <h1 className="text-3xl font-black text-gray-900">AI Assignment Evaluator & Plagiarism Scanner</h1>
        <p className="text-sm text-gray-500 mt-1">
          Auto-evaluate complex essay questions against rubric benchmarks and verify submission originality with Google Gemini.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Input Column */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
          <h3 className="text-base font-bold text-gray-900">Submission Details</h3>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
              Assignment Question / Prompt
            </label>
            <textarea
              rows={3}
              value={questionPrompt}
              onChange={(e) => setQuestionPrompt(e.target.value)}
              className="w-full px-3 py-2 border rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Max Score</label>
              <input
                type="number"
                value={maxMarks}
                onChange={(e) => setMaxMarks(e.target.value)}
                className="w-full px-3 py-2 border rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div className="flex items-end">
              <button
                type="button"
                onClick={handleCheckPlagiarism}
                disabled={loadingPlagiarism}
                className="w-full py-2.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center gap-1.5 transition disabled:opacity-50"
              >
                <HiOutlineDocumentSearch className="w-4 h-4" />
                <span>{loadingPlagiarism ? 'Scanning...' : 'Scan Originality'}</span>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
              Student Written Submission
            </label>
            <textarea
              rows={8}
              value={studentAnswer}
              onChange={(e) => setStudentAnswer(e.target.value)}
              placeholder="Paste student essay or text response here..."
              className="w-full px-3 py-2 border rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <button
            onClick={handleEvaluateAI}
            disabled={loadingGrade}
            className="w-full py-3 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white font-bold rounded-xl text-xs shadow-md transition flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <HiOutlineSparkles className="w-4 h-4 text-amber-300" />
            <span>{loadingGrade ? 'AI is Evaluating Submission...' : 'Auto-Grade with AI Rubrics →'}</span>
          </button>
        </div>

        {/* Results Column */}
        <div className="space-y-6">
          {/* Plagiarism Scan Card */}
          {plagiarismResult && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
              <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-700 mb-3 flex items-center gap-1.5">
                <HiOutlineShieldCheck className="w-5 h-5 text-emerald-600" />
                <span>Originality & Academic Integrity Report</span>
              </h4>

              <div className="grid grid-cols-3 gap-3 text-center mb-4">
                <div className="p-3 bg-emerald-50 rounded-xl">
                  <span className="text-[10px] text-gray-500 uppercase font-semibold">Originality</span>
                  <p className="text-xl font-black text-emerald-700">{plagiarismResult.originalityScore}%</p>
                </div>
                <div className="p-3 bg-blue-50 rounded-xl">
                  <span className="text-[10px] text-gray-500 uppercase font-semibold">Similarity</span>
                  <p className="text-xl font-black text-blue-700">{plagiarismResult.similarityScore}%</p>
                </div>
                <div className="p-3 bg-purple-50 rounded-xl">
                  <span className="text-[10px] text-gray-500 uppercase font-semibold">AI Generated</span>
                  <p className="text-xl font-black text-purple-700">{plagiarismResult.aiLikelihood}</p>
                </div>
              </div>
              <p className="text-xs text-gray-600 leading-relaxed bg-gray-50 p-3 rounded-xl">
                {plagiarismResult.summary}
              </p>
            </div>
          )}

          {/* AI Grade & Rubric Breakdown */}
          {gradingResult ? (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
              <div className="flex justify-between items-center pb-3 border-b border-gray-100">
                <h4 className="text-xs font-bold uppercase tracking-wider text-purple-700 flex items-center gap-1.5">
                  <HiOutlineClipboardCheck className="w-5 h-5 text-purple-600" />
                  <span>AI Rubric Evaluation</span>
                </h4>
                <div className="text-right">
                  <span className="text-2xl font-black text-purple-700">
                    {gradingResult.suggestedScore} / {maxMarks}
                  </span>
                  <span className="text-xs text-gray-500 block">({gradingResult.percentage}%)</span>
                </div>
              </div>

              <div>
                <span className="text-xs font-bold text-gray-700 block mb-1">Examiner Evaluation:</span>
                <p className="text-xs text-gray-600 leading-relaxed bg-purple-50/50 p-3 rounded-xl border border-purple-100">
                  {gradingResult.feedback}
                </p>
              </div>

              {/* Rubric Breakdown Grid */}
              {gradingResult.rubricBreakdown && (
                <div>
                  <span className="text-xs font-bold text-gray-700 block mb-1">Rubric Criteria:</span>
                  <div className="grid grid-cols-3 gap-2 text-xs text-center">
                    {Object.entries(gradingResult.rubricBreakdown).map(([k, v]) => (
                      <div key={k} className="p-2 border rounded-lg bg-gray-50">
                        <span className="text-[10px] text-gray-400 capitalize block">{k}</span>
                        <strong className="text-gray-800 text-xs">{v}</strong>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Strengths & Weaknesses */}
              <div className="grid grid-cols-2 gap-3 text-xs pt-2">
                <div className="bg-emerald-50/70 p-3 rounded-xl border border-emerald-100">
                  <strong className="text-emerald-800 block mb-1">Key Strengths:</strong>
                  <ul className="list-disc list-inside text-emerald-700 space-y-1">
                    {gradingResult.strengths?.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div className="bg-amber-50/70 p-3 rounded-xl border border-amber-100">
                  <strong className="text-amber-800 block mb-1">Areas to Improve:</strong>
                  <ul className="list-disc list-inside text-amber-700 space-y-1">
                    {gradingResult.areasForImprovement?.map((a, idx) => (
                      <li key={idx}>{a}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center text-gray-400 text-sm">
              <HiOutlineSparkles className="w-12 h-12 text-purple-300 mx-auto mb-3" />
              <p>Click "Auto-Grade with AI Rubrics" or "Scan Originality" to see instant comprehensive evaluations.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AIAssignmentGrader;
