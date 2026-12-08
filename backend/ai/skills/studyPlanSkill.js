/**
 * ============================================================
 * SmartLearn AI Skill - Personalized Study Recommendations
 * ============================================================
 */

const { executeSkillWithFallback } = require('./runSkill');
const { stripJsonMarkdown } = require('../providers/baseProvider');

const runStudyPlanSkill = async ({ performanceData = {}, overrideProviderId = null }) => {
  return executeSkillWithFallback({
    capabilityKey: 'skill:recommendations',
    overrideProviderId,
    defaultSystemInstruction: 'You are an encouraging academic mentor. Return strictly valid JSON.',
    buildPrompt: () => `Analyze this student learning profile:
- Overall Progress: ${performanceData.progress || 0}%
- Average Assessment Score: ${performanceData.averageScore || 0}%
- Completed Lessons: ${performanceData.completedLessonsCount || 0}
- Course: ${performanceData.courseTitle || 'Current Course'}

Provide personalized recommendations for what the student should focus on next. Return ONLY raw JSON:
{
  "recommendation": "Main advice paragraph",
  "focusAreas": ["Area 1", "Area 2", "Area 3"],
  "encouragement": "Short motivational sentence"
}`,
    parseOutput: (raw) => JSON.parse(stripJsonMarkdown(raw)),
    fallbackHandler: () => {
      const score = performanceData.averageScore || 0;
      return {
        recommendation:
          score >= 80
            ? 'Excellent job! You are demonstrating strong mastery. Challenge yourself with advanced quizzes and contribute to course discussions.'
            : 'Good progress! Consider revisiting previous lessons before attempting new assessments to solidify your understanding.',
        focusAreas: [
          'Review module quizzes where scores were under 75%',
          'Engage in discussion forums to ask peers and instructors questions',
          'Download and review supplementary lecture notes',
        ],
        encouragement: 'Consistency is key to mastering software engineering and learning systems!',
      };
    },
  });
};

module.exports = { runStudyPlanSkill };
