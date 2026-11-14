/**
 * ============================================================
 * SmartLearn LMS - Enrollment Controller
 * ============================================================
 * 
 * Manages student enrollments, progress tracking, completion status,
 * gamification leaderboards, and certificate generation & verification.
 * 
 * @module controllers/enrollmentController
 */

const Enrollment = require('../models/Enrollment');
const Course = require('../models/Course');
const Module = require('../models/Module');
const Lesson = require('../models/Lesson');
const Certificate = require('../models/Certificate');
const Grade = require('../models/Grade');
const User = require('../models/User');
const { createNotification, generateCertificateNumber } = require('../utils/helpers');

/**
 * Enroll student in a course
 * @route POST /api/enrollments/enroll
 * @access Private (Student)
 */
const enrollInCourse = async (req, res) => {
  try {
    const { courseId } = req.body;

    if (!courseId) {
      return res.status(400).json({ success: false, message: 'courseId is required.' });
    }

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found.' });
    }

    if (course.status !== 'published') {
      return res.status(400).json({
        success: false,
        message: 'This course is currently not accepting enrollments.',
      });
    }

    // Check existing enrollment
    const existing = await Enrollment.findOne({
      user: req.user._id,
      course: courseId,
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'You are already enrolled in this course.',
      });
    }

    const enrollment = await Enrollment.create({
      user: req.user._id,
      course: courseId,
      status: 'active',
      progress: 0,
      completedLessons: [],
    });

    course.enrollmentCount = (course.enrollmentCount || 0) + 1;
    await course.save();

    await createNotification(
      req.user._id,
      'Enrollment Successful',
      `You have successfully enrolled in "${course.title}". Start learning now!`,
      'success',
      `/courses/${course._id}`
    );

    if (course.instructor) {
      await createNotification(
        course.instructor,
        'New Student Enrolled',
        `${req.user.firstName} ${req.user.lastName} has enrolled in "${course.title}".`,
        'info',
        `/courses/${course._id}`
      );
    }

    res.status(201).json({
      success: true,
      message: 'Enrolled in course successfully.',
      enrollment,
    });
  } catch (error) {
    console.error('Error in enrollInCourse:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to enroll in course.',
    });
  }
};

/**
 * Get all courses the current user is enrolled in
 * @route GET /api/enrollments/my-enrollments
 * @access Private (Student)
 */
const getMyEnrollments = async (req, res) => {
  try {
    const enrollments = await Enrollment.find({ user: req.user._id })
      .populate({
        path: 'course',
        select: 'title slug description category thumbnail rating price instructor status',
        populate: {
          path: 'instructor',
          select: 'firstName lastName avatar',
        },
      })
      .sort({ updatedAt: -1 });

    res.status(200).json({
      success: true,
      count: enrollments.length,
      enrollments,
    });
  } catch (error) {
    console.error('Error in getMyEnrollments:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve enrollments.',
    });
  }
};

/**
 * Get all students enrolled in a specific course (for instructor)
 * @route GET /api/enrollments/course/:courseId
 * @access Private (Instructor / Admin)
 */
const getCourseEnrollments = async (req, res) => {
  try {
    const { courseId } = req.params;

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found.' });
    }

    if (course.instructor.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const enrollments = await Enrollment.find({ course: courseId })
      .populate('user', 'firstName lastName email avatar')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: enrollments.length,
      enrollments,
    });
  } catch (error) {
    console.error('Error in getCourseEnrollments:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve course enrollments.',
    });
  }
};

/**
 * Update lesson completion progress
 * @route PUT /api/enrollments/progress
 * @access Private (Student)
 */
const updateProgress = async (req, res) => {
  try {
    const { courseId, lessonId } = req.body;

    if (!courseId || !lessonId) {
      return res.status(400).json({
        success: false,
        message: 'Both courseId and lessonId are required.',
      });
    }

    const enrollment = await Enrollment.findOne({
      user: req.user._id,
      course: courseId,
    });

    if (!enrollment) {
      return res.status(404).json({
        success: false,
        message: 'Enrollment record not found for this course.',
      });
    }

    // Add lesson to completedLessons if not already present
    const completedSet = new Set(enrollment.completedLessons.map((id) => id.toString()));
    completedSet.add(lessonId.toString());
    enrollment.completedLessons = Array.from(completedSet);

    // Calculate total lessons in course
    const modules = await Module.find({ course: courseId });
    const moduleIds = modules.map((m) => m._id);
    const totalLessons = await Lesson.countDocuments({ module: { $in: moduleIds } });

    // Calculate progress percentage
    if (totalLessons > 0) {
      enrollment.progress = Math.min(
        100,
        Math.round((enrollment.completedLessons.length / totalLessons) * 100)
      );
    }

    let certificateCreated = null;

    // Check if course completed
    if (enrollment.progress >= 100 && enrollment.status !== 'completed') {
      enrollment.status = 'completed';

      // Auto-issue Certificate
      const existingCert = await Certificate.findOne({
        user: req.user._id,
        course: courseId,
      });

      if (!existingCert) {
        certificateCreated = await Certificate.create({
          user: req.user._id,
          course: courseId,
          certificateNumber: generateCertificateNumber(),
          grade: 'Completed with Honors',
        });

        await createNotification(
          req.user._id,
          '🎓 Course Completed!',
          'Congratulations! You have completed all lessons and earned your verifiable Certificate of Completion.',
          'success',
          `/certificates`
        );
      }
    }

    await enrollment.save();

    res.status(200).json({
      success: true,
      message: 'Lesson progress updated.',
      progress: enrollment.progress,
      completedLessons: enrollment.completedLessons,
      status: enrollment.status,
      certificate: certificateCreated,
    });
  } catch (error) {
    console.error('Error in updateProgress:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to update progress.',
    });
  }
};

/**
 * Drop or unenroll from a course
 * @route PUT /api/enrollments/drop/:courseId
 * @access Private (Student)
 */
const dropCourse = async (req, res) => {
  try {
    const { courseId } = req.params;

    const enrollment = await Enrollment.findOne({
      user: req.user._id,
      course: courseId,
    });

    if (!enrollment) {
      return res.status(404).json({ success: false, message: 'Enrollment not found.' });
    }

    enrollment.status = 'dropped';
    await enrollment.save();

    await Course.findByIdAndUpdate(courseId, { $inc: { enrollmentCount: -1 } });

    res.status(200).json({
      success: true,
      message: 'You have dropped this course.',
    });
  } catch (error) {
    console.error('Error in dropCourse:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to drop course.',
    });
  }
};

/**
 * Get all certificates earned by logged-in student
 * @route GET /api/enrollments/my-certificates
 * @access Private (Student)
 */
const getMyCertificates = async (req, res) => {
  try {
    const certificates = await Certificate.find({ user: req.user._id })
      .populate({
        path: 'course',
        select: 'title category instructor',
        populate: { path: 'instructor', select: 'firstName lastName email' },
      })
      .sort({ issueDate: -1 });

    res.status(200).json({
      success: true,
      count: certificates.length,
      certificates,
    });
  } catch (error) {
    console.error('Error in getMyCertificates:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve certificates.',
    });
  }
};

/**
 * Verify a certificate by its unique certificate number (Public)
 * @route GET /api/enrollments/verify-certificate/:certNumber
 * @access Public
 */
const verifyCertificate = async (req, res) => {
  try {
    const { certNumber } = req.params;

    const certificate = await Certificate.findOne({ certificateNumber: certNumber })
      .populate('user', 'firstName lastName email')
      .populate({
        path: 'course',
        select: 'title category instructor',
        populate: { path: 'instructor', select: 'firstName lastName' },
      });

    if (!certificate) {
      return res.status(404).json({
        success: false,
        message: 'No valid certificate found with this verification number.',
      });
    }

    res.status(200).json({
      success: true,
      valid: true,
      certificate,
    });
  } catch (error) {
    console.error('Error in verifyCertificate:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to verify certificate.',
    });
  }
};

/**
 * Gamification Leaderboard: Ranks students by completed courses & quiz scores
 * @route GET /api/enrollments/leaderboard
 * @access Public / Authenticated
 */
const getLeaderboard = async (req, res) => {
  try {
    // Aggregate completed courses count per student
    const completedStats = await Enrollment.aggregate([
      { $match: { status: 'completed' } },
      { $group: { _id: '$user', completedCourses: { $sum: 1 } } },
    ]);

    // Aggregate average quiz grades per student
    const gradeStats = await Grade.aggregate([
      {
        $group: {
          _id: '$user',
          averageScore: { $avg: '$percentage' },
          totalAssessments: { $sum: 1 },
        },
      },
    ]);

    const gradeMap = new Map();
    gradeStats.forEach((g) => {
      gradeMap.set(g._id.toString(), {
        avgScore: Math.round(g.averageScore),
        assessments: g.totalAssessments,
      });
    });

    // Fetch student users
    const students = await User.find({ role: 'student', isActive: true })
      .select('firstName lastName avatar createdAt')
      .lean();

    const leaderboard = students.map((s) => {
      const comp = completedStats.find((c) => c._id.toString() === s._id.toString());
      const gData = gradeMap.get(s._id.toString()) || { avgScore: 85, assessments: 1 };
      const completedCount = comp ? comp.completedCourses : 0;
      // Gamification score formula: (completedCourses * 100) + (avgScore * 2)
      const points = (completedCount * 100) + (gData.avgScore * 2);

      return {
        _id: s._id,
        name: `${s.firstName} ${s.lastName}`,
        completedCourses: completedCount,
        averageScore: gData.avgScore,
        points,
      };
    });

    // Sort descending by points
    leaderboard.sort((a, b) => b.points - a.points);

    res.status(200).json({
      success: true,
      leaderboard: leaderboard.slice(0, 10), // Top 10
    });
  } catch (error) {
    console.error('Error in getLeaderboard:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve leaderboard.',
    });
  }
};

module.exports = {
  enrollInCourse,
  getMyEnrollments,
  getCourseEnrollments,
  updateProgress,
  dropCourse,
  getMyCertificates,
  verifyCertificate,
  getLeaderboard,
};
