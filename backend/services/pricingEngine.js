/**
 * ============================================================
 * SmartLearn LMS - Course Pricing, Discount & Coupon Engine
 * ============================================================
 *
 * Single source of truth for calculating:
 *  - Course-level scheduled & early-bird sales (`computeCoursePricing`)
 *  - Multi-scope coupon eligibility & caps (`validateCouponForCourse`)
 *  - Final payable checkout amount & 90/10 revenue split (`calculateOrderPricing`)
 *
 * @module services/pricingEngine
 */

const { round2, calculateRevenueSplit } = require('./moneyTransfer');

const VALID_SALE_TYPES = new Set(['none', 'percentage', 'fixed']);
const VALID_COUPON_SCOPES = new Set(['global', 'category', 'course']);
const VALID_COUPON_TYPES = new Set(['percentage', 'fixed', 'free']);

const toDateOrNull = (val) => {
  if (!val) return null;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d;
};

/**
 * Compute live pricing and active sale status for a course.
 */
const computeCoursePricing = (course = {}, { now = new Date(), paidSalesCount = null } = {}) => {
  const basePrice = round2(Math.max(0, Number(course.price || 0)));
  const minPriceFloor = round2(Math.max(0, Number(course.minPriceFloor || 0)));
  const rawType = String(course.discountType || 'none').toLowerCase();
  const discountType = VALID_SALE_TYPES.has(rawType) ? rawType : 'none';
  const discountValue = round2(Math.max(0, Number(course.discountValue || 0)));
  const saleStartsAt = toDateOrNull(course.discountStartsAt);
  const saleEndsAt = toDateOrNull(course.discountEndsAt);
  const earlyBirdLimit = Math.max(0, Math.round(Number(course.earlyBirdLimit || 0)));
  const allowCoupons = course.allowCoupons !== false;
  const allowPlatformCoupons = course.allowPlatformCoupons !== false;
  const saleLabel = String(course.discountLabel || '').trim();

  if (basePrice <= 0) {
    return {
      basePrice: 0,
      effectivePrice: 0,
      hasActiveSale: false,
      saleDiscountAmount: 0,
      savingsPercent: 0,
      saleLabel: '',
      discountType: 'none',
      discountValue: 0,
      saleStartsAt,
      saleEndsAt,
      earlyBirdLimit,
      earlyBirdRemaining: null,
      minPriceFloor: 0,
      allowCoupons,
      allowPlatformCoupons,
      isFree: true,
    };
  }

  let windowOk = true;
  if (saleStartsAt && now < saleStartsAt) windowOk = false;
  if (saleEndsAt && now > saleEndsAt) windowOk = false;

  const trackedSales =
    paidSalesCount !== null && paidSalesCount !== undefined
      ? Math.max(0, Number(paidSalesCount || 0))
      : Math.max(0, Number(course.enrollmentCount || 0));
  const earlyBirdRemaining =
    earlyBirdLimit > 0 ? Math.max(0, earlyBirdLimit - trackedSales) : null;
  const earlyBirdOk = earlyBirdLimit === 0 || earlyBirdRemaining > 0;

  let rawDiscount = 0;
  if (windowOk && earlyBirdOk && discountType !== 'none' && discountValue > 0) {
    if (discountType === 'percentage') {
      const pct = Math.min(100, discountValue);
      rawDiscount = round2((basePrice * pct) / 100);
    } else if (discountType === 'fixed') {
      rawDiscount = round2(Math.min(basePrice, discountValue));
    }
  }

  const floorCap = Math.min(basePrice, minPriceFloor);
  const maxAllowedDiscount = round2(Math.max(0, basePrice - floorCap));
  const saleDiscountAmount = round2(Math.min(rawDiscount, maxAllowedDiscount));
  const effectivePrice = round2(Math.max(0, basePrice - saleDiscountAmount));
  const hasActiveSale = saleDiscountAmount > 0 && effectivePrice < basePrice;
  const savingsPercent =
    hasActiveSale && basePrice > 0
      ? Math.round((saleDiscountAmount / basePrice) * 100)
      : 0;

  return {
    basePrice,
    effectivePrice,
    hasActiveSale,
    saleDiscountAmount,
    savingsPercent,
    saleLabel: hasActiveSale ? saleLabel || `${savingsPercent}% OFF` : saleLabel,
    discountType,
    discountValue,
    saleStartsAt,
    saleEndsAt,
    earlyBirdLimit,
    earlyBirdRemaining,
    minPriceFloor,
    allowCoupons,
    allowPlatformCoupons,
    isFree: effectivePrice <= 0,
  };
};

/**
 * Validate whether a coupon is eligible for a specific course and buyer.
 */
const validateCouponForCourse = ({
  coupon,
  course,
  user = null,
  now = new Date(),
  paidSalesCount = null,
  userRedemptionsCount = 0,
  userCompletedOrdersCount = 0,
  allowInstructorCoupons = true,
}) => {
  const pricing = computeCoursePricing(course, { now, paidSalesCount });

  if (!coupon) {
    return { ok: false, message: 'Coupon code not found.', pricing };
  }
  if (coupon.isActive === false) {
    return { ok: false, message: 'This coupon is currently turned off.', pricing };
  }
  if (pricing.basePrice <= 0) {
    return { ok: false, message: 'This course is already free.', pricing };
  }
  if (!pricing.allowCoupons) {
    return { ok: false, message: 'Coupons are disabled for this course.', pricing };
  }

  const scope = String(coupon.scope || 'course').toLowerCase();
  const isPlatformCoupon = coupon.creatorRole === 'admin' && (scope === 'global' || scope === 'category');

  if (isPlatformCoupon && !pricing.allowPlatformCoupons) {
    return { ok: false, message: 'Platform-wide coupons cannot be used on this course.', pricing };
  }
  if (coupon.creatorRole === 'instructor' && allowInstructorCoupons === false) {
    return {
      ok: false,
      message: 'Instructor promotional coupons are currently disabled by the Admin.',
      pricing,
    };
  }

  if (scope === 'course') {
    if (String(coupon.course || '') !== String(course._id || '')) {
      return { ok: false, message: 'This coupon is not valid for this course.', pricing };
    }
  } else if (scope === 'category') {
    const targetCat = String(coupon.category || '').trim().toLowerCase();
    const courseCat = String(course.category || '').trim().toLowerCase();
    if (!targetCat || targetCat !== courseCat) {
      return {
        ok: false,
        message: `This coupon is only valid for "${coupon.category || 'another'}" courses.`,
        pricing,
      };
    }
  }

  const startsAt = toDateOrNull(coupon.startsAt);
  const expiresAt = toDateOrNull(coupon.expiresAt);
  if (startsAt && now < startsAt) {
    return {
      ok: false,
      message: `This coupon becomes active on ${startsAt.toLocaleDateString()}.`,
      pricing,
    };
  }
  if (expiresAt && now > expiresAt) {
    return { ok: false, message: 'This coupon has expired.', pricing };
  }

  const maxUses = Math.max(0, Number(coupon.maxUses || 0));
  const usedCount = Math.max(0, Number(coupon.usedCount || 0));
  if (maxUses > 0 && usedCount >= maxUses) {
    return { ok: false, message: 'This coupon has reached its maximum redemptions.', pricing };
  }

  const maxPerUser = Math.max(0, Number(coupon.maxUsesPerUser ?? 1));
  if (user && maxPerUser > 0 && Number(userRedemptionsCount || 0) >= maxPerUser) {
    return {
      ok: false,
      message: `You have already used this coupon (${maxPerUser}x limit per student).`,
      pricing,
    };
  }

  if (coupon.firstTimeBuyersOnly && user && Number(userCompletedOrdersCount || 0) > 0) {
    return {
      ok: false,
      message: 'This coupon is valid only for first-time paying learners.',
      pricing,
    };
  }

  const minOrderAmount = round2(Math.max(0, Number(coupon.minOrderAmount || 0)));
  const comparisonAmount = coupon.stackableWithSale ? pricing.effectivePrice : pricing.basePrice;
  if (minOrderAmount > 0 && comparisonAmount < minOrderAmount) {
    return {
      ok: false,
      message: `Minimum course price of $${minOrderAmount.toFixed(2)} is required for this coupon.`,
      pricing,
    };
  }

  return { ok: true, message: 'Coupon is valid!', pricing };
};

/**
 * Compute authoritative final order breakdown (course discount + optional coupon + 90/10 split).
 * If a coupon is non-stackable (`stackableWithSale === false`), it applies on `basePrice` and
 * automatically chooses the better price between the course sale and the coupon discount.
 */
const calculateOrderPricing = ({
  course,
  coupon = null,
  user = null,
  now = new Date(),
  paidSalesCount = null,
  userRedemptionsCount = 0,
  userCompletedOrdersCount = 0,
  allowInstructorCoupons = true,
}) => {
  const pricing = computeCoursePricing(course, { now, paidSalesCount });

  if (!coupon) {
    return {
      basePrice: pricing.basePrice,
      courseSaleDiscount: pricing.saleDiscountAmount,
      subtotalAfterSale: pricing.effectivePrice,
      couponDiscount: 0,
      totalDiscount: pricing.saleDiscountAmount,
      finalAmount: pricing.effectivePrice,
      isFreeAfterDiscount: pricing.effectivePrice <= 0,
      saleLabel: pricing.hasActiveSale ? pricing.saleLabel : '',
      couponApplied: null,
      pricing,
      revenueSplit: calculateRevenueSplit(pricing.effectivePrice),
    };
  }

  const validation = validateCouponForCourse({
    coupon,
    course,
    user,
    now,
    paidSalesCount,
    userRedemptionsCount,
    userCompletedOrdersCount,
    allowInstructorCoupons,
  });

  if (!validation.ok) {
    const err = new Error(validation.message);
    err.statusCode = 400;
    throw err;
  }

  const discountType = VALID_COUPON_TYPES.has(String(coupon.discountType || '').toLowerCase())
    ? String(coupon.discountType).toLowerCase()
    : 'percentage';
  const discountValue = round2(Math.max(0, Number(coupon.discountValue || 0)));
  const maxCap = round2(Math.max(0, Number(coupon.maxDiscountAmount || 0)));
  const isAdminScholarshipFree = coupon.creatorRole === 'admin' && discountType === 'free';

  const anchorPrice = coupon.stackableWithSale ? pricing.effectivePrice : pricing.basePrice;
  let rawCouponDiscount = 0;

  if (discountType === 'free') {
    rawCouponDiscount = anchorPrice;
  } else if (discountType === 'percentage') {
    const pct = Math.min(100, discountValue);
    rawCouponDiscount = round2((anchorPrice * pct) / 100);
    if (maxCap > 0) {
      rawCouponDiscount = round2(Math.min(rawCouponDiscount, maxCap));
    }
  } else if (discountType === 'fixed') {
    rawCouponDiscount = round2(Math.min(anchorPrice, discountValue));
    if (maxCap > 0) {
      rawCouponDiscount = round2(Math.min(rawCouponDiscount, maxCap));
    }
  }

  // Respect course minimum price floor unless an Admin explicitly created a 100% Free scholarship coupon
  const effectiveFloor = isAdminScholarshipFree ? 0 : Math.min(pricing.basePrice, pricing.minPriceFloor);

  let courseSaleDiscount = pricing.saleDiscountAmount;
  let couponDiscount = 0;
  let finalAmount = pricing.effectivePrice;

  if (coupon.stackableWithSale) {
    const maxExtraDiscount = round2(Math.max(0, pricing.effectivePrice - effectiveFloor));
    couponDiscount = round2(Math.min(rawCouponDiscount, maxExtraDiscount));
    finalAmount = round2(Math.max(0, pricing.effectivePrice - couponDiscount));
  } else {
    // Non-stackable coupon computes off basePrice; student gets whichever saves more (sale vs coupon)
    const maxCouponFromBase = round2(Math.max(0, pricing.basePrice - effectiveFloor));
    const boundedCoupon = round2(Math.min(rawCouponDiscount, maxCouponFromBase));
    const couponOnlyFinal = round2(Math.max(0, pricing.basePrice - boundedCoupon));

    if (couponOnlyFinal <= pricing.effectivePrice) {
      courseSaleDiscount = 0;
      couponDiscount = boundedCoupon;
      finalAmount = couponOnlyFinal;
    } else {
      // Active course sale already beats non-stackable coupon; still record 0 extra coupon deduction
      courseSaleDiscount = pricing.saleDiscountAmount;
      couponDiscount = 0;
      finalAmount = pricing.effectivePrice;
    }
  }

  const totalDiscount = round2(Math.max(0, pricing.basePrice - finalAmount));

  return {
    basePrice: pricing.basePrice,
    courseSaleDiscount,
    subtotalAfterSale: round2(Math.max(0, pricing.basePrice - courseSaleDiscount)),
    couponDiscount,
    totalDiscount,
    finalAmount,
    isFreeAfterDiscount: finalAmount <= 0,
    saleLabel: courseSaleDiscount > 0 ? pricing.saleLabel : '',
    couponApplied: {
      _id: coupon._id,
      code: coupon.code,
      title: coupon.title || coupon.code,
      scope: coupon.scope,
      creatorRole: coupon.creatorRole,
      discountType,
      discountValue,
      stackableWithSale: Boolean(coupon.stackableWithSale),
    },
    pricing,
    revenueSplit: calculateRevenueSplit(finalAmount),
  };
};

module.exports = {
  VALID_SALE_TYPES,
  VALID_COUPON_SCOPES,
  VALID_COUPON_TYPES,
  computeCoursePricing,
  validateCouponForCourse,
  calculateOrderPricing,
};
