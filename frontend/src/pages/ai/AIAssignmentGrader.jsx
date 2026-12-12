/**
 * ============================================================
 * SmartLearn LMS - AI Assignment Grader & Plagiarism Scanner
 * ============================================================
 *
 * Teacher evaluation cockpit supporting any active Admin-configured AI model:
 * - AI Essay / Short-Answer Auto-Grading with rubric & model-answer support
 * - AI Plagiarism & Originality Detection scan + flagged phrase inspection
 *
 * @page
 */

import React, { useState, useEffect } from 'react';
import API from '../../api/axios';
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
  const [rubric, setRubric] = useState('');
  const [studentAnswer, setStudentAnswer] = useState(
    'Monolithic architecture bundles all components and services into a single unified deployment unit. While easy to develop initially and straightforward to test, scaling requires scaling the entire application even if only one service requires more resources. Microservices architecture breaks the application down into loosely coupled, independently deployable services that communicate over HTTP/gRPC. Each microservice can be written in different programming languages and scaled independently based on load, though it introduces operational complexity with distributed databases and network latency.'
  );
  const [maxMarks, setMaxMarks] = useState(20);

  const [gradingResult, setGradingResult] = useState(null);
  const [gradingMeta, setGradingMeta] = useState(null);
  const [plagiarismResult, setPlagiarismResult] = useState(null);
  const [plagMeta, setPlagMeta] = useState(null);
  const [agentVerdict, setAgentVerdict] = useState(null);
  const [activeModelLabel, setActiveModelLabel] = useState('');
  const [loadingGrade, setLoadingGrade] = useState(false);
  const [loadingPlagiarism, setLoadingPlagiarism] = useState(false);
  const [loadingFullAgent, setLoadingFullAgent] = useState(false);

  useEffect(() => {
    API.get('/ai/capabilities')
      .then(({ data }) => {
        if (data?.activeModel?.modelName) {
          setActiveModelLabel(`${data.activeModel.providerType} • ${data.activeModel.modelName}`);
        }
      })
      .catch(() => {});
  }, []);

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
        rubric,
        studentAnswer,
        maxMarks: Number(maxMarks),
      });

      setGradingResult(data.evaluation);
      setGradingMeta(data.meta || null);
      setAgentVerdict(null);
      toast.success('AI Rubric Evaluation completed!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to grade assignment with AI.');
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
      setPlagMeta(data.meta || null);
      toast.success('Originality & repetition scan completed!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to complete originality scan.');
    } finally {
      setLoadingPlagiarism(false);
    }
  };

  const handleRunEvaluatorAgent = async () => {
    if (!studentAnswer.trim()) {
      toast.error('Please enter student submission text.');
      return;
    }

    try {
      setLoadingFullAgent(true);
      const { data } = await API.post('/ai/agents/run', {
        agentKey: 'evaluator',
        input: {
          questionPrompt,
          rubric,
          studentAnswer,
          maxMarks: Number(maxMarks),
        },
      });
      setGradingResult(data.evaluation);
      setGradingMeta(data.meta || null);
      setPlagiarismResult(data.report);
      setPlagMeta(data.meta || null);
      setAgentVerdict(data.verdict || null);
      toast.success('Submission Evaluator Agent finished rubric grading & originality check!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Evaluator Agent could not run.');
    } finally {
      setLoadingFullAgent(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8">
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-bold uppercase tracking-wider border border-purple-200">
            <HiOutlineSparkles className="w-4 h-4 text-purple-600" />
            Instructor AI Evaluation Suite
          </span>
          {activeModelLabel && (
            <span className="px-2.5 py-1 rounded-full bg-gray-100 text-gray-700 text-[11px] font-mono font-bold">
              Model: {activeModelLabel}
            </span>
          )}
        </div>
        <h1 className="text-3xl font-black text-gray-900">AI Assignment Evaluator &amp; Originality Scanner</h1>
        <p className="text-sm text-gray-500 mt-1">
          Auto-evaluate written submissions against your rubric benchmarks and scan lexical originality using the active AI provider.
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

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
              Model Answer / Grading Rubric (Optional)
            </label>
            <textarea
              rows={2}
              value={rubric}
              onChange={(e) => setRubric(e.target.value)}
              placeholder="List key points, required terminology, or mark breakdown for stricter grading..."
              className="w-full px-3 py-2 border rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Max Score</label>
              <input
                type="number"
                min={1}
                max={1000}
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
              rows={7}
              value={studentAnswer}
              onChange={(e) => setStudentAnswer(e.target.value)}
              placeholder="Paste student essay or text response here..."
              className="w-full px-3 py-2 border rounded-xl text-sm outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={handleRunEvaluatorAgent}
              disabled={loadingFullAgent || loadingGrade || loadingPlagiarism}
              className="w-full py-3 bg-gradient-to-r from-indigo-700 to-blue-700 hover:from-indigo-800 hover:to-blue-800 text-white font-bold rounded-xl text-xs shadow-md transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <HiOutlineSparkles className="w-4 h-4 text-amber-300" />
              <span>
                {loadingFullAgent
                  ? 'Evaluator Agent Running Grading + Integrity Check...'
                  : 'Run Full Evaluator Agent (Grade + Originality) →'}
              </span>
            </button>

            <button
              onClick={handleEvaluateAI}
              disabled={loadingGrade || loadingFullAgent}
              className="w-full py-2.5 bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200 font-bold rounded-xl text-xs transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <HiOutlineClipboardCheck className="w-4 h-4 text-purple-600" />
              <span>{loadingGrade ? 'AI is Evaluating Submission...' : 'Auto-Grade with AI Rubrics Only'}</span>
            </button>
          </div>
        </div>

        {/* Results Column */}
        <div className="space-y-6">
          {agentVerdict && (
            <div
              className={`rounded-2xl border p-4 text-xs flex justify-between items-center gap-3 ${
                agentVerdict.integrityClear
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              <div>
                <p className="font-bold text-sm">Evaluator Agent Combined Verdict</p>
                <p className="mt-0.5">{agentVerdict.summary}</p>
              </div>
              <span className="px-3 py-1 rounded-lg bg-white font-mono font-extrabold text-sm shrink-0 border border-current/20">
                {agentVerdict.recommendedScore}/{agentVerdict.maxMarks}
              </span>
            </div>
          )}

          {/* Plagiarism Scan Card */}
          {plagiarismResult && (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
                  <HiOutlineShieldCheck className="w-5 h-5 text-emerald-600" />
                  <span>Originality &amp; Academic Integrity Report</span>
                </h4>
                {plagMeta && (
                  <span
                    className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                      plagMeta.usedFallback
                        ? 'bg-amber-50 text-amber-700 border border-amber-200'
                        : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    }`}
                  >
                    {plagMeta.usedFallback ? 'Heuristic scan' : plagMeta.modelUsed}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 bg-emerald-50 rounded-xl">
                  <span className="text-[10px] text-gray-500 uppercase font-semibold">Originality</span>
                  <p className="text-xl font-black text-emerald-700">{plagiarismResult.originalityScore}%</p>
                </div>
                <div className="p-3 bg-blue-50 rounded-xl">
                  <span className="text-[10px] text-gray-500 uppercase font-semibold">Similarity</span>
                  <p className="text-xl font-black text-blue-700">{plagiarismResult.similarityScore}%</p>
                </div>
                <div className="p-3 bg-purple-50 rounded-xl">
                  <span className="text-[10px] text-gray-500 uppercase font-semibold">AI Style Signal</span>
                  <p className="text-xl font-black text-purple-700">{plagiarismResult.aiLikelihood}</p>
                </div>
              </div>

              <p className="text-xs text-gray-600 leading-relaxed bg-gray-50 p-3 rounded-xl">
                {plagiarismResult.summary}
              </p>

              {Array.isArray(plagiarismResult.flaggedPhrases) && plagiarismResult.flaggedPhrases.length > 0 && (
                <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3 text-xs">
                  <strong className="text-amber-900 block mb-1">Flagged / Repetitive Phrases:</strong>
                  <ul className="list-disc list-inside text-amber-800 space-y-0.5">
                    {plagiarismResult.flaggedPhrases.map((phrase, idx) => (
                      <li key={idx}>{phrase}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* AI Grade & Rubric Breakdown */}
          {gradingResult ? (
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
              <div className="flex justify-between items-center pb-3 border-b border-gray-100">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-purple-700 flex items-center gap-1.5">
                    <HiOutlineClipboardCheck className="w-5 h-5 text-purple-600" />
                    <span>AI Rubric Evaluation</span>
                  </h4>
                  {gradingMeta && (
                    <span
                      className={`inline-block mt-1 px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                        gradingMeta.usedFallback
                          ? 'bg-amber-50 text-amber-700 border border-amber-200'
                          : 'bg-purple-50 text-purple-700 border border-purple-200'
                      }`}
                    >
                      {gradingMeta.usedFallback ? 'Heuristic estimate' : gradingMeta.modelUsed}
                    </span>
                  )}
                </div>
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

              {/* Rubric Breakdown (supports both array of criterion objects and legacy key-value map) */}
              {gradingResult.rubricBreakdown && (
                <div>
                  <span className="text-xs font-bold text-gray-700 block mb-1">Rubric Criteria:</span>
                  {Array.isArray(gradingResult.rubricBreakdown) ? (
                    <div className="space-y-2 text-xs">
                      {gradingResult.rubricBreakdown.map((item, idx) => (
                        <div key={idx} className="p-2.5 border rounded-lg bg-gray-50 flex justify-between gap-3">
                          <div>
                            <strong className="text-gray-800 block">{item.criterion}</strong>
                            {item.comment && <span className="text-gray-600">{item.comment}</span>}
                          </div>
                          <span className="font-mono font-bold text-purple-700 shrink-0">
                            {item.score}/{item.maxScore}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2 text-xs text-center">
                      {Object.entries(gradingResult.rubricBreakdown).map(([k, v]) => (
                        <div key={k} className="p-2 border rounded-lg bg-gray-50">
                          <span className="text-[10px] text-gray-400 capitalize block">{k}</span>
                          <strong className="text-gray-800 text-xs">{String(v)}</strong>
                        </div>
                      ))}
                    </div>
                  )}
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
              <p>Click &quot;Auto-Grade with AI Rubrics&quot; or &quot;Scan Originality&quot; to see instant evaluations.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AIAssignmentGrader;
