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

module.exports = {
  runRagTutorSkill,
  runQuizGeneratorSkill,
  runSummarizeSkill,
  runStudyPlanSkill,
  runEssayGraderSkill,
  runPlagiarismCheckSkill,
};
