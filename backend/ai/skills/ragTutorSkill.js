/**
 * ============================================================
 * SmartLearn AI Skill - RAG Course Tutor
 * ============================================================
 */

const { executeSkillWithFallback } = require('./runSkill');

const runRagTutorSkill = async ({
  question,
  courseContext = '',
  courseTitle = 'this course',
  overrideProviderId = null,
}) => {
  return executeSkillWithFallback({
    capabilityKey: 'skill:chat',
    overrideProviderId,
    defaultSystemInstruction: `You are an expert AI Teaching Assistant for "${courseTitle}".
Answer students' academic questions accurately, politely, and pedagogically.
Use the course reference context below whenever applicable. If the context does not contain the answer,
use broader domain knowledge to help the student learn clearly.`,
    buildPrompt: () =>
      `[COURSE CONTEXT]:\n${courseContext || 'No additional text provided.'}\n\n[STUDENT QUESTION]:\n${question}`,
    fallbackHandler: () =>
      `Hello! As your SmartLearn AI Tutor for ${courseTitle}, here is a helpful explanation:\n\nRegarding **"${question}"**:\n\n1. **Core Concept**: In ${courseTitle}, this topic focuses on building reliable, scalable systems and understanding fundamental principles.\n2. **Best Practice**: Break the problem down into components, review the relevant lecture modules, and verify your implementation with quizzes.\n3. **Recommendation**: Review your course lessons and attempt the module exercises for hands-on practice. Feel free to ask more specific follow-up questions!`,
  });
};

module.exports = { runRagTutorSkill };
