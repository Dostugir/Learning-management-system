/**
 * ============================================================
 * SmartLearn LMS - AI Feature Routes
 * ============================================================
 * 
 * Defines endpoints for Google Gemini AI features:
 * - Course chatbot (RAG)
 * - Auto quiz question generator
 * - Content summarizer
 * - Personalized learning recommendations
 * - AI Essay Auto-Grader (with rubrics)
 * - AI Plagiarism & Originality Checker
 * 
 * @module routes/aiRoutes
 */

const express = require('express');
const router = express.Router();
const {
  chatWithAI,
  generateQuiz,
  summarizeContent,
  getRecommendations,
  gradeEssayWithAI,
  checkPlagiarismWithAI,
} = require('../controllers/aiController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);

// Student & Shared accessible
router.post('/chat', chatWithAI);
router.post('/summarize', summarizeContent);
router.post('/recommendations', getRecommendations);
router.post('/check-plagiarism', checkPlagiarismWithAI);

// Instructor only
router.post('/generate-quiz', authorize('instructor', 'admin'), generateQuiz);
router.post('/grade-essay', authorize('instructor', 'admin'), gradeEssayWithAI);

module.exports = router;
