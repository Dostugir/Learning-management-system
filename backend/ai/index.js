/**
 * ============================================================
 * SmartLearn AI System - Unified Facade (`backend/ai`)
 * ============================================================
 *
 * Modular AI subsystem housing:
 * - providers/ : Multi-vendor adapters (Gemini, OpenAI, Anthropic, OpenAI-Compatible) & dynamic router
 * - skills/    : Atomic educational AI capabilities
 * - agents/    : Orchestrated multi-skill AI workflows
 * - controllers & routes : User/Instructor APIs & Admin Model/Key Management APIs
 */

const providers = require('./providers/providerRouter');
const baseProvider = require('./providers/baseProvider');
const skills = require('./skills');
const agents = require('./agents');
const capabilityManager = require('./capabilityManager');

// Backward-compatible wrappers returning unwrapped payloads cleanly
const generateResponse = async (userQuestion, courseContext = '', courseTitle = 'this course') => {
  const { data } = await skills.runRagTutorSkill({
    question: userQuestion,
    courseContext,
    courseTitle,
  });
  return data;
};

const generateQuizQuestions = async (content, count = 5, difficulty = 'medium') => {
  const { data } = await skills.runQuizGeneratorSkill({ content, count, difficulty });
  return data;
};

const summarizeText = async (text) => {
  const { data } = await skills.runSummarizeSkill({ text });
  return data;
};

const getStudyRecommendations = async (performanceData) => {
  const { data } = await skills.runStudyPlanSkill({ performanceData });
  return data;
};

const gradeAssignmentWithAI = async (promptQuestion, studentAnswer, maxMarks = 20) => {
  const { data } = await skills.runEssayGraderSkill({
    questionPrompt: promptQuestion,
    studentAnswer,
    maxMarks,
  });
  return data;
};

const checkPlagiarism = async (text) => {
  const { data } = await skills.runPlagiarismCheckSkill({ text });
  return data;
};

module.exports = {
  providers,
  baseProvider,
  skills,
  agents,
  capabilityManager,
  // Legacy helpers
  generateResponse,
  generateQuizQuestions,
  summarizeText,
  getStudyRecommendations,
  gradeAssignmentWithAI,
  checkPlagiarism,
};
