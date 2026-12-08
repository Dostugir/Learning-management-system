/**
 * ============================================================
 * SmartLearn AI System - Skills Registry
 * ============================================================
 */

const { runRagTutorSkill } = require('./ragTutorSkill');
const { runQuizGeneratorSkill } = require('./quizGeneratorSkill');
const { runSummarizeSkill } = require('./summarizeSkill');
const { runStudyPlanSkill } = require('./studyPlanSkill');
const { runEssayGraderSkill } = require('./essayGraderSkill');
const { runPlagiarismCheckSkill } = require('./plagiarismCheckSkill');

const SKILL_RUNNERS = {
  'skill:chat': runRagTutorSkill,
  'skill:quiz': runQuizGeneratorSkill,
  'skill:summarize': runSummarizeSkill,
  'skill:recommendations': runStudyPlanSkill,
  'skill:grade_essay': runEssayGraderSkill,
  'skill:plagiarism': runPlagiarismCheckSkill,
};

module.exports = {
  SKILL_RUNNERS,
  runRagTutorSkill,
  runQuizGeneratorSkill,
  runSummarizeSkill,
  runStudyPlanSkill,
  runEssayGraderSkill,
  runPlagiarismCheckSkill,
};
