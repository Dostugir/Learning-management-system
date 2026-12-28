/**
 * ============================================================
 * SmartLearn LMS - Assessment Routes
 * ============================================================
 * 
 * Defines endpoints for assessments (quizzes, assignments, exams)
 * and question creation/editing.
 * 
 * @module routes/assessmentRoutes
 */

const express = require('express');
const router = express.Router();
const {
  createAssessment,
  getAssessmentsByCourse,
  getAssessmentById,
  updateAssessment,
  deleteAssessment,
  autoAssignModulesForCourse,
  addQuestion,
  updateQuestion,
  deleteQuestion,
} = require('../controllers/assessmentController');
const { protect, authorize } = require('../middleware/auth');

router.use(protect);

router.post('/', authorize('instructor', 'admin'), createAssessment);
router.get('/course/:courseId', getAssessmentsByCourse);
router.post('/course/:courseId/auto-assign-modules', authorize('instructor', 'admin'), autoAssignModulesForCourse);
router.get('/:id', getAssessmentById);
router.put('/:id', authorize('instructor', 'admin'), updateAssessment);
router.delete('/:id', authorize('instructor', 'admin'), deleteAssessment);

// Questions
router.post('/:assessmentId/questions', authorize('instructor', 'admin'), addQuestion);
router.put('/questions/:questionId', authorize('instructor', 'admin'), updateQuestion);
router.delete('/questions/:questionId', authorize('instructor', 'admin'), deleteQuestion);

module.exports = router;
