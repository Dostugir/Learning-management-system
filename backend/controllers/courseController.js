/**
 * ============================================================
 * SmartLearn Academy - Course Controller
 * ============================================================
 *
 * Manages courses, nested modules, and lessons with support for
 * institutional metadata, faceted catalog discovery, and free previews.
 *
 * @module controllers/courseController
 */

const fs = require('fs');
const path = require('path');
const Course = require('../models/Course');
const Module = require('../models/Module');
const Lesson = require('../models/Lesson');
const Review = require('../models/Review');
const { getPlatformSettings, notifyAdmins } = require('../utils/settingsHelper');
const { createNotification } = require('../utils/helpers');
const { parseTranscript } = require('../utils/transcriptParser');
const { inferDocumentCategory, buildDocumentPreview } = require('../services/documentPreview');
const { checkLessonAccess } = require('./mediaController');
const Enrollment = require('../models/Enrollment');
const Order = require('../models/Order');
const Assessment = require('../models/Assessment');
const Submission = require('../models/Submission');
const { computeModuleUnlockState } = require('../utils/moduleUnlock');
const { VALID_SALE_TYPES, computeCoursePricing } = require('../services/pricingEngine');

const normalizeAttachments = (raw) => {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => item && typeof item === 'object' && String(item.url || '').trim())
    .map((item, idx) => {
      const cleanUrl = String(item.url).trim();
      const ext = path.extname(cleanUrl.split('?')[0]).toLowerCase();
      return {
        id: String(item.id || `att-${idx}-${Date.now()}`),
        name: String(item.name || path.basename(cleanUrl.split('?')[0]) || 'Lesson Material').trim(),
        url: cleanUrl,
        fileType: String(item.fileType || inferDocumentCategory(ext)).toLowerCase(),
        mimeType: String(item.mimeType || ''),
        size: Number(item.size || 0),
      };
    });
};

const normalizeListField = (val) => {
  if (Array.isArray(val)) return val.map((v) => String(v).trim()).filter(Boolean);
  if (typeof val === 'string') {
    return val
      .split(/\r?\n|,/)
      .map((v) => v.trim())
      .filter(Boolean);
  }
  return [];
};

/**
 * Shared permission and approval guard for adding, editing, or deleting
 * course modules and lessons.
 */
/** Parses an optional ISO date for lesson scheduling; '' / null clear it. */
const parseOptionalDate = (value) => {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
};

/** Attaches computed live pricing & active sale metadata to a course object. */
const attachPricing = (courseDocOrObj, paidSalesCount = null) => {
  const courseObj =
    typeof courseDocOrObj?.toObject === 'function'
      ? courseDocOrObj.toObject()
      : { ...courseDocOrObj };
  return {
    ...courseObj,
    pricing: computeCoursePricing(courseObj, { paidSalesCount }),
  };
};

/** Validates and normalizes course-level scheduled/early-bird discount fields. */
const parseCourseDiscountFields = (body = {}, existingCourse = null) => {
  const {
    discountType,
    discountValue,
    discountLabel,
    discountStartsAt,
    discountEndsAt,
    earlyBirdLimit,
    minPriceFloor,
    allowCoupons,
    allowPlatformCoupons,
  } = body;

  const updates = {};

  const resolvedType =
    discountType !== undefined
      ? String(discountType || 'none').trim().toLowerCase()
      : existingCourse?.discountType || 'none';

  if (discountType !== undefined) {
    if (!VALID_SALE_TYPES.has(resolvedType)) {
      return { ok: false, message: 'Invalid discountType. Must be none, percentage, or fixed.' };
    }
    updates.discountType = resolvedType;
  }

  if (discountValue !== undefined) {
    let val = Math.max(0, Number(discountValue || 0));
    if (!Number.isFinite(val)) {
      return { ok: false, message: 'discountValue must be a valid non-negative number.' };
    }
    if (resolvedType === 'percentage') {
      val = Math.min(100, val);
    }
    updates.discountValue = Math.round(val * 100) / 100;
  } else if (discountType !== undefined && resolvedType === 'percentage' && existingCourse) {
    updates.discountValue = Math.min(100, Math.max(0, Number(existingCourse.discountValue || 0)));
  }

  if (discountLabel !== undefined) {
    updates.discountLabel = String(discountLabel || '').trim().slice(0, 120);
  }

  const parsedStart = discountStartsAt !== undefined ? parseOptionalDate(discountStartsAt) : undefined;
  if (discountStartsAt !== undefined && discountStartsAt !== null && discountStartsAt !== '' && parsedStart === undefined) {
    return { ok: false, message: 'Invalid discountStartsAt date format.' };
  }
  if (parsedStart !== undefined) {
    updates.discountStartsAt = parsedStart;
  }

  const parsedEnd = discountEndsAt !== undefined ? parseOptionalDate(discountEndsAt) : undefined;
  if (discountEndsAt !== undefined && discountEndsAt !== null && discountEndsAt !== '' && parsedEnd === undefined) {
    return { ok: false, message: 'Invalid discountEndsAt date format.' };
  }
  if (parsedEnd !== undefined) {
    updates.discountEndsAt = parsedEnd;
  }

  const finalStart =
    updates.discountStartsAt !== undefined
      ? updates.discountStartsAt
      : existingCourse?.discountStartsAt || null;
  const finalEnd =
    updates.discountEndsAt !== undefined
      ? updates.discountEndsAt
      : existingCourse?.discountEndsAt || null;

  if (finalStart && finalEnd && new Date(finalEnd) < new Date(finalStart)) {
    return {
      ok: false,
      message: 'discountEndsAt cannot be earlier than discountStartsAt.',
    };
  }

  if (earlyBirdLimit !== undefined) {
    const limit = Math.max(0, Math.round(Number(earlyBirdLimit || 0)));
    updates.earlyBirdLimit = Number.isFinite(limit) ? limit : 0;
  }

  if (minPriceFloor !== undefined) {
    const floor = Math.max(0, Number(minPriceFloor || 0));
    updates.minPriceFloor = Number.isFinite(floor) ? Math.round(floor * 100) / 100 : 0;
  }

  if (allowCoupons !== undefined) {
    updates.allowCoupons = Boolean(allowCoupons);
  }
  if (allowPlatformCoupons !== undefined) {
    updates.allowPlatformCoupons = Boolean(allowPlatformCoupons);
  }

  return { ok: true, updates };
};

const LESSON_PRIVATE_FIELDS = ['content', 'lessonInfo', 'transcriptText', 'transcriptCues', 'videoUrl', 'contentUrl', 'attachments'];

/**
 * Removes lecture material the viewer may not see yet and hides raw local
 * video paths (students fetch a signed stream URL from /api/media instead).
 */
const shapeLessonForViewer = (lessonObj, { isManager, isEnrolled, protectVideos, now, moduleLockedBy = null }) => {
  const l = { ...lessonObj };
  const isLocalVideo = String(l.videoUrl || l.contentUrl || '').startsWith('/media/');
  if (isManager) return l;

  let lockReason = '';
  if (moduleLockedBy) lockReason = 'assignment_gate';
  else if (l.releaseAt && new Date(l.releaseAt) > now) lockReason = 'scheduled';
  else if (l.availableUntil && new Date(l.availableUntil) < now) lockReason = 'expired';
  else if (!isEnrolled && !l.isFreePreview) lockReason = 'enrollment';

  if (lockReason) {
    LESSON_PRIVATE_FIELDS.forEach((f) => {
      l[f] = Array.isArray(l[f]) ? [] : '';
    });
    l.locked = true;
    l.lockReason = lockReason;
    if (moduleLockedBy) l.lockedByAssignment = moduleLockedBy;
    return l;
  }
  if (isLocalVideo && protectVideos) {
    l.videoUrl = '';
    l.contentUrl = '';
    l.protectedVideo = true;
  }
  return l;
};

const verifyModuleUploadAccess = async (req, courseId) => {
  const course = await Course.findById(courseId);
  if (!course) {
    return { ok: false, status: 404, message: 'Course not found.' };
  }

  const ownerId = String(course.instructor?._id || course.instructor);
  if (ownerId !== String(req.user._id) && req.user.role !== 'admin') {
    return { ok: false, status: 403, message: 'Not authorized to modify this course curriculum.' };
  }

  if (req.user.role === 'admin') {
    return { ok: true, course };
  }

  const settings = await getPlatformSettings();
  if (!settings.allowModuleUpload) {
    return {
      ok: false,
      status: 403,
      message: 'Module and lesson uploads are currently turned OFF by the Admin.',
    };
  }

  if (req.user.canUploadModule === false) {
    return {
      ok: false,
      status: 403,
      message: 'Your instructor account does not have Admin permission to upload or edit modules.',
    };
  }

  if (settings.requireAdminCourseApproval && course.approvalStatus !== 'approved') {
    const reasonMsg =
      course.approvalStatus === 'rejected'
        ? `This course was rejected by Admin${course.approvalNote ? `: ${course.approvalNote}` : ''}. Module uploads are locked.`
        : 'Course creation is pending Admin acceptance. You can upload modules once Admin approves this course.';
    return { ok: false, status: 403, message: reasonMsg };
  }

  return { ok: true, course };
};

/**
 * Create a new course
 * @route POST /api/courses
 * @access Private (Instructor / Admin)
 */
const createCourse = async (req, res) => {
  try {
    const {
      title,
      description,
      category,
      price,
      thumbnail,
      status,
      level,
      durationWeeks,
      effortHours,
      language,
      institutionName,
      credentialType,
      learningOutcomes,
      skills,
      auditAvailable,
    } = req.body;

    if (!title || !description || !category) {
      return res.status(400).json({
        success: false,
        message: 'Course title, description, and category are required.',
      });
    }

    const settings = await getPlatformSettings();

    if (req.user.role !== 'admin') {
      if (!settings.allowCourseCreation) {
        return res.status(403).json({
          success: false,
          message: 'Course creation is currently turned OFF by the Admin.',
        });
      }
      if (req.user.canCreateCourse === false) {
        return res.status(403).json({
          success: false,
          message: 'Your instructor account does not have Admin permission to create courses.',
        });
      }
    }

    const requiresApproval = req.user.role !== 'admin' && settings.requireAdminCourseApproval;
    const approvalStatus = requiresApproval ? 'pending' : 'approved';
    const initialStatus = requiresApproval ? 'draft' : (status || 'draft');

    const discountCheck = parseCourseDiscountFields(req.body);
    if (!discountCheck.ok) {
      return res.status(400).json({
        success: false,
        message: discountCheck.message,
      });
    }

    const course = await Course.create({
      title,
      description,
      category,
      price: price ? Number(price) : 0,
      thumbnail: thumbnail || '',
      status: initialStatus,
      instructor: req.user._id,
      level: level || 'Introductory',
      durationWeeks: durationWeeks ? Number(durationWeeks) : 4,
      effortHours: effortHours ? Number(effortHours) : 5,
      language: language || 'English',
      institutionName: institutionName || 'SmartLearn Faculty',
      credentialType: credentialType || 'Course',
      learningOutcomes: normalizeListField(learningOutcomes),
      skills: normalizeListField(skills),
      auditAvailable: auditAvailable !== undefined ? Boolean(auditAvailable) : true,
      discountType: discountCheck.updates.discountType || 'none',
      discountValue: discountCheck.updates.discountValue ?? 0,
      discountLabel: discountCheck.updates.discountLabel || '',
      discountStartsAt: discountCheck.updates.discountStartsAt ?? null,
      discountEndsAt: discountCheck.updates.discountEndsAt ?? null,
      earlyBirdLimit: discountCheck.updates.earlyBirdLimit ?? 0,
      minPriceFloor: discountCheck.updates.minPriceFloor ?? 0,
      allowCoupons:
        discountCheck.updates.allowCoupons !== undefined
          ? discountCheck.updates.allowCoupons
          : true,
      allowPlatformCoupons:
        discountCheck.updates.allowPlatformCoupons !== undefined
          ? discountCheck.updates.allowPlatformCoupons
          : true,
      approvalStatus,
      approvalNote: '',
      approvedBy: requiresApproval ? null : req.user._id,
      approvedAt: requiresApproval ? null : new Date(),
    });

    if (requiresApproval) {
      await notifyAdmins(
        'Course Creation Approval Needed',
        `${req.user.firstName} ${req.user.lastName} requested Admin acceptance for new course "${course.title}".`,
        'warning',
        '/admin'
      );
      await createNotification(
        req.user._id,
        'Course Awaiting Admin Acceptance',
        `"${course.title}" was saved as a draft. Once Admin approves it, you can upload modules and publish.`,
        'info',
        `/edit-course/${course._id}`
      );
    }

    res.status(201).json({
      success: true,
      requiresApproval,
      message: requiresApproval
        ? 'Course submitted for Admin acceptance. Once Admin accepts, you can upload modules.'
        : 'Course created successfully.',
      course: attachPricing(course),
    });
  } catch (error) {
    console.error('Error in createCourse:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to create course.',
    });
  }
};

/**
 * Get all published courses (with multi-facet filters and sorting)
 * @route GET /api/courses
 * @access Public
 */
const getAllCourses = async (req, res) => {
  try {
    const { search, category, level, credentialType, access, minRating, sort } = req.query;
    const settings = await getPlatformSettings();

    const query = { status: 'published' };
    if (settings.requireAdminCourseApproval) {
      query.approvalStatus = 'approved';
    }

    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { category: { $regex: search, $options: 'i' } },
        { institutionName: { $regex: search, $options: 'i' } },
        { skills: { $regex: search, $options: 'i' } },
      ];
    }

    if (category && category !== 'All') {
      const cats = category.split(',').map((c) => c.trim()).filter(Boolean);
      query.category = cats.length > 1 ? { $in: cats } : cats[0];
    }

    if (level && level !== 'All') {
      const levels = level.split(',').map((l) => l.trim()).filter(Boolean);
      query.level = levels.length > 1 ? { $in: levels } : levels[0];
    }

    if (credentialType && credentialType !== 'All') {
      const types = credentialType.split(',').map((t) => t.trim()).filter(Boolean);
      query.credentialType = types.length > 1 ? { $in: types } : types[0];
    }

    if (access === 'free') {
      query.price = 0;
    } else if (access === 'paid') {
      query.price = { $gt: 0 };
    } else if (access === 'audit') {
      query.auditAvailable = true;
    }

    if (minRating && Number(minRating) > 0) {
      query.rating = { $gte: Number(minRating) };
    }

    let courseQuery = Course.find(query).populate('instructor', 'firstName lastName avatar email');

    if (sort === 'popular') {
      courseQuery = courseQuery.sort({ enrollmentCount: -1 });
    } else if (sort === 'rating') {
      courseQuery = courseQuery.sort({ rating: -1 });
    } else if (sort === 'price-low') {
      courseQuery = courseQuery.sort({ price: 1 });
    } else if (sort === 'price-high') {
      courseQuery = courseQuery.sort({ price: -1 });
    } else {
      courseQuery = courseQuery.sort({ createdAt: -1 });
    }

    const courses = (await courseQuery.exec()).map((c) => attachPricing(c));

    res.status(200).json({
      success: true,
      count: courses.length,
      courses,
    });
  } catch (error) {
    console.error('Error in getAllCourses:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve courses.',
    });
  }
};

/**
 * Get single course by ID or slug with populated modules, lessons & review count
 * @route GET /api/courses/:id
 * @access Public
 */
const getCourseById = async (req, res) => {
  try {
    const { id } = req.params;

    const looksLikeId = /^[0-9a-fA-F-]{24,36}$/.test(id);
    let course = null;
    if (looksLikeId) {
      course = await Course.findById(id).populate('instructor', 'firstName lastName avatar bio email');
    }
    if (!course) {
      course = await Course.findOne({ slug: id }).populate('instructor', 'firstName lastName avatar bio email');
    }

    if (!course) {
      return res.status(404).json({
        success: false,
        message: 'Course not found.',
      });
    }

    const modules = await Module.find({ course: course._id }).sort({ order: 1 });
    const moduleIds = modules.map((m) => m._id);
    const lessons =
      moduleIds.length > 0
        ? await Lesson.find({ module: { $in: moduleIds } }).sort({ order: 1 })
        : [];

    const viewer = req.user || null;
    const ownerId = String(course.instructor?._id || course.instructor);
    const isManager = Boolean(viewer && (viewer.role === 'admin' || String(viewer._id) === ownerId));
    let isEnrolled = false;
    if (viewer && !isManager) {
      const enr = await Enrollment.findOne({ user: viewer._id, course: course._id });
      isEnrolled = Boolean(enr && enr.status !== 'dropped');
    }
    const settings = await getPlatformSettings();
    let unlockMap = new Map();
    if (!isManager) {
      const publishedAssessments = await Assessment.find({ course: course._id, isPublished: true });
      const gateIds = publishedAssessments
        .filter((a) => Boolean(a.unlocksNextModule) && Boolean(a.afterModule))
        .map((a) => a._id);
      const viewerSubs =
        viewer && gateIds.length > 0
          ? await Submission.find({ user: viewer._id, assessment: { $in: gateIds } })
          : [];
      unlockMap = computeModuleUnlockState({
        modules,
        assessments: publishedAssessments,
        submissions: viewerSubs,
        isManager: false,
      });
    }

    const shapeOpts = { isManager, isEnrolled, protectVideos: settings.enableVideoProtection, now: new Date() };

    const modulesWithLessons = modules.map((mod) => {
      const modObj = mod.toObject();
      const lockInfo = unlockMap.get(String(mod._id)) || { isLocked: false, lockedByAssignment: null };
      modObj.isLocked = Boolean(lockInfo.isLocked);
      modObj.lockedByAssignment = lockInfo.lockedByAssignment || null;
      modObj.lessons = lessons
        .filter((l) => l.module.toString() === mod._id.toString())
        .map((l) => {
          const lObj = l.toObject();
          lObj.contentUrl = lObj.contentUrl || lObj.videoUrl || '';
          lObj.videoUrl = lObj.videoUrl || lObj.contentUrl || '';
          return shapeLessonForViewer(lObj, {
            ...shapeOpts,
            moduleLockedBy: lockInfo.isLocked ? lockInfo.lockedByAssignment : null,
          });
        });
      return modObj;
    });

    const [reviewCount, paidSalesCount] = await Promise.all([
      Review.countDocuments({ course: course._id }),
      Order.countDocuments({ course: course._id, status: 'completed', amount: { $gt: 0 } }),
    ]);

    res.status(200).json({
      success: true,
      course: {
        ...attachPricing(course, paidSalesCount),
        reviewCount,
        modules: modulesWithLessons,
      },
    });
  } catch (error) {
    console.error('Error in getCourseById:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve course details.',
    });
  }
};

/**
 * Update course details
 * @route PUT /api/courses/:id
 * @access Private (Course Instructor / Admin)
 */
const updateCourse = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id);

    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found.' });
    }

    if (course.instructor.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to update this course.',
      });
    }

    const {
      title,
      description,
      category,
      price,
      thumbnail,
      status,
      level,
      durationWeeks,
      effortHours,
      language,
      institutionName,
      credentialType,
      learningOutcomes,
      skills,
      auditAvailable,
      resubmitForApproval,
    } = req.body;

    const settings = await getPlatformSettings();

    if (req.user.role !== 'admin') {
      if (status === 'published' && settings.requireAdminCourseApproval && course.approvalStatus !== 'approved') {
        return res.status(403).json({
          success: false,
          message: 'Course cannot be published until Admin approves course creation.',
        });
      }

      if (resubmitForApproval && course.approvalStatus === 'rejected') {
        if (!settings.allowCourseCreation || req.user.canCreateCourse === false) {
          return res.status(403).json({
            success: false,
            message: 'Course creation permission is disabled for your account or platform.',
          });
        }
        course.approvalStatus = settings.requireAdminCourseApproval ? 'pending' : 'approved';
        course.approvalNote = '';
        course.status = 'draft';
      }
    }

    const discountCheck = parseCourseDiscountFields(req.body, course);
    if (!discountCheck.ok) {
      return res.status(400).json({
        success: false,
        message: discountCheck.message,
      });
    }

    if (title) course.title = title;
    if (description) course.description = description;
    if (category) course.category = category;
    if (price !== undefined) course.price = Number(price);
    if (thumbnail !== undefined) course.thumbnail = thumbnail;
    if (status && (req.user.role === 'admin' || !settings.requireAdminCourseApproval || course.approvalStatus === 'approved' || status !== 'published')) {
      course.status = status;
    }
    if (level) course.level = level;
    if (durationWeeks !== undefined) course.durationWeeks = Number(durationWeeks);
    if (effortHours !== undefined) course.effortHours = Number(effortHours);
    if (language) course.language = language;
    if (institutionName) course.institutionName = institutionName;
    if (credentialType) course.credentialType = credentialType;
    if (learningOutcomes !== undefined) course.learningOutcomes = normalizeListField(learningOutcomes);
    if (skills !== undefined) course.skills = normalizeListField(skills);
    if (auditAvailable !== undefined) course.auditAvailable = Boolean(auditAvailable);

    Object.assign(course, discountCheck.updates);

    await course.save();

    if (req.user.role !== 'admin' && resubmitForApproval && course.approvalStatus === 'pending') {
      await notifyAdmins(
        'Course Re-submitted for Approval',
        `${req.user.firstName} ${req.user.lastName} updated and re-submitted "${course.title}" for Admin acceptance.`,
        'warning',
        '/admin'
      );
    }

    res.status(200).json({
      success: true,
      message: 'Course updated successfully.',
      course: attachPricing(course),
    });
  } catch (error) {
    console.error('Error in updateCourse:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to update course.',
    });
  }
};

/**
 * Delete course and its associated modules and lessons
 * @route DELETE /api/courses/:id
 * @access Private (Course Instructor / Admin)
 */
const deleteCourse = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id);

    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found.' });
    }

    if (course.instructor.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to delete this course.',
      });
    }

    const modules = await Module.find({ course: course._id });
    const moduleIds = modules.map((m) => m._id);

    if (moduleIds.length > 0) {
      await Lesson.deleteMany({ module: { $in: moduleIds } });
    }
    await Module.deleteMany({ course: course._id });
    await Course.findByIdAndDelete(course._id);

    res.status(200).json({
      success: true,
      message: 'Course and all related contents deleted successfully.',
    });
  } catch (error) {
    console.error('Error in deleteCourse:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete course.',
    });
  }
};

/**
 * Get courses taught by currently logged in instructor
 * @route GET /api/courses/instructor/my-courses
 * @access Private (Instructor / Admin)
 */
const getCoursesByInstructor = async (req, res) => {
  try {
    const courses = (await Course.find({ instructor: req.user._id }).sort({ createdAt: -1 })).map((c) =>
      attachPricing(c)
    );

    res.status(200).json({
      success: true,
      count: courses.length,
      courses,
    });
  } catch (error) {
    console.error('Error in getCoursesByInstructor:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve instructor courses.',
    });
  }
};

/**
 * Add a module to a course
 * @route POST /api/courses/:courseId/modules
 * @access Private (Instructor / Admin)
 */
const addModule = async (req, res) => {
  try {
    const { courseId } = req.params;
    const { title, description, order } = req.body;

    const access = await verifyModuleUploadAccess(req, courseId);
    if (!access.ok) {
      return res.status(access.status).json({ success: false, message: access.message });
    }

    const count = await Module.countDocuments({ course: courseId });

    const newModule = await Module.create({
      course: courseId,
      title,
      description: description || '',
      order: order !== undefined ? order : count + 1,
    });

    res.status(201).json({
      success: true,
      message: 'Module added successfully.',
      module: newModule,
    });
  } catch (error) {
    console.error('Error in addModule:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to add module.',
    });
  }
};

const updateModule = async (req, res) => {
  try {
    const { moduleId } = req.params;
    const { title, description, order } = req.body;

    const mod = await Module.findById(moduleId);
    if (!mod) {
      return res.status(404).json({ success: false, message: 'Module not found.' });
    }

    const access = await verifyModuleUploadAccess(req, mod.course);
    if (!access.ok) {
      return res.status(access.status).json({ success: false, message: access.message });
    }

    if (title) mod.title = title;
    if (description !== undefined) mod.description = description;
    if (order !== undefined) mod.order = order;

    await mod.save();

    res.status(200).json({
      success: true,
      message: 'Module updated successfully.',
      module: mod,
    });
  } catch (error) {
    console.error('Error in updateModule:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to update module.',
    });
  }
};

const deleteModule = async (req, res) => {
  try {
    const { moduleId } = req.params;
    const mod = await Module.findById(moduleId);
    if (!mod) {
      return res.status(404).json({ success: false, message: 'Module not found.' });
    }

    const access = await verifyModuleUploadAccess(req, mod.course);
    if (!access.ok) {
      return res.status(access.status).json({ success: false, message: access.message });
    }

    await Lesson.deleteMany({ module: moduleId });
    await Module.findByIdAndDelete(moduleId);

    res.status(200).json({
      success: true,
      message: 'Module and associated lessons deleted successfully.',
    });
  } catch (error) {
    console.error('Error in deleteModule:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete module.',
    });
  }
};

/**
 * Reorder modules and lessons (within or across modules) atomically
 * @route PUT /api/courses/:courseId/reorder
 * @access Private (Instructor / Admin)
 */
const reorderCurriculum = async (req, res) => {
  try {
    const { courseId } = req.params;
    const { modules: payloadModules } = req.body;

    if (!Array.isArray(payloadModules)) {
      return res.status(400).json({
        success: false,
        message: 'modules must be an array.',
      });
    }

    const access = await verifyModuleUploadAccess(req, courseId);
    if (!access.ok) {
      return res.status(access.status).json({ success: false, message: access.message });
    }

    const existingModules = await Module.find({ course: courseId }).sort({ order: 1 });
    const moduleMap = new Map(existingModules.map((m) => [String(m._id), m]));
    const moduleIds = existingModules.map((m) => m._id);

    const existingLessons =
      moduleIds.length > 0
        ? await Lesson.find({ module: { $in: moduleIds } }).sort({ order: 1 })
        : [];
    const lessonMap = new Map(existingLessons.map((l) => [String(l._id), l]));

    // Build deduplicated ordered module ID list, preserving any omitted existing modules
    const orderedModuleIds = [];
    const seenModuleIds = new Set();
    const payloadByModuleId = new Map();

    for (const entry of payloadModules) {
      const modId = String(entry?.moduleId || entry?._id || entry?.id || '');
      if (!modId || !moduleMap.has(modId) || seenModuleIds.has(modId)) continue;
      seenModuleIds.add(modId);
      orderedModuleIds.push(modId);
      payloadByModuleId.set(modId, entry);
    }

    for (const mod of existingModules) {
      const modId = String(mod._id);
      if (!seenModuleIds.has(modId)) {
        seenModuleIds.add(modId);
        orderedModuleIds.push(modId);
      }
    }

    // Update module order numbers sequentially
    for (let i = 0; i < orderedModuleIds.length; i++) {
      const mod = moduleMap.get(orderedModuleIds[i]);
      const nextOrder = i + 1;
      if (Number(mod.order) !== nextOrder) {
        mod.order = nextOrder;
        await mod.save();
      }
    }

    // Build deduplicated ordered lesson ID lists per module
    const seenLessonIds = new Set();
    const lessonIdsByModule = new Map();

    for (const modId of orderedModuleIds) {
      const entry = payloadByModuleId.get(modId);
      const rawLessons = Array.isArray(entry?.lessonIds)
        ? entry.lessonIds
        : Array.isArray(entry?.lessons)
        ? entry.lessons
        : [];
      const bucket = [];
      for (const item of rawLessons) {
        const lesId = String(
          typeof item === 'object' && item !== null ? item._id || item.id || item.lessonId || '' : item
        );
        if (!lesId || !lessonMap.has(lesId) || seenLessonIds.has(lesId)) continue;
        seenLessonIds.add(lesId);
        bucket.push(lesId);
      }
      lessonIdsByModule.set(modId, bucket);
    }

    // Append any unmentioned existing lessons back to their current module so none are orphaned
    for (const les of existingLessons) {
      const lesId = String(les._id);
      if (seenLessonIds.has(lesId)) continue;
      const parentId = String(les.module);
      if (lessonIdsByModule.has(parentId)) {
        seenLessonIds.add(lesId);
        lessonIdsByModule.get(parentId).push(lesId);
      }
    }

    // Persist lesson parent module and sequential order updates
    for (const modId of orderedModuleIds) {
      const bucket = lessonIdsByModule.get(modId) || [];
      for (let j = 0; j < bucket.length; j++) {
        const les = lessonMap.get(bucket[j]);
        const nextOrder = j + 1;
        const moduleChanged = String(les.module) !== modId;
        const orderChanged = Number(les.order) !== nextOrder;
        if (moduleChanged || orderChanged) {
          les.module = modId;
          les.order = nextOrder;
          await les.save();
        }
      }
    }

    // Return refreshed sorted curriculum structure
    const populatedModules = orderedModuleIds.map((modId) => {
      const modObj = moduleMap.get(modId).toObject();
      const bucket = lessonIdsByModule.get(modId) || [];
      modObj.lessons = bucket.map((lesId) => {
        const lObj = lessonMap.get(lesId).toObject();
        lObj.contentUrl = lObj.contentUrl || lObj.videoUrl || '';
        lObj.videoUrl = lObj.videoUrl || lObj.contentUrl || '';
        return lObj;
      });
      return modObj;
    });

    res.status(200).json({
      success: true,
      message: 'Curriculum order saved.',
      modules: populatedModules,
    });
  } catch (error) {
    console.error('Error in reorderCurriculum:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to reorder curriculum.',
    });
  }
};

/**
 * Pre-upload middleware checking permission & course approval before writing video to disk.
 */
const guardVideoUpload = async (req, res, next) => {
  try {
    const courseId = req.query.courseId || req.body?.courseId;
    if (courseId) {
      const access = await verifyModuleUploadAccess(req, courseId);
      if (!access.ok) {
        return res.status(access.status).json({ success: false, message: access.message });
      }
      return next();
    }

    if (req.user.role !== 'admin') {
      const settings = await getPlatformSettings();
      if (!settings.allowModuleUpload) {
        return res.status(403).json({
          success: false,
          message: 'Module and lesson uploads are currently turned OFF by the Admin.',
        });
      }
      if (req.user.canUploadModule === false) {
        return res.status(403).json({
          success: false,
          message: 'Your instructor account does not have Admin permission to upload lesson media.',
        });
      }
    }

    return next();
  } catch (error) {
    console.error('Error in guardVideoUpload:', error);
    return res.status(500).json({ success: false, message: 'Failed to validate upload permissions.' });
  }
};

/**
 * Upload raw lesson video into `backend/media/`
 * @route POST /api/courses/media/upload-video
 * @access Private (Instructor / Admin)
 */
const uploadLessonMediaVideo = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No video file uploaded. Attach a video under field "video".',
      });
    }

    const videoUrl = `/media/${req.file.filename}`;
    res.status(201).json({
      success: true,
      message: 'Raw video uploaded and saved to media folder.',
      videoUrl,
      filename: req.file.filename,
      originalName: req.file.originalname,
      size: req.file.size,
      mimeType: req.file.mimetype,
    });
  } catch (error) {
    console.error('Error in uploadLessonMediaVideo:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to upload video.',
    });
  }
};

/**
 * Upload lesson document (PDF, DOCX/PPTX/XLSX/TXT/MD, or HTML) into `backend/uploads/`
 * @route POST /api/courses/media/upload-document
 * @access Private (Instructor / Admin)
 */
const uploadLessonDocument = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded. Attach a PDF, Doc, or HTML file under field "document".',
      });
    }

    const url = `/uploads/${req.file.filename}`;
    const ext = path.extname(req.file.originalname || req.file.filename).toLowerCase();
    const fileType = inferDocumentCategory(ext);

    res.status(201).json({
      success: true,
      message: 'Lesson material uploaded successfully.',
      url,
      filename: req.file.filename,
      originalName: req.file.originalname,
      name: req.file.originalname,
      size: req.file.size,
      mimeType: req.file.mimetype,
      fileType,
    });
  } catch (error) {
    console.error('Error in uploadLessonDocument:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to upload lesson document.',
    });
  }
};

/**
 * Parse and return inline preview payload for a lesson's PDF / Docs / HTML file.
 * Enforces enrollment / preview access when `lessonId` is supplied, or Instructor/Admin
 * role for unsaved editor previews.
 *
 * @route GET /api/courses/media/preview-document?url=...&lessonId=...
 * @access Public/Private (access-checked)
 */
const previewLessonDocument = async (req, res) => {
  try {
    const requestedUrl = String(req.query.url || '').trim();
    const { lessonId } = req.query;

    if (!requestedUrl) {
      return res.status(400).json({ success: false, message: 'Document url is required.' });
    }

    if (lessonId) {
      const lesson = await Lesson.findById(lessonId);
      if (!lesson) {
        return res.status(404).json({ success: false, message: 'Lesson not found.' });
      }

      if (req.user) {
        const access = await checkLessonAccess(req.user, lesson);
        if (!access.ok) {
          return res.status(access.status).json({ success: false, message: access.message });
        }
      } else {
        const now = new Date();
        if (lesson.releaseAt && new Date(lesson.releaseAt) > now) {
          return res.status(403).json({ success: false, message: 'This lecture has not been released yet.' });
        }
        if (lesson.availableUntil && new Date(lesson.availableUntil) < now) {
          return res.status(403).json({ success: false, message: 'This lecture is no longer available.' });
        }
        if (!lesson.isFreePreview) {
          return res.status(401).json({ success: false, message: 'Sign in to view this lesson material.' });
        }
      }

      const lessonUrls = [
        lesson.contentUrl,
        lesson.videoUrl,
        ...(Array.isArray(lesson.attachments) ? lesson.attachments.map((a) => a.url) : []),
      ]
        .filter(Boolean)
        .map((u) => String(u).split('?')[0]);

      if (!lessonUrls.includes(requestedUrl.split('?')[0])) {
        return res.status(403).json({ success: false, message: 'Requested file does not belong to this lesson.' });
      }
    } else if (!req.user || !['instructor', 'admin'].includes(req.user.role)) {
      return res.status(401).json({ success: false, message: 'Not authorized to preview unsaved files.' });
    }

    const preview = await buildDocumentPreview(requestedUrl, req.user?._id || 'guest');
    res.status(200).json({ success: true, ...preview });
  } catch (error) {
    console.error('Error in previewLessonDocument:', error);
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || 'Could not open lesson document.',
    });
  }
};

const addLesson = async (req, res) => {
  try {
    const { moduleId } = req.params;
    const {
      title,
      content,
      lessonInfo,
      transcriptText,
      transcriptCues,
      durationSeconds,
      contentType,
      contentUrl,
      videoUrl,
      duration,
      order,
      isFreePreview,
      attachments,
      releaseAt,
      availableUntil,
    } = req.body;

    const mod = await Module.findById(moduleId);
    if (!mod) {
      return res.status(404).json({ success: false, message: 'Module not found.' });
    }

    const access = await verifyModuleUploadAccess(req, mod.course);
    if (!access.ok) {
      return res.status(access.status).json({ success: false, message: access.message });
    }

    const count = await Lesson.countDocuments({ module: moduleId });
    const resolvedUrl = contentUrl || videoUrl || '';
    const durMins = duration ? Number(duration) : 10;
    const totalSec = durationSeconds ? Number(durationSeconds) : durMins * 60;
    const parsedCues = parseTranscript(transcriptText || '', {
      durationSeconds: totalSec,
      cues: transcriptCues,
    });

    const lesson = await Lesson.create({
      module: moduleId,
      title,
      content: content || '',
      lessonInfo: lessonInfo || '',
      transcriptText: transcriptText || '',
      transcriptCues: parsedCues,
      contentType: contentType || 'text',
      contentUrl: resolvedUrl,
      videoUrl: resolvedUrl,
      duration: durMins,
      order: order !== undefined ? order : count + 1,
      isFreePreview: Boolean(isFreePreview),
      attachments: normalizeAttachments(attachments),
      releaseAt: parseOptionalDate(releaseAt) || null,
      availableUntil: parseOptionalDate(availableUntil) || null,
    });

    res.status(201).json({
      success: true,
      message: 'Lesson created successfully.',
      lesson,
    });
  } catch (error) {
    console.error('Error in addLesson:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to add lesson.',
    });
  }
};

const updateLesson = async (req, res) => {
  try {
    const { lessonId } = req.params;
    const {
      title,
      content,
      lessonInfo,
      transcriptText,
      transcriptCues,
      durationSeconds,
      contentType,
      contentUrl,
      videoUrl,
      duration,
      order,
      isFreePreview,
      attachments,
      releaseAt,
      availableUntil,
    } = req.body;

    const lesson = await Lesson.findById(lessonId);
    if (!lesson) {
      return res.status(404).json({ success: false, message: 'Lesson not found.' });
    }

    const mod = await Module.findById(lesson.module);
    if (!mod) {
      return res.status(404).json({ success: false, message: 'Parent module not found.' });
    }

    const access = await verifyModuleUploadAccess(req, mod.course);
    if (!access.ok) {
      return res.status(access.status).json({ success: false, message: access.message });
    }

    if (title) lesson.title = title;
    if (content !== undefined) lesson.content = content;
    if (lessonInfo !== undefined) lesson.lessonInfo = lessonInfo;
    if (contentType) lesson.contentType = contentType;
    if (contentUrl !== undefined || videoUrl !== undefined) {
      const resolvedUrl = contentUrl ?? videoUrl ?? '';
      lesson.contentUrl = resolvedUrl;
      lesson.videoUrl = resolvedUrl;
    }
    if (duration !== undefined) lesson.duration = Number(duration);
    if (order !== undefined) lesson.order = order;
    if (isFreePreview !== undefined) lesson.isFreePreview = Boolean(isFreePreview);
    if (attachments !== undefined) lesson.attachments = normalizeAttachments(attachments);
    const parsedRelease = parseOptionalDate(releaseAt);
    if (parsedRelease !== undefined) {
      const before = lesson.releaseAt ? new Date(lesson.releaseAt).getTime() : null;
      const after = parsedRelease ? parsedRelease.getTime() : null;
      lesson.releaseAt = parsedRelease;
      // Re-arm the "lecture released" notification when the release time moves
      if (before !== after) lesson.releaseNotifiedAt = null;
    }
    const parsedUntil = parseOptionalDate(availableUntil);
    if (parsedUntil !== undefined) lesson.availableUntil = parsedUntil;

    if (transcriptText !== undefined) {
      lesson.transcriptText = transcriptText;
    }

    if (transcriptText !== undefined || transcriptCues !== undefined || duration !== undefined || durationSeconds !== undefined) {
      const effectiveText = transcriptText !== undefined ? transcriptText : (lesson.transcriptText || '');
      const effectiveDurSec = durationSeconds
        ? Number(durationSeconds)
        : (Number(lesson.duration || 0) * 60);
      lesson.transcriptCues = parseTranscript(effectiveText, {
        durationSeconds: effectiveDurSec,
        cues: transcriptCues,
      });
    }

    await lesson.save();

    res.status(200).json({
      success: true,
      message: 'Lesson updated successfully.',
      lesson,
    });
  } catch (error) {
    console.error('Error in updateLesson:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to update lesson.',
    });
  }
};

const deleteLesson = async (req, res) => {
  try {
    const { lessonId } = req.params;
    const lesson = await Lesson.findById(lessonId);
    if (!lesson) {
      return res.status(404).json({ success: false, message: 'Lesson not found.' });
    }

    const mod = await Module.findById(lesson.module);
    if (!mod) {
      return res.status(404).json({ success: false, message: 'Parent module not found.' });
    }

    const access = await verifyModuleUploadAccess(req, mod.course);
    if (!access.ok) {
      return res.status(access.status).json({ success: false, message: access.message });
    }

    const mediaPath = lesson.videoUrl || lesson.contentUrl || '';
    await Lesson.findByIdAndDelete(lessonId);

    // Clean up local raw video from `backend/media/` if no other lesson uses it
    if (mediaPath.startsWith('/media/')) {
      const stillUsed = await Lesson.countDocuments({ videoUrl: mediaPath });
      if (stillUsed === 0) {
        const diskPath = path.join(__dirname, '..', 'media', path.basename(mediaPath));
        fs.unlink(diskPath, () => {});
      }
    }

    res.status(200).json({
      success: true,
      message: 'Lesson deleted successfully.',
    });
  } catch (error) {
    console.error('Error in deleteLesson:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete lesson.',
    });
  }
};

module.exports = {
  createCourse,
  getAllCourses,
  getCourseById,
  updateCourse,
  deleteCourse,
  getCoursesByInstructor,
  addModule,
  updateModule,
  deleteModule,
  reorderCurriculum,
  addLesson,
  updateLesson,
  deleteLesson,
  guardVideoUpload,
  uploadLessonMediaVideo,
  uploadLessonDocument,
  previewLessonDocument,
};
