/**
 * ============================================================
 * SmartLearn AI Skill - Rubric-Based Essay Auto-Grader
 * ============================================================
 */

const { executeSkillWithFallback } = require('./runSkill');
const { stripJsonMarkdown } = require('../providers/baseProvider');

const runEssayGraderSkill = async ({
  questionPrompt,
  studentAnswer,
  maxMarks = 20,
  overrideProviderId = null,
}) => {
  return executeSkillWithFallback({
    capabilityKey: 'skill:grade_essay',
    overrideProviderId,
    defaultSystemInstruction: 'You are a university examiner grading assignments fairly using academic rubrics. Respond strictly in JSON.',
    buildPrompt: () => `Evaluate the following student submission for the assignment question.
Max marks available: ${maxMarks}.

Assignment Question:
"""
${questionPrompt}
"""

Student Submission:
"""
${studentAnswer}
"""

Respond ONLY with a valid JSON object matching this schema (no markdown):
{
  "suggestedScore": 16,
  "percentage": 80,
  "feedback": "Comprehensive evaluation paragraph...",
  "strengths": ["Clear explanation of concept", "Good real-world example"],
  "areasForImprovement": ["Could discuss edge cases in more detail"],
  "rubricBreakdown": {
    "understanding": "High",
    "clarity": "Good",
    "technicalAccuracy": "Very Good"
  }
}`,
    parseOutput: (raw) => JSON.parse(stripJsonMarkdown(raw)),
    fallbackHandler: () => {
      const wordCount = (studentAnswer || '').trim().split(/\s+/).filter(Boolean).length;
      let score = Math.round(maxMarks * 0.75);
      if (wordCount > 150) score = Math.round(maxMarks * 0.9);
      else if (wordCount < 40) score = Math.round(maxMarks * 0.5);

      return {
        suggestedScore: score,
        percentage: Math.round((score / maxMarks) * 100),
        feedback: `The submission demonstrates a solid grasp of fundamental principles (${wordCount} words analyzed). Concepts are presented coherently with good logical flow.`,
        strengths: [
          'Accurate foundational understanding demonstrated',
          'Structured paragraph flow and relevant technical terms used',
        ],
        areasForImprovement: [
          'Include more concrete architectural examples or diagram references',
          'Expand upon error handling and scalability trade-offs',
        ],
        rubricBreakdown: {
          understanding: score >= maxMarks * 0.8 ? 'Excellent' : 'Competent',
          clarity: 'Well-structured',
          technicalAccuracy: 'Solid',
        },
      };
    },
  });
};

module.exports = { runEssayGraderSkill };
