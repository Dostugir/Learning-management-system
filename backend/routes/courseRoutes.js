/**
 * ============================================================
 * SmartLearn LMS - Course Routes
 * ============================================================
 * 
 * Defines endpoints for courses, modules, and lessons.
 * 
 * @module routes/courseRoutes
 */

const express = require('express');
const router = express.Router();
const {
  createCourse,
  getAllCourses,
  getCourseById,
  updateCourse,
  deleteCourse,
  getCoursesByInstructor,
  addModule,
  updateModule,
  deleteModule,
  addLesson,
  updateLesson,
  deleteLesson,
  guardVideoUpload,
  uploadLessonMediaVideo,
} = require('../controllers/courseController');
const { protect, authorize, optionalProtect } = require('../middleware/auth');
const upload = require('../middleware/upload');

const handleVideoMulter = (req, res, next) => {
  upload.uploadMediaVideo.single('video')(req, res, (err) => {
    if (err) {
      return res.status(400).json({
        success: false,
        message: err.message || 'Video upload failed.',
      });
    }
    next();
  });
};

// Public endpoints
router.get('/', getAllCourses);
router.get('/:id', optionalProtect, getCourseById);

// Media upload endpoint (saves raw video inside `backend/media/`)
router.post(
  '/media/upload-video',
  protect,
  authorize('instructor', 'admin'),
  guardVideoUpload,
  handleVideoMulter,
  uploadLessonMediaVideo
);

// Instructor-specific course endpoints
router.get('/instructor/my-courses', protect, authorize('instructor', 'admin'), getCoursesByInstructor);
router.post('/', protect, authorize('instructor', 'admin'), createCourse);
router.put('/:id', protect, authorize('instructor', 'admin'), updateCourse);
router.delete('/:id', protect, authorize('instructor', 'admin'), deleteCourse);

// Module management routes
router.post('/:courseId/modules', protect, authorize('instructor', 'admin'), addModule);
router.put('/modules/:moduleId', protect, authorize('instructor', 'admin'), updateModule);
router.delete('/modules/:moduleId', protect, authorize('instructor', 'admin'), deleteModule);

// Lesson management routes
router.post('/modules/:moduleId/lessons', protect, authorize('instructor', 'admin'), addLesson);
router.put('/lessons/:lessonId', protect, authorize('instructor', 'admin'), updateLesson);
router.delete('/lessons/:lessonId', protect, authorize('instructor', 'admin'), deleteLesson);

module.exports = router;
