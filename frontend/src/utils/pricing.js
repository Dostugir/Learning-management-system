/**
 * ============================================================
 * SmartLearn LMS - Client Pricing, Discount & Coupon Helpers
 * ============================================================
 */

const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

export const formatMoney = (n) => `$${round2(n).toFixed(2)}`;

export const computeCoursePricing = (course = {}, now = new Date()) => {
  if (course?.pricing && typeof course.pricing.effectivePrice === 'number') {
    return course.pricing;
  }

  const basePrice = round2(Math.max(0, Number(course?.price || 0)));
  const minPriceFloor = round2(Math.max(0, Number(course?.minPriceFloor || 0)));
  const discountType = String(course?.discountType || 'none').toLowerCase();
  const discountValue = round2(Math.max(0, Number(course?.discountValue || 0)));
  const saleStartsAt = course?.discountStartsAt ? new Date(course.discountStartsAt) : null;
  const saleEndsAt = course?.discountEndsAt ? new Date(course.discountEndsAt) : null;
  const earlyBirdLimit = Math.max(0, Math.round(Number(course?.earlyBirdLimit || 0)));
  const trackedSales = Math.max(0, Number(course?.enrollmentCount || 0));
  const earlyBirdRemaining =
    earlyBirdLimit > 0 ? Math.max(0, earlyBirdLimit - trackedSales) : null;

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
      earlyBirdRemaining,
      minPriceFloor: 0,
      allowCoupons: course?.allowCoupons !== false,
      allowPlatformCoupons: course?.allowPlatformCoupons !== false,
      isFree: true,
    };
  }

  let windowOk = true;
  if (saleStartsAt && !Number.isNaN(saleStartsAt.getTime()) && now < saleStartsAt) windowOk = false;
  if (saleEndsAt && !Number.isNaN(saleEndsAt.getTime()) && now > saleEndsAt) windowOk = false;
  const earlyBirdOk = earlyBirdLimit === 0 || earlyBirdRemaining > 0;

  let rawDiscount = 0;
  if (windowOk && earlyBirdOk && discountType !== 'none' && discountValue > 0) {
    if (discountType === 'percentage') {
      rawDiscount = round2((basePrice * Math.min(100, discountValue)) / 100);
    } else if (discountType === 'fixed') {
      rawDiscount = round2(Math.min(basePrice, discountValue));
    }
  }

  const floorCap = Math.min(basePrice, minPriceFloor);
  const saleDiscountAmount = round2(Math.min(rawDiscount, Math.max(0, basePrice - floorCap)));
  const effectivePrice = round2(Math.max(0, basePrice - saleDiscountAmount));
  const hasActiveSale = saleDiscountAmount > 0 && effectivePrice < basePrice;
  const savingsPercent = hasActiveSale ? Math.round((saleDiscountAmount / basePrice) * 100) : 0;

  return {
    basePrice,
    effectivePrice,
    hasActiveSale,
    saleDiscountAmount,
    savingsPercent,
    saleLabel: hasActiveSale ? String(course?.discountLabel || '').trim() || `${savingsPercent}% OFF` : '',
    discountType,
    discountValue,
    saleStartsAt,
    saleEndsAt,
    earlyBirdLimit,
    earlyBirdRemaining,
    minPriceFloor,
    allowCoupons: course?.allowCoupons !== false,
    allowPlatformCoupons: course?.allowPlatformCoupons !== false,
    isFree: effectivePrice <= 0,
  };
};

export const formatCountdown = (endDateInput) => {
  if (!endDateInput) return '';
  const target = new Date(endDateInput);
  if (Number.isNaN(target.getTime())) return '';
  const diffMs = target.getTime() - Date.now();
  if (diffMs <= 0) return 'Ending soon';
  const totalMins = Math.floor(diffMs / 60000);
  const days = Math.floor(totalMins / 1440);
  const hours = Math.floor((totalMins % 1440) / 60);
  const mins = totalMins % 60;
  if (days > 0) return `${days}d ${hours}h left`;
  if (hours > 0) return `${hours}h ${mins}m left`;
  return `${Math.max(1, mins)}m left`;
};

export const generateRandomCouponCode = (prefix = 'SMART') => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  const cleanPrefix = String(prefix || 'SMART')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
  return `${cleanPrefix}-${suffix}`;
};
