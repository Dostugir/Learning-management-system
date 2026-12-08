/**
 * ============================================================
 * SmartLearn AI Skill - Automated Quiz Generator
 * ============================================================
 */

const { executeSkillWithFallback } = require('./runSkill');
const { stripJsonMarkdown } = require('../providers/baseProvider');

const runQuizGeneratorSkill = async ({
  content,
  count = 5,
  difficulty = 'medium',
  overrideProviderId = null,
}) => {
  return executeSkillWithFallback({
    capabilityKey: 'skill:quiz',
    overrideProviderId,
    defaultSystemInstruction: 'You are an expert educational assessment designer. Always return valid JSON arrays.',
    buildPrompt: () => `Generate exactly ${count} multiple-choice questions (MCQs) of ${difficulty} difficulty based on the following text:
"""
${String(content || '').slice(0, 3000)}
"""

Respond strictly with a valid JSON array of objects (no markdown code fences). Schema:
[
  {
    "questionText": "Question string here?",
    "type": "mcq",
    "options": [
      { "text": "Option A", "isCorrect": false },
      { "text": "Option B", "isCorrect": true },
      { "text": "Option C", "isCorrect": false },
      { "text": "Option D", "isCorrect": false }
    ],
    "marks": 5,
    "explanation": "Brief explanation of why the correct option is right"
  }
]`,
    parseOutput: (raw) => {
      const parsed = JSON.parse(stripJsonMarkdown(raw));
      if (!Array.isArray(parsed) || parsed.length === 0) {
        throw new Error('Invalid JSON question array returned from AI');
      }
      return parsed;
    },
    fallbackHandler: () => [
      {
        questionText: 'Which of the following is a key objective covered in this module?',
        type: 'mcq',
        options: [
          { text: 'Understanding core architectural principles', isCorrect: true },
          { text: 'Ignoring database normalization', isCorrect: false },
          { text: 'Bypassing role-based authentication', isCorrect: false },
          { text: 'Hardcoding sensitive API keys in the client', isCorrect: false },
        ],
        marks: 5,
        explanation: 'Understanding architectural principles ensures maintainability and scalability in software projects.',
      },
      {
        questionText: 'In standard RESTful API conventions, which HTTP verb is used to update existing data?',
        type: 'mcq',
        options: [
          { text: 'GET', isCorrect: false },
          { text: 'PUT or PATCH', isCorrect: true },
          { text: 'DELETE', isCorrect: false },
          { text: 'TRACE', isCorrect: false },
        ],
        marks: 5,
        explanation: 'PUT replaces an entire resource, while PATCH modifies specific attributes.',
      },
      {
        questionText: 'True or False: Role-Based Access Control (RBAC) ensures students cannot access administrative panels.',
        type: 'truefalse',
        options: [
          { text: 'True', isCorrect: true },
          { text: 'False', isCorrect: false },
        ],
        marks: 5,
        explanation: 'RBAC enforces authorization checks on routes so only authorized roles can perform sensitive operations.',
      },
    ].slice(0, Math.max(1, Number(count) || 3)),
  });
};

module.exports = { runQuizGeneratorSkill };
