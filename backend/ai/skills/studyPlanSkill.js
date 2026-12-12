/**
 * ============================================================
 * SmartLearn AI Skill - Personalized Study Recommendations
 * ============================================================
 */

const { executeSkillWithFallback } = require('./runSkill');
const { extractJsonPayload } = require('../providers/baseProvider');

/** Normalize and validate AI study recommendation JSON structure. */
const validateAndNormalizeStudyPlan = (raw) => {
  const parsed = JSON.parse(extractJsonPayload(raw, 'object'));
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Study plan response must be a JSON object.');
  }

  const recommendation = String(parsed.recommendation || '').trim();
  if (!recommendation) {
    throw new Error('Study plan missing non-empty recommendation.');
  }

  const focusAreas = Array.isArray(parsed.focusAreas)
    ? parsed.focusAreas.map((x) => String(x || '').trim()).filter(Boolean).slice(0, 5)
    : [];
  const nextSteps = Array.isArray(parsed.nextSteps)
    ? parsed.nextSteps.map((x) => String(x || '').trim()).filter(Boolean).slice(0, 5)
    : [];
  const encouragement =
    String(parsed.encouragement || '').trim() ||
    'Keep steady momentum—small consistent study sessions lead to mastery.';

  return {
    recommendation,
    focusAreas: focusAreas.length
      ? focusAreas
      : ['Review active lesson notes and practice exercises'],
    nextSteps,
    encouragement,
  };
};

/** Data-driven study recommendation fallback grounded in real learner metrics. */
const buildStudyPlanFallback = (performanceData = {}) => {
  const courseTitle = performanceData.courseTitle || 'your enrolled course';
  const progress = Number(performanceData.progress || 0);
  const completedCount = Number(performanceData.completedLessonsCount || 0);
  const totalLessons = Number(performanceData.totalLessons || 0);
  const hasGrades = Boolean(performanceData.hasGrades);
  const avgScore = hasGrades ? Number(performanceData.averageScore || 0) : null;
  const remainingLessons = Array.isArray(performanceData.remainingLessons)
    ? performanceData.remainingLessons.filter(Boolean)
    : [];
  const weakAssessments = Array.isArray(performanceData.weakAssessments)
    ? performanceData.weakAssessments.filter(Boolean)
    : [];

  let recommendation;
  if (weakAssessments.length > 0) {
    const weakNames = weakAssessments.slice(0, 2).map((w) => `"${w.title}" (${w.percentage}%)`).join(', ');
    recommendation = `You have completed ${completedCount}${totalLessons ? ` of ${totalLessons}` : ''} units (${progress}%) in ${courseTitle}${hasGrades ? ` with an average score of ${avgScore}%` : ''}. Prioritize revisiting ${weakNames} before moving further ahead.`;
  } else if (remainingLessons.length > 0) {
    const nextUnit = remainingLessons[0];
    recommendation = `You are at ${progress}% completion in ${courseTitle}${hasGrades ? ` with a ${avgScore}% average assessment score` : ' (no graded assessments recorded yet)'}. Your clearest next step is completing "${nextUnit}" to keep momentum steady.`;
  } else if (progress >= 95) {
    recommendation = `You have covered nearly all material in ${courseTitle} (${progress}%)${hasGrades ? ` with an average score of ${avgScore}%` : ''}. Do a final pass over key summaries and complete any remaining assessments or certificate checks.`;
  } else {
    recommendation = `You are currently at ${progress}% completion in ${courseTitle}${hasGrades ? ` with an average score of ${avgScore}%` : ''}. Continue through the remaining units and reinforce each module with its practice exercises.`;
  }

  const focusAreas = [];
  if (weakAssessments.length > 0) {
    focusAreas.push(`Re-review material for ${weakAssessments[0].title}`);
  }
  if (remainingLessons.length > 0) {
    focusAreas.push(`Complete next unit: ${remainingLessons[0]}`);
  }
  if (remainingLessons.length > 1) {
    focusAreas.push(`Preview upcoming unit: ${remainingLessons[1]}`);
  }
  if (!hasGrades) {
    focusAreas.push('Attempt an upcoming quiz or practice assessment to benchmark comprehension');
  }
  if (focusAreas.length === 0) {
    focusAreas.push(`Consolidate core notes and transcripts in ${courseTitle}`);
    focusAreas.push('Verify all quizzes and written assignments are submitted');
  }

  const nextSteps = [];
  if (remainingLessons[0]) nextSteps.push(`Open and complete "${remainingLessons[0]}"`);
  if (weakAssessments[0]) nextSteps.push(`Review feedback on "${weakAssessments[0].title}"`);
  if (nextSteps.length === 0) {
    nextSteps.push(`Spend 20-30 minutes reviewing ${courseTitle} units`);
  }

  return {
    recommendation,
    focusAreas: focusAreas.slice(0, 4),
    nextSteps,
    encouragement: `Steady progress in ${courseTitle} adds up quickly—one focused session at a time.`,
  };
};

const runStudyPlanSkill = async ({
  performanceData = {},
  extraSystemInstruction = '',
  overrideProviderId = null,
}) => {
  const hasGrades = Boolean(performanceData.hasGrades);
  const remainingLessons = Array.isArray(performanceData.remainingLessons)
    ? performanceData.remainingLessons.slice(0, 8)
    : [];
  const weakAssessments = Array.isArray(performanceData.weakAssessments)
    ? performanceData.weakAssessments.slice(0, 5)
    : [];

  return executeSkillWithFallback({
    capabilityKey: 'skill:recommendations',
    overrideProviderId,
    temperature: 0.25,
    responseFormat: 'json_object',
    extraSystemInstruction,
    defaultSystemInstruction: `You are SmartLearn Academy's Academic Learning Coach.

Strict Telemetry Grounding Rules:
1. Base your advice ONLY on the actual metrics inside <learner_metrics>.
2. Reference the learner's real course title, completion percentage, remaining lesson titles, and low-scoring assessments when available.
3. NEVER invent lesson titles, assessment names, or scores. If "hasGrades" is false, explicitly acknowledge that no assessments have been graded yet rather than assuming a score.
4. Return STRICTLY a valid JSON object matching this exact schema (no markdown):
{
  "recommendation": "2-4 specific, actionable sentences grounded in the learner metrics.",
  "focusAreas": ["Specific focus area 1", "Specific focus area 2", "Specific focus area 3"],
  "nextSteps": ["Immediate step 1", "Immediate step 2"],
  "encouragement": "One concise, genuine motivating sentence."
}`,
    buildPrompt: () => `<learner_metrics>
${JSON.stringify(
  {
    courseTitle: performanceData.courseTitle || 'Enrolled Courses',
    progressPercent: Number(performanceData.progress || 0),
    completedLessonsCount: Number(performanceData.completedLessonsCount || 0),
    totalLessons: Number(performanceData.totalLessons || 0),
    remainingLessons,
    hasGrades,
    averageScorePercent: hasGrades ? Number(performanceData.averageScore || 0) : null,
    weakAssessments,
  },
  null,
  2
)}
</learner_metrics>`,
    parseOutput: validateAndNormalizeStudyPlan,
    fallbackHandler: () => buildStudyPlanFallback(performanceData),
  });
};

module.exports = {
  runStudyPlanSkill,
  validateAndNormalizeStudyPlan,
  buildStudyPlanFallback,
};
