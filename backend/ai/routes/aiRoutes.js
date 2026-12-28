/**
 * ============================================================
 * SmartLearn AI System - User & Instructor AI Routes (`/api/ai`)
 * ============================================================
 */

const express = require('express');
const router = express.Router();
const {
  getAICapabilities,
  runAIAgent,
  chatWithAI,
  generateQuiz,
  summarizeContent,
  getRecommendations,
  gradeEssayWithAI,
  checkPlagiarismWithAI,
  writeWithAI,
  generateAssignment,
} = require('../controllers/aiController');
const { protect, authorize } = require('../../middleware/auth');

router.use(protect);

// Discovery & multi-skill agent orchestrator
router.get('/capabilities', getAICapabilities);
router.post('/agents/run', runAIAgent);

// Student & Shared AI skills
router.post('/chat', chatWithAI);
router.post('/summarize', summarizeContent);
router.post('/recommendations', getRecommendations);
router.post('/check-plagiarism', checkPlagiarismWithAI);
router.post('/write', writeWithAI);

// Instructor / Admin AI skills
router.post('/generate-quiz', authorize('instructor', 'admin'), generateQuiz);
router.post('/generate-assignment', authorize('instructor', 'admin'), generateAssignment);
router.post('/grade-essay', authorize('instructor', 'admin'), gradeEssayWithAI);

module.exports = router;
