/**
 * ============================================================
 * SmartLearn AI Agent - Submission Evaluator Agent
 * ============================================================
 *
 * Runs Rubric Auto-Grading + Plagiarism & Originality Check together
 * in parallel and produces an instructor-ready combined verdict.
 */

const { assertCapabilityEnabled } = require('../capabilityManager');
const { safeNumber } = require('../providers/baseProvider');
const { buildCourseContextForAI } = require('../utils/courseContext');
const { runEssayGraderSkill } = require('../skills/essayGraderSkill');
const { runPlagiarismCheckSkill } = require('../skills/plagiarismCheckSkill');

const runEvaluatorAgent = async (
  { questionPrompt, rubric = '', studentAnswer, courseId = null, maxMarks = 20 },
  user
) => {
  const agentCap = await assertCapabilityEnabled('agent:evaluator');

  if (!questionPrompt || !String(questionPrompt).trim() || !studentAnswer || !String(studentAnswer).trim()) {
    const err = new Error('Both questionPrompt and studentAnswer are required.');
    err.statusCode = 400;
    throw err;
  }

  const safeMax = safeNumber(maxMarks, 20, 1, 1000);
  let referenceTexts = [];
  if (courseId) {
    const ctx = await buildCourseContextForAI({ user, courseId, maxChars: 10000 });
    if (ctx.ok && ctx.contextText) {
      referenceTexts = [ctx.contextText];
    }
  }

  const [gradeRes, plagRes] = await Promise.all([
    runEssayGraderSkill({
      questionPrompt,
      rubric,
      studentAnswer,
      maxMarks: safeMax,
      extraSystemInstruction: agentCap.systemPromptOverride,
      overrideProviderId: agentCap.preferredProviderId,
    }),
    runPlagiarismCheckSkill({
      text: studentAnswer,
      referenceTexts,
      extraSystemInstruction: agentCap.systemPromptOverride,
      overrideProviderId: agentCap.preferredProviderId,
    }),
  ]);

  const evaluation = gradeRes.data;
  const report = plagRes.data;
  const integrityClear = report?.isAcceptable !== false && Number(report?.originalityScore ?? 100) >= 70;
  const usedFallback = Boolean(gradeRes.meta?.usedFallback || plagRes.meta?.usedFallback);

  let summary = integrityClear
    ? 'Integrity check cleared — recommended rubric score is ready for instructor review.'
    : 'Integrity warning — review similarity score and flagged phrases before awarding final marks.';
  if (usedFallback) {
    summary += ' (Heuristic fallback contributed to this evaluation; verify manually.)';
  }

  return {
    evaluation,
    report,
    verdict: {
      recommendedScore: evaluation?.suggestedScore ?? 0,
      maxMarks: safeMax,
      percentage: evaluation?.percentage ?? 0,
      integrityClear,
      summary,
    },
    meta: {
      agent: 'agent:evaluator',
      skillsInvoked: ['skill:grade_essay', 'skill:plagiarism'],
      providerUsed: gradeRes.meta.providerUsed,
      modelUsed: gradeRes.meta.modelUsed,
      usedFallback,
    },
  };
};

module.exports = { runEvaluatorAgent };
