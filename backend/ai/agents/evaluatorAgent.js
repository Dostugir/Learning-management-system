/**
 * ============================================================
 * SmartLearn AI Agent - Submission Evaluator Agent
 * ============================================================
 *
 * Runs Rubric Auto-Grading + Plagiarism & Originality Check together
 * in parallel and produces an instructor-ready combined verdict.
 */

const { assertCapabilityEnabled } = require('../capabilityManager');
const { runEssayGraderSkill } = require('../skills/essayGraderSkill');
const { runPlagiarismCheckSkill } = require('../skills/plagiarismCheckSkill');

const runEvaluatorAgent = async ({
  questionPrompt,
  studentAnswer,
  maxMarks = 20,
}) => {
  const agentCap = await assertCapabilityEnabled('agent:evaluator');

  if (!questionPrompt || !studentAnswer) {
    const err = new Error('Both questionPrompt and studentAnswer are required.');
    err.statusCode = 400;
    throw err;
  }

  const [gradeRes, plagRes] = await Promise.all([
    runEssayGraderSkill({
      questionPrompt,
      studentAnswer,
      maxMarks: Number(maxMarks) || 20,
      overrideProviderId: agentCap.preferredProviderId,
    }),
    runPlagiarismCheckSkill({
      text: studentAnswer,
      overrideProviderId: agentCap.preferredProviderId,
    }),
  ]);

  const evaluation = gradeRes.data;
  const report = plagRes.data;
  const integrityClear = report?.isAcceptable !== false && Number(report?.originalityScore ?? 100) >= 60;

  return {
    evaluation,
    report,
    verdict: {
      recommendedScore: evaluation?.suggestedScore ?? 0,
      maxMarks: Number(maxMarks) || 20,
      percentage: evaluation?.percentage ?? 0,
      integrityClear,
      summary: integrityClear
        ? 'Integrity verified — recommended rubric score is cleared for publishing.'
        : 'Integrity warning — review similarity score and flagged phrases before awarding final marks.',
    },
    meta: {
      agent: 'agent:evaluator',
      skillsInvoked: ['skill:grade_essay', 'skill:plagiarism'],
      providerUsed: gradeRes.meta.providerUsed,
      modelUsed: gradeRes.meta.modelUsed,
      usedFallback: gradeRes.meta.usedFallback && plagRes.meta.usedFallback,
    },
  };
};

module.exports = { runEvaluatorAgent };
