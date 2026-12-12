/**
 * ============================================================
 * SmartLearn Academy - Enrollment, Study Goals & Notes Controller
 * ============================================================
 */

const Enrollment = require('../models/Enrollment');
const Course = require('../models/Course');
const Module = require('../models/Module');
const Lesson = require('../models/Lesson');
const Certificate = require('../models/Certificate');
const Grade = require('../models/Grade');
const User = require('../models/User');
const LessonNote = require('../models/LessonNote');
const Order = require('../models/Order');
const { createNotification, generateCertificateNumber } = require('../utils/helpers');
const { queueUserEmail } = require('../services/mailer');
const { getPlatformSettings } = require('../utils/settingsHelper');

/**
 * Enroll student in a course (supports Free Audit or Verified Track for free courses)
 * @route POST /api/enrollments/enroll
 * @access Private (Student)
 */
const enrollInCourse = async (req, res) => {
  try {
    const { courseId, trackType = 'verified' } = req.body;

    if (!courseId) {
      return res.status(400).json({ success: false, message: 'courseId is required.' });
    }

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found.' });
    }

    const settings = await getPlatformSettings();
    if (
      course.status !== 'published' ||
      (settings.requireAdminCourseApproval && course.approvalStatus !== 'approved')
    ) {
      return res.status(400).json({
        success: false,
        message: 'This course is currently not accepting enrollments.',
      });
    }

    const normalizedTrack = trackType === 'audit' ? 'audit' : 'verified';

    if (Number(course.price) > 0 && normalizedTrack === 'verified') {
      return res.status(400).json({
        success: false,
        message: 'Paid verified track requires checkout completion.',
      });
    }

    if (normalizedTrack === 'audit' && course.auditAvailable === false) {
      return res.status(400).json({
        success: false,
        message: 'Free audit track is not enabled for this course.',
      });
    }

    const existing = await Enrollment.findOne({
      user: req.user._id,
      course: courseId,
    });

    if (existing && existing.status !== 'dropped') {
      return res.status(400).json({
        success: false,
        message: 'You are already enrolled in this course.',
      });
    }

    let enrollment;
    if (existing && existing.status === 'dropped') {
      existing.status = 'active';
      existing.trackType = normalizedTrack;
      await existing.save();
      enrollment = existing;
    } else {
      enrollment = await Enrollment.create({
        user: req.user._id,
        course: courseId,
        status: 'active',
        progress: 0,
        completedLessons: [],
        trackType: normalizedTrack,
        weeklyGoalLessons: 3,
      });
    }

    course.enrollmentCount = (course.enrollmentCount || 0) + 1;
    await course.save();

    await createNotification(
      req.user._id,
      normalizedTrack === 'audit' ? 'Audit Track Active' : 'Enrollment Successful',
      `You enrolled in "${course.title}" (${normalizedTrack === 'audit' ? 'Free Audit Track' : 'Verified Track'}).`,
      'success',
      `/course/${course._id}/learn`
    );

    if (course.instructor) {
      await createNotification(
        course.instructor,
        'New Student Enrolled',
        `${req.user.firstName} ${req.user.lastName} joined "${course.title}" (${normalizedTrack}).`,
        'info',
        `/courses/${course._id}`
      );
    }

    res.status(201).json({
      success: true,
      message:
        normalizedTrack === 'audit'
          ? 'Enrolled in Free Audit track! Upgrade anytime for graded exams & certificate.'
          : 'Enrolled in course successfully.',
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
 * Get all courses the current user is enrolled in (with certificate lookup)
 * @route GET /api/enrollments/my-enrollments
 * @access Private
 */
const getMyEnrollments = async (req, res) => {
  try {
    const enrollments = await Enrollment.find({ user: req.user._id })
      .populate({
        path: 'course',
        select:
          'title slug description category thumbnail rating price instructor status level durationWeeks effortHours institutionName credentialType',
        populate: {
          path: 'instructor',
          select: 'firstName lastName avatar',
        },
      })
      .sort({ updatedAt: -1 });

    const certs = await Certificate.find({ user: req.user._id }).lean();
    const certByCourse = new Map();
    certs.forEach((c) => {
      certByCourse.set(c.course.toString(), c.certificateNumber);
    });

    const enriched = enrollments.map((e) => {
      const obj = e.toObject();
      const courseIdStr = obj.course?._id ? obj.course._id.toString() : obj.course?.toString();
      obj.certificateNumber = certByCourse.get(courseIdStr) || null;
      return obj;
    });

    res.status(200).json({
      success: true,
      count: enriched.length,
      enrollments: enriched,
    });
  } catch (error) {
    console.error('Error in getMyEnrollments:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve enrollments.',
    });
  }
};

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
    if (enrollment.status === 'dropped') {
      return res.status(403).json({ success: false, message: 'Re-enroll in this course to continue.' });
    }

    // The lesson must belong to this course and already be released
    const progressLesson = await Lesson.findById(lessonId);
    const progressModule = progressLesson ? await Module.findById(progressLesson.module) : null;
    if (!progressModule || String(progressModule.course) !== String(courseId)) {
      return res.status(400).json({ success: false, message: 'Lesson does not belong to this course.' });
    }
    if (progressLesson.releaseAt && new Date(progressLesson.releaseAt) > new Date()) {
      return res.status(403).json({ success: false, message: 'This lecture has not been released yet.' });
    }

    const completedSet = new Set((enrollment.completedLessons || []).map((id) => id.toString()));
    completedSet.add(lessonId.toString());
    enrollment.completedLessons = Array.from(completedSet);
    enrollment.lastAccessedLesson = lessonId.toString();

    const modules = await Module.find({ course: courseId });
    const moduleIds = modules.map((m) => m._id);
    const totalLessons =
      moduleIds.length > 0 ? await Lesson.countDocuments({ module: { $in: moduleIds } }) : 0;

    if (totalLessons > 0) {
      enrollment.progress = Math.min(
        100,
        Math.round((enrollment.completedLessons.length / totalLessons) * 100)
      );
    }

    let certificateCreated = null;

    if (enrollment.progress >= 100 && enrollment.status !== 'completed') {
      enrollment.status = 'completed';

      if (enrollment.trackType !== 'audit') {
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
            'Course Completed — Certificate Issued',
            'Congratulations! You completed all modules and unlocked your verifiable credential.',
            'success',
            `/certificate/${certificateCreated.certificateNumber}`
          );
          {
            const certCourse = await Course.findById(courseId);
            const appUrl = (process.env.CLIENT_URL || 'http://localhost:5173').split(',')[0].trim();
            queueUserEmail('certificate.issued', req.user, {
              courseTitle: certCourse?.title || 'your course',
              certificateNumber: certificateCreated.certificateNumber,
              certificateUrl: `${appUrl}/certificate/${certificateCreated.certificateNumber}`,
            });
          }
        }
      }
    }

    await enrollment.save();

    res.status(200).json({
      success: true,
      message: 'Lesson progress updated.',
      progress: enrollment.progress,
      completedLessons: enrollment.completedLessons,
      status: enrollment.status,
      trackType: enrollment.trackType || 'verified',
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
 * Update student's weekly lesson target goal
 * @route PUT /api/enrollments/goal
 * @access Private (Student)
 */
const updateStudyGoal = async (req, res) => {
  try {
    const weeklyGoalLessons = Math.min(20, Math.max(1, Number(req.body.weeklyGoalLessons) || 3));
    await Enrollment.updateMany({ user: req.user._id }, { weeklyGoalLessons });

    res.status(200).json({
      success: true,
      weeklyGoalLessons,
      message: `Weekly learning target updated to ${weeklyGoalLessons} lessons/week.`,
    });
  } catch (error) {
    console.error('Error in updateStudyGoal:', error);
    res.status(500).json({ success: false, message: 'Failed to update study goal.' });
  }
};

/**
 * Retrieve personal study notes for a lesson
 * @route GET /api/enrollments/notes/:lessonId
 * @access Private
 */
const getLessonNote = async (req, res) => {
  try {
    const note = await LessonNote.findOne({
      user: req.user._id,
      lesson: req.params.lessonId,
    });

    res.status(200).json({
      success: true,
      note: note ? note.content : '',
      updatedAt: note ? note.updatedAt : null,
    });
  } catch (error) {
    console.error('Error in getLessonNote:', error);
    res.status(500).json({ success: false, message: 'Failed to load lesson note.' });
  }
};

/**
 * Save or update personal study notes for a lesson
 * @route PUT /api/enrollments/notes/:lessonId
 * @access Private
 */
const saveLessonNote = async (req, res) => {
  try {
    const { courseId, content = '' } = req.body;
    const { lessonId } = req.params;

    if (!courseId) {
      return res.status(400).json({ success: false, message: 'courseId is required.' });
    }

    let note = await LessonNote.findOne({
      user: req.user._id,
      lesson: lessonId,
    });

    if (note) {
      note.content = content;
      await note.save();
    } else {
      note = await LessonNote.create({
        user: req.user._id,
        course: courseId,
        lesson: lessonId,
        content,
      });
    }

    res.status(200).json({
      success: true,
      message: 'Study notes saved.',
      note: note.content,
      updatedAt: note.updatedAt,
    });
  } catch (error) {
    console.error('Error in saveLessonNote:', error);
    res.status(500).json({ success: false, message: 'Failed to save study notes.' });
  }
};

const dropCourse = async (req, res) => {
  try {
    const { courseId } = req.params;

    const settings = await getPlatformSettings();
    if (!settings.allowStudentWithdrawals) {
      return res.status(403).json({
        success: false,
        message: 'Student course withdrawals are currently turned OFF by the Admin.',
      });
    }

    const enrollment = await Enrollment.findOne({
      user: req.user._id,
      course: courseId,
    });

    if (!enrollment || enrollment.status === 'dropped') {
      return res.status(404).json({ success: false, message: 'Active enrollment not found.' });
    }

    const completedOrder = await Order.findOne({
      user: req.user._id,
      course: courseId,
      status: 'completed',
    });

    if (
      settings.requireTwoStepWithdrawalApproval ||
      (completedOrder && Number(completedOrder.amount || 0) > 0)
    ) {
      return res.status(400).json({
        success: false,
        message:
          'Course withdrawal requires Instructor acceptance and Admin approval. Submit a Withdrawal Request so Instructor & Admin are notified and any refund is processed.',
      });
    }

    enrollment.status = 'dropped';
    await enrollment.save();

    const course = await Course.findById(courseId);
    if (course) {
      course.enrollmentCount = Math.max(0, Number(course.enrollmentCount || 0) - 1);
      await course.save();
    }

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

const getMyCertificates = async (req, res) => {
  try {
    const certificates = await Certificate.find({ user: req.user._id })
      .populate({
        path: 'course',
        select: 'title category instructor institutionName credentialType',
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

const verifyCertificate = async (req, res) => {
  try {
    const { certNumber } = req.params;

    const certificate = await Certificate.findOne({ certificateNumber: certNumber })
      .populate('user', 'firstName lastName email')
      .populate({
        path: 'course',
        select: 'title category instructor institutionName credentialType',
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

const getLeaderboard = async (req, res) => {
  try {
    const completedStats = await Enrollment.aggregate([
      { $match: { status: 'completed' } },
      { $group: { _id: '$user', completedCourses: { $sum: 1 } } },
    ]);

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

    const students = await User.find({ role: 'student', isActive: true })
      .select('firstName lastName avatar createdAt')
      .lean();

    const leaderboard = students.map((s) => {
      const comp = completedStats.find((c) => c._id.toString() === s._id.toString());
      const gData = gradeMap.get(s._id.toString()) || { avgScore: 85, assessments: 1 };
      const completedCount = comp ? comp.completedCourses : 0;
      const points = completedCount * 100 + gData.avgScore * 2;

      return {
        _id: s._id,
        name: `${s.firstName} ${s.lastName}`,
        completedCourses: completedCount,
        averageScore: gData.avgScore,
        points,
      };
    });

    leaderboard.sort((a, b) => b.points - a.points);

    res.status(200).json({
      success: true,
      leaderboard: leaderboard.slice(0, 10),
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
  updateStudyGoal,
  getLessonNote,
  saveLessonNote,
  dropCourse,
  getMyCertificates,
  verifyCertificate,
  getLeaderboard,
};
