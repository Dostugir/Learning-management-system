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
const { runAiWriterSkill } = require('./aiWriterSkill');
const { runAssignmentGeneratorSkill } = require('./assignmentGeneratorSkill');

module.exports = {
  runRagTutorSkill,
  runQuizGeneratorSkill,
  runSummarizeSkill,
  runStudyPlanSkill,
  runEssayGraderSkill,
  runPlagiarismCheckSkill,
  runAiWriterSkill,
  runAssignmentGeneratorSkill,
};
