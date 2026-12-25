/**
 * ============================================================
 * SmartLearn LMS - Coupon & Promotional Discount Controller
 * ============================================================
 *
 * Manages Admin multi-scope coupons (global, category, course),
 * Instructor course-specific coupons, public catalog discovery,
 * and live checkout coupon validation.
 *
 * @module controllers/couponController
 */

const Coupon = require('../models/Coupon');
const CouponRedemption = require('../models/CouponRedemption');
const Course = require('../models/Course');
const Order = require('../models/Order');
const {
  VALID_COUPON_SCOPES,
  VALID_COUPON_TYPES,
  computeCoursePricing,
  validateCouponForCourse,
  calculateOrderPricing,
} = require('../services/pricingEngine');
const { getPlatformSettings } = require('../utils/settingsHelper');
const { round2 } = require('../services/moneyTransfer');

const CODE_REGEX = /^[A-Z0-9_-]{3,64}$/;

/** Normalize and validate a coupon code */
const normalizeCouponCode = (rawCode) => {
  const code = String(rawCode || '').trim().toUpperCase();
  if (!CODE_REGEX.test(code)) {
    return {
      ok: false,
      message: 'Coupon code must be 3 to 64 characters using only A-Z, 0-9, underscore (_), or hyphen (-).',
    };
  }
  return { ok: true, code };
};

/** Parse an optional ISO date; returns null when cleared, undefined if invalid */
const parseOptionalDate = (value) => {
  if (value === undefined) return undefined;
  if (value === null || value === '') return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
};

/** Validate discountType, discountValue, and date windows */
const validateDiscountAndDates = ({
  discountType,
  discountValue,
  startsAt,
  expiresAt,
  existingStartsAt = null,
  existingExpiresAt = null,
}) => {
  const normalizedType = String(discountType || '').trim().toLowerCase();
  if (!VALID_COUPON_TYPES.has(normalizedType)) {
    return {
      ok: false,
      message: 'Invalid discountType. Must be one of: percentage, fixed, free.',
    };
  }

  let normalizedValue = round2(Number(discountValue || 0));
  if (normalizedType === 'percentage') {
    if (!Number.isFinite(normalizedValue) || normalizedValue < 1 || normalizedValue > 100) {
      return {
        ok: false,
        message: 'Percentage discount value must be between 1 and 100.',
      };
    }
    normalizedValue = Math.min(100, Math.max(1, normalizedValue));
  } else if (normalizedType === 'fixed') {
    if (!Number.isFinite(normalizedValue) || normalizedValue <= 0) {
      return {
        ok: false,
        message: 'Fixed discount amount must be greater than 0.',
      };
    }
  } else {
    normalizedValue = 0;
  }

  const parsedStart = startsAt !== undefined ? parseOptionalDate(startsAt) : undefined;
  if (startsAt !== undefined && startsAt !== null && startsAt !== '' && parsedStart === undefined) {
    return { ok: false, message: 'Invalid startsAt date format.' };
  }

  const parsedEnd = expiresAt !== undefined ? parseOptionalDate(expiresAt) : undefined;
  if (expiresAt !== undefined && expiresAt !== null && expiresAt !== '' && parsedEnd === undefined) {
    return { ok: false, message: 'Invalid expiresAt date format.' };
  }

  const finalStart = parsedStart !== undefined ? parsedStart : existingStartsAt;
  const finalEnd = parsedEnd !== undefined ? parsedEnd : existingExpiresAt;

  if (finalStart && finalEnd && new Date(finalEnd) <= new Date(finalStart)) {
    return {
      ok: false,
      message: 'Expiration date (expiresAt) must be after the start date (startsAt).',
    };
  }

  return {
    ok: true,
    discountType: normalizedType,
    discountValue: normalizedValue,
    startsAt: parsedStart,
    expiresAt: parsedEnd,
  };
};

/** Safe public representation of a coupon */
const formatCouponSummary = (c) => ({
  _id: c._id,
  code: c.code,
  title: c.title || c.code,
  description: c.description || '',
  scope: c.scope,
  category: c.category || '',
  course: c.course || null,
  creatorRole: c.creatorRole,
  discountType: c.discountType,
  discountValue: Number(c.discountValue || 0),
  maxDiscountAmount: Number(c.maxDiscountAmount || 0),
  minOrderAmount: Number(c.minOrderAmount || 0),
  stackableWithSale: Boolean(c.stackableWithSale),
  autoApply: Boolean(c.autoApply),
  firstTimeBuyersOnly: Boolean(c.firstTimeBuyersOnly),
  expiresAt: c.expiresAt || null,
});

/**
 * Get publicly visible eligible coupons for a specific course
 * @route GET /api/coupons/course/:courseId/public
 * @access Public (optionalProtect)
 */
const getPublicCourseCoupons = async (req, res) => {
  try {
    const { courseId } = req.params;
    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found.' });
    }

    const [settings, paidSalesCount, userCompletedOrdersCount, publicCoupons] = await Promise.all([
      getPlatformSettings(),
      Order.countDocuments({ course: course._id, status: 'completed', amount: { $gt: 0 } }),
      req.user
        ? Order.countDocuments({ user: req.user._id, status: 'completed', amount: { $gt: 0 } })
        : Promise.resolve(0),
      Coupon.find({ isPublic: true, isActive: true }).sort({ autoApply: -1, createdAt: -1 }),
    ]);

    const pricing = computeCoursePricing(course, { paidSalesCount });
    const allowInstructorCoupons = settings.allowInstructorCoupons !== false;
    const eligibleList = [];

    for (const coupon of publicCoupons) {
      const scope = String(coupon.scope || 'course').toLowerCase();
      const matchesCourseScope = scope === 'course' && String(coupon.course || '') === String(course._id);
      const matchesPlatformScope =
        (scope === 'global' || scope === 'category') &&
        coupon.creatorRole === 'admin' &&
        course.allowPlatformCoupons !== false;

      if (!matchesCourseScope && !matchesPlatformScope) continue;

      const userRedemptionsCount = req.user
        ? await CouponRedemption.countDocuments({ coupon: coupon._id, user: req.user._id })
        : 0;

      const validation = validateCouponForCourse({
        coupon,
        course,
        user: req.user || null,
        paidSalesCount,
        userRedemptionsCount,
        userCompletedOrdersCount,
        allowInstructorCoupons,
      });

      if (!validation.ok) continue;

      const breakdown = calculateOrderPricing({
        course,
        coupon,
        user: req.user || null,
        paidSalesCount,
        userRedemptionsCount,
        userCompletedOrdersCount,
        allowInstructorCoupons,
      });

      eligibleList.push({
        _id: coupon._id,
        code: coupon.code,
        title: coupon.title || coupon.code,
        description: coupon.description || '',
        scope: coupon.scope,
        creatorRole: coupon.creatorRole,
        discountType: coupon.discountType,
        discountValue: Number(coupon.discountValue || 0),
        maxDiscountAmount: Number(coupon.maxDiscountAmount || 0),
        minOrderAmount: Number(coupon.minOrderAmount || 0),
        stackableWithSale: Boolean(coupon.stackableWithSale),
        autoApply: Boolean(coupon.autoApply),
        firstTimeBuyersOnly: Boolean(coupon.firstTimeBuyersOnly),
        expiresAt: coupon.expiresAt || null,
        preview: {
          finalAmount: breakdown.finalAmount,
          couponDiscount: breakdown.couponDiscount,
          totalDiscount: breakdown.totalDiscount,
        },
      });
    }

    return res.status(200).json({
      success: true,
      pricing,
      coupons: eligibleList,
    });
  } catch (error) {
    console.error('Error in getPublicCourseCoupons:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve public course coupons.',
    });
  }
};

/**
 * Validate a coupon code against a specific course for the logged-in buyer
 * @route POST /api/coupons/validate
 * @access Private
 */
const validateCoupon = async (req, res) => {
  try {
    const { courseId, code } = req.body;
    if (!courseId || !String(code || '').trim()) {
      return res.status(400).json({
        success: false,
        valid: false,
        message: 'courseId and coupon code are required.',
      });
    }

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({
        success: false,
        valid: false,
        message: 'Course not found.',
      });
    }

    const normalizedCode = String(code).trim().toUpperCase();
    const coupon = await Coupon.findOne({ code: normalizedCode });
    if (!coupon) {
      return res.status(400).json({
        success: false,
        valid: false,
        message: 'Coupon code not found.',
      });
    }

    const [settings, paidSalesCount, userRedemptionsCount, userCompletedOrdersCount] = await Promise.all([
      getPlatformSettings(),
      Order.countDocuments({ course: course._id, status: 'completed', amount: { $gt: 0 } }),
      CouponRedemption.countDocuments({ coupon: coupon._id, user: req.user._id }),
      Order.countDocuments({ user: req.user._id, status: 'completed', amount: { $gt: 0 } }),
    ]);

    let breakdown;
    try {
      breakdown = calculateOrderPricing({
        course,
        coupon,
        user: req.user,
        paidSalesCount,
        userRedemptionsCount,
        userCompletedOrdersCount,
        allowInstructorCoupons: settings.allowInstructorCoupons !== false,
      });
    } catch (err) {
      return res.status(err.statusCode || 400).json({
        success: false,
        valid: false,
        message: err.message || 'Coupon is not valid for this course.',
      });
    }

    return res.status(200).json({
      success: true,
      valid: true,
      message: 'Coupon applied!',
      coupon: formatCouponSummary(coupon),
      pricing: breakdown,
    });
  } catch (error) {
    console.error('Error in validateCoupon:', error);
    return res.status(500).json({
      success: false,
      valid: false,
      message: 'Failed to validate coupon.',
    });
  }
};

/**
 * Get all coupons & recent redemptions for System Admin
 * @route GET /api/coupons/admin
 * @access Private (Admin)
 */
const getAdminCoupons = async (req, res) => {
  try {
    const { scope, status, creatorRole, search } = req.query;
    const filter = {};

    if (scope && VALID_COUPON_SCOPES.has(String(scope).toLowerCase())) {
      filter.scope = String(scope).toLowerCase();
    }
    if (status === 'active') {
      filter.isActive = true;
    } else if (status === 'inactive') {
      filter.isActive = false;
    }
    if (creatorRole && ['admin', 'instructor'].includes(String(creatorRole).toLowerCase())) {
      filter.creatorRole = String(creatorRole).toLowerCase();
    }
    if (search && String(search).trim()) {
      const term = String(search).trim();
      filter.$or = [
        { code: { $regex: term, $options: 'i' } },
        { title: { $regex: term, $options: 'i' } },
        { category: { $regex: term, $options: 'i' } },
      ];
    }

    const [coupons, allCoupons, redemptions] = await Promise.all([
      Coupon.find(filter)
        .populate('course', 'title price category')
        .populate('createdBy', 'firstName lastName email role')
        .sort({ createdAt: -1 }),
      Coupon.find(),
      CouponRedemption.find()
        .populate('user', 'firstName lastName email')
        .populate('course', 'title')
        .sort({ redeemedAt: -1 })
        .limit(30),
    ]);

    const summary = {
      totalCoupons: allCoupons.length,
      activeCoupons: allCoupons.filter((c) => Boolean(c.isActive)).length,
      systemCoupons: allCoupons.filter((c) => c.creatorRole === 'admin').length,
      instructorCoupons: allCoupons.filter((c) => c.creatorRole === 'instructor').length,
      totalRedemptions: allCoupons.reduce((sum, c) => sum + Number(c.usedCount || 0), 0),
      totalDiscountGiven: round2(
        allCoupons.reduce((sum, c) => sum + Number(c.totalDiscountGiven || 0), 0)
      ),
    };

    return res.status(200).json({
      success: true,
      summary,
      coupons,
      redemptions,
    });
  } catch (error) {
    console.error('Error in getAdminCoupons:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve admin coupons.',
    });
  }
};

/**
 * Create a system-wide, category, or course coupon as Admin
 * @route POST /api/coupons/admin
 * @access Private (Admin)
 */
const createAdminCoupon = async (req, res) => {
  try {
    const {
      code,
      title = '',
      description = '',
      scope = 'global',
      courseId,
      course: courseField,
      category = '',
      discountType = 'percentage',
      discountValue = 0,
      maxDiscountAmount = 0,
      minOrderAmount = 0,
      stackableWithSale = false,
      maxUses = 0,
      maxUsesPerUser = 1,
      firstTimeBuyersOnly = false,
      autoApply = false,
      isPublic = false,
      isActive = true,
      startsAt = null,
      expiresAt = null,
    } = req.body;

    const codeCheck = normalizeCouponCode(code);
    if (!codeCheck.ok) {
      return res.status(400).json({ success: false, message: codeCheck.message });
    }

    const existing = await Coupon.findOne({ code: codeCheck.code });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: `Coupon code "${codeCheck.code}" already exists.`,
      });
    }

    const normalizedScope = String(scope || 'global').trim().toLowerCase();
    if (!VALID_COUPON_SCOPES.has(normalizedScope)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid scope. Must be global, category, or course.',
      });
    }

    let resolvedCourseId = null;
    let resolvedCategory = '';

    if (normalizedScope === 'course') {
      const targetCourseId = courseId || courseField;
      if (!targetCourseId) {
        return res.status(400).json({
          success: false,
          message: 'courseId is required for course-scoped coupons.',
        });
      }
      const targetCourse = await Course.findById(targetCourseId);
      if (!targetCourse) {
        return res.status(404).json({ success: false, message: 'Target course not found.' });
      }
      resolvedCourseId = targetCourse._id;
    } else if (normalizedScope === 'category') {
      resolvedCategory = String(category || '').trim();
      if (!resolvedCategory) {
        return res.status(400).json({
          success: false,
          message: 'category is required for category-scoped coupons.',
        });
      }
    }

    const validation = validateDiscountAndDates({
      discountType,
      discountValue,
      startsAt,
      expiresAt,
    });
    if (!validation.ok) {
      return res.status(400).json({ success: false, message: validation.message });
    }

    const created = await Coupon.create({
      code: codeCheck.code,
      title: String(title || '').trim(),
      description: String(description || '').trim(),
      scope: normalizedScope,
      course: resolvedCourseId,
      category: resolvedCategory,
      createdBy: req.user._id,
      creatorRole: 'admin',
      discountType: validation.discountType,
      discountValue: validation.discountValue,
      maxDiscountAmount: round2(Math.max(0, Number(maxDiscountAmount || 0))),
      minOrderAmount: round2(Math.max(0, Number(minOrderAmount || 0))),
      stackableWithSale: Boolean(stackableWithSale),
      maxUses: Math.max(0, Math.round(Number(maxUses || 0))),
      maxUsesPerUser: Math.max(0, Math.round(Number(maxUsesPerUser ?? 1))),
      usedCount: 0,
      totalDiscountGiven: 0,
      firstTimeBuyersOnly: Boolean(firstTimeBuyersOnly),
      autoApply: Boolean(autoApply),
      isPublic: Boolean(isPublic),
      isActive: isActive !== undefined ? Boolean(isActive) : true,
      startsAt: validation.startsAt ?? null,
      expiresAt: validation.expiresAt ?? null,
    });

    const populated = await Coupon.findById(created._id)
      .populate('course', 'title price category')
      .populate('createdBy', 'firstName lastName email role');

    return res.status(201).json({
      success: true,
      message: 'Coupon created successfully.',
      coupon: populated || created,
    });
  } catch (error) {
    console.error('Error in createAdminCoupon:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to create coupon.',
    });
  }
};

/**
 * Get instructor's own coupons and course-scoped coupons assigned to their courses
 * @route GET /api/coupons/instructor
 * @access Private (Instructor / Admin)
 */
const getInstructorCoupons = async (req, res) => {
  try {
    const settings = await getPlatformSettings();
    const isAdminAll = req.user.role === 'admin' && String(req.query.all || '') === '1';

    const myCourses = isAdminAll
      ? await Course.find().sort({ createdAt: -1 })
      : await Course.find({ instructor: req.user._id }).sort({ createdAt: -1 });

    const myCourseIds = myCourses.map((c) => String(c._id));

    const [ownCoupons, assignedCourseCoupons] = await Promise.all([
      Coupon.find({ createdBy: req.user._id })
        .populate('course', 'title price category')
        .sort({ createdAt: -1 }),
      myCourseIds.length > 0
        ? Coupon.find({ scope: 'course', course: { $in: myCourseIds } })
            .populate('course', 'title price category')
            .sort({ createdAt: -1 })
        : Promise.resolve([]),
    ]);

    const couponMap = new Map();
    for (const c of [...ownCoupons, ...assignedCourseCoupons]) {
      couponMap.set(String(c._id), c);
    }

    const allMyCoupons = Array.from(couponMap.values()).sort(
      (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
    );

    const summary = {
      totalCoupons: allMyCoupons.length,
      activeCoupons: allMyCoupons.filter((c) => Boolean(c.isActive)).length,
      totalRedemptions: allMyCoupons.reduce((sum, c) => sum + Number(c.usedCount || 0), 0),
      totalDiscountGiven: round2(
        allMyCoupons.reduce((sum, c) => sum + Number(c.totalDiscountGiven || 0), 0)
      ),
    };

    const filterCourseId = req.query.courseId ? String(req.query.courseId).trim() : '';
    const coupons = filterCourseId
      ? allMyCoupons.filter(
          (c) => String(c.course?._id || c.course || '') === filterCourseId
        )
      : allMyCoupons;

    return res.status(200).json({
      success: true,
      allowInstructorCoupons: settings.allowInstructorCoupons !== false,
      courses: myCourses,
      summary,
      coupons,
    });
  } catch (error) {
    console.error('Error in getInstructorCoupons:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve instructor coupons.',
    });
  }
};

/**
 * Create a course-specific coupon as Instructor (or Admin)
 * @route POST /api/coupons/instructor
 * @access Private (Instructor / Admin)
 */
const createInstructorCoupon = async (req, res) => {
  try {
    const settings = await getPlatformSettings();
    if (req.user.role !== 'admin' && settings.allowInstructorCoupons === false) {
      return res.status(403).json({
        success: false,
        message: 'Instructor promotional coupons are currently disabled by the Admin.',
      });
    }

    const {
      code,
      title = '',
      description = '',
      courseId,
      course: courseField,
      discountType = 'percentage',
      discountValue = 0,
      maxDiscountAmount = 0,
      minOrderAmount = 0,
      stackableWithSale = false,
      maxUses = 0,
      maxUsesPerUser = 1,
      firstTimeBuyersOnly = false,
      autoApply = false,
      isPublic = false,
      isActive = true,
      startsAt = null,
      expiresAt = null,
    } = req.body;

    const targetCourseId = courseId || courseField;
    if (!targetCourseId) {
      return res.status(400).json({
        success: false,
        message: 'courseId is required to create a course coupon.',
      });
    }

    const targetCourse = await Course.findById(targetCourseId);
    if (!targetCourse) {
      return res.status(404).json({ success: false, message: 'Course not found.' });
    }

    if (
      req.user.role !== 'admin' &&
      String(targetCourse.instructor) !== String(req.user._id)
    ) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to create coupons for another instructor’s course.',
      });
    }

    const codeCheck = normalizeCouponCode(code);
    if (!codeCheck.ok) {
      return res.status(400).json({ success: false, message: codeCheck.message });
    }

    const existing = await Coupon.findOne({ code: codeCheck.code });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: `Coupon code "${codeCheck.code}" already exists.`,
      });
    }

    const validation = validateDiscountAndDates({
      discountType,
      discountValue,
      startsAt,
      expiresAt,
    });
    if (!validation.ok) {
      return res.status(400).json({ success: false, message: validation.message });
    }

    const created = await Coupon.create({
      code: codeCheck.code,
      title: String(title || '').trim(),
      description: String(description || '').trim(),
      scope: 'course',
      course: targetCourse._id,
      category: '',
      createdBy: req.user._id,
      creatorRole: req.user.role === 'admin' ? 'admin' : 'instructor',
      discountType: validation.discountType,
      discountValue: validation.discountValue,
      maxDiscountAmount: round2(Math.max(0, Number(maxDiscountAmount || 0))),
      minOrderAmount: round2(Math.max(0, Number(minOrderAmount || 0))),
      stackableWithSale: Boolean(stackableWithSale),
      maxUses: Math.max(0, Math.round(Number(maxUses || 0))),
      maxUsesPerUser: Math.max(0, Math.round(Number(maxUsesPerUser ?? 1))),
      usedCount: 0,
      totalDiscountGiven: 0,
      firstTimeBuyersOnly: Boolean(firstTimeBuyersOnly),
      autoApply: Boolean(autoApply),
      isPublic: Boolean(isPublic),
      isActive: isActive !== undefined ? Boolean(isActive) : true,
      startsAt: validation.startsAt ?? null,
      expiresAt: validation.expiresAt ?? null,
    });

    const populated = await Coupon.findById(created._id).populate('course', 'title price category');

    return res.status(201).json({
      success: true,
      message: 'Course coupon created successfully.',
      coupon: populated || created,
    });
  } catch (error) {
    console.error('Error in createInstructorCoupon:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to create course coupon.',
    });
  }
};

/**
 * Update an existing coupon (Admin or owning Instructor)
 * @route PUT /api/coupons/:id
 * @access Private (Instructor / Admin)
 */
const updateCoupon = async (req, res) => {
  try {
    const coupon = await Coupon.findById(req.params.id);
    if (!coupon) {
      return res.status(404).json({ success: false, message: 'Coupon not found.' });
    }

    const isAdmin = req.user.role === 'admin';
    if (!isAdmin && String(coupon.createdBy) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to update this coupon.',
      });
    }

    const {
      code,
      title,
      description,
      scope,
      courseId,
      course: courseField,
      category,
      discountType,
      discountValue,
      maxDiscountAmount,
      minOrderAmount,
      stackableWithSale,
      maxUses,
      maxUsesPerUser,
      firstTimeBuyersOnly,
      autoApply,
      isPublic,
      isActive,
      startsAt,
      expiresAt,
    } = req.body;

    if (code !== undefined) {
      const codeCheck = normalizeCouponCode(code);
      if (!codeCheck.ok) {
        return res.status(400).json({ success: false, message: codeCheck.message });
      }
      const duplicate = await Coupon.findOne({ code: codeCheck.code });
      if (duplicate && String(duplicate._id) !== String(coupon._id)) {
        return res.status(400).json({
          success: false,
          message: `Coupon code "${codeCheck.code}" already exists.`,
        });
      }
      coupon.code = codeCheck.code;
    }

    if (!isAdmin && scope !== undefined && String(scope).toLowerCase() !== 'course') {
      return res.status(403).json({
        success: false,
        message: 'Instructors can only manage course-scoped coupons.',
      });
    }

    const nextScope =
      isAdmin && scope !== undefined ? String(scope).trim().toLowerCase() : coupon.scope;
    if (!VALID_COUPON_SCOPES.has(nextScope)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid scope. Must be global, category, or course.',
      });
    }

    const requestedCourseId = courseId !== undefined ? courseId : courseField;
    if (nextScope === 'course') {
      const targetCourseId = requestedCourseId !== undefined ? requestedCourseId : coupon.course;
      if (!targetCourseId) {
        return res.status(400).json({
          success: false,
          message: 'courseId is required for course-scoped coupons.',
        });
      }
      const targetCourse = await Course.findById(targetCourseId);
      if (!targetCourse) {
        return res.status(404).json({ success: false, message: 'Target course not found.' });
      }
      if (!isAdmin && String(targetCourse.instructor) !== String(req.user._id)) {
        return res.status(403).json({
          success: false,
          message: 'You cannot move this coupon to a course you do not own.',
        });
      }
      coupon.scope = 'course';
      coupon.course = targetCourse._id;
      coupon.category = '';
    } else if (nextScope === 'category') {
      const nextCat = String(category !== undefined ? category : coupon.category || '').trim();
      if (!nextCat) {
        return res.status(400).json({
          success: false,
          message: 'category is required for category-scoped coupons.',
        });
      }
      coupon.scope = 'category';
      coupon.course = null;
      coupon.category = nextCat;
    } else {
      coupon.scope = 'global';
      coupon.course = null;
      coupon.category = '';
    }

    const nextDiscountType = discountType !== undefined ? discountType : coupon.discountType;
    const nextDiscountValue =
      discountValue !== undefined ? discountValue : coupon.discountValue;

    const validation = validateDiscountAndDates({
      discountType: nextDiscountType,
      discountValue: nextDiscountValue,
      startsAt,
      expiresAt,
      existingStartsAt: coupon.startsAt || null,
      existingExpiresAt: coupon.expiresAt || null,
    });
    if (!validation.ok) {
      return res.status(400).json({ success: false, message: validation.message });
    }

    coupon.discountType = validation.discountType;
    coupon.discountValue = validation.discountValue;
    if (validation.startsAt !== undefined) coupon.startsAt = validation.startsAt;
    if (validation.expiresAt !== undefined) coupon.expiresAt = validation.expiresAt;

    if (title !== undefined) coupon.title = String(title || '').trim();
    if (description !== undefined) coupon.description = String(description || '').trim();
    if (maxDiscountAmount !== undefined) {
      coupon.maxDiscountAmount = round2(Math.max(0, Number(maxDiscountAmount || 0)));
    }
    if (minOrderAmount !== undefined) {
      coupon.minOrderAmount = round2(Math.max(0, Number(minOrderAmount || 0)));
    }
    if (stackableWithSale !== undefined) coupon.stackableWithSale = Boolean(stackableWithSale);
    if (maxUses !== undefined) coupon.maxUses = Math.max(0, Math.round(Number(maxUses || 0)));
    if (maxUsesPerUser !== undefined) {
      coupon.maxUsesPerUser = Math.max(0, Math.round(Number(maxUsesPerUser || 0)));
    }
    if (firstTimeBuyersOnly !== undefined) {
      coupon.firstTimeBuyersOnly = Boolean(firstTimeBuyersOnly);
    }
    if (autoApply !== undefined) coupon.autoApply = Boolean(autoApply);
    if (isPublic !== undefined) coupon.isPublic = Boolean(isPublic);
    if (isActive !== undefined) coupon.isActive = Boolean(isActive);

    await coupon.save();

    const populated = await Coupon.findById(coupon._id)
      .populate('course', 'title price category')
      .populate('createdBy', 'firstName lastName email role');

    return res.status(200).json({
      success: true,
      message: 'Coupon updated successfully.',
      coupon: populated || coupon,
    });
  } catch (error) {
    console.error('Error in updateCoupon:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to update coupon.',
    });
  }
};

/**
 * Toggle coupon active status
 * @route PATCH /api/coupons/:id/toggle
 * @access Private (Instructor / Admin)
 */
const toggleCoupon = async (req, res) => {
  try {
    const coupon = await Coupon.findById(req.params.id);
    if (!coupon) {
      return res.status(404).json({ success: false, message: 'Coupon not found.' });
    }

    if (req.user.role !== 'admin' && String(coupon.createdBy) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to toggle this coupon.',
      });
    }

    coupon.isActive = !Boolean(coupon.isActive);
    await coupon.save();

    return res.status(200).json({
      success: true,
      message: `Coupon ${coupon.isActive ? 'activated' : 'deactivated'}.`,
      coupon,
    });
  } catch (error) {
    console.error('Error in toggleCoupon:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to toggle coupon status.',
    });
  }
};

/**
 * Delete a coupon
 * @route DELETE /api/coupons/:id
 * @access Private (Instructor / Admin)
 */
const deleteCoupon = async (req, res) => {
  try {
    const coupon = await Coupon.findById(req.params.id);
    if (!coupon) {
      return res.status(404).json({ success: false, message: 'Coupon not found.' });
    }

    if (req.user.role !== 'admin' && String(coupon.createdBy) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to delete this coupon.',
      });
    }

    await Coupon.findByIdAndDelete(coupon._id);

    return res.status(200).json({
      success: true,
      message: 'Coupon deleted successfully.',
    });
  } catch (error) {
    console.error('Error in deleteCoupon:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete coupon.',
    });
  }
};

module.exports = {
  getPublicCourseCoupons,
  validateCoupon,
  getAdminCoupons,
  createAdminCoupon,
  getInstructorCoupons,
  createInstructorCoupon,
  updateCoupon,
  toggleCoupon,
  deleteCoupon,
};
