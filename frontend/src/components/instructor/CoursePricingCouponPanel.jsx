/**
 * ============================================================
 * SmartLearn LMS - Instructor Course Pricing, Sale & Coupon Studio
 * ============================================================
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import API from '../../api/axios';
import AIWriterButton from '../common/AIWriterButton';
import Modal from '../common/Modal';
import {
  formatMoney,
  computeCoursePricing,
  generateRandomCouponCode,
} from '../../utils/pricing';
import toast from 'react-hot-toast';
import {
  HiOutlineTag,
  HiOutlinePlus,
  HiOutlineSparkles,
  HiOutlineClipboardCopy,
  HiOutlineLink,
  HiOutlinePencilAlt,
  HiOutlineTrash,
  HiOutlineRefresh,
  HiOutlineCurrencyDollar,
  HiOutlineExclamationCircle,
  HiOutlineClock,
} from 'react-icons/hi';

const toDateTimeLocalValue = (isoOrDate) => {
  if (!isoOrDate) return '';
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return '';
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

const formatDisplayDate = (isoOrDate) => {
  if (!isoOrDate) return null;
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const buildEmptyCouponForm = () => ({
  code: '',
  title: '',
  description: '',
  discountType: 'percentage',
  discountValue: 20,
  maxDiscountAmount: '',
  minOrderAmount: '',
  stackableWithSale: false,
  maxUses: '',
  maxUsesPerUser: 1,
  firstTimeBuyersOnly: false,
  autoApply: false,
  isPublic: true,
  isActive: true,
  startsAt: '',
  expiresAt: '',
});

const CoursePricingCouponPanel = ({ course, isAdmin = false, onCourseUpdated }) => {
  // Section A: Course Pricing & Flash / Early-Bird Sale
  const [pricingForm, setPricingForm] = useState({
    price: 0,
    discountType: 'none',
    discountValue: 0,
    discountLabel: '',
    discountStartsAt: '',
    discountEndsAt: '',
    earlyBirdLimit: 0,
    minPriceFloor: 0,
    allowCoupons: true,
    allowPlatformCoupons: true,
  });
  const [savingPricing, setSavingPricing] = useState(false);

  // Section B: Course Coupons
  const [allowInstructorCoupons, setAllowInstructorCoupons] = useState(true);
  const [couponSummary, setCouponSummary] = useState({
    totalCoupons: 0,
    activeCoupons: 0,
    totalRedemptions: 0,
    totalDiscountGiven: 0,
  });
  const [coupons, setCoupons] = useState([]);
  const [loadingCoupons, setLoadingCoupons] = useState(true);
  const [busyId, setBusyId] = useState(null);

  // Coupon Create / Edit Modal
  const [couponModalOpen, setCouponModalOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState(null);
  const [couponForm, setCouponForm] = useState(buildEmptyCouponForm);
  const [savingCoupon, setSavingCoupon] = useState(false);

  useEffect(() => {
    if (!course) return;
    setPricingForm({
      price: course.price ?? 0,
      discountType: course.discountType || 'none',
      discountValue: course.discountValue ?? 0,
      discountLabel: course.discountLabel || '',
      discountStartsAt: toDateTimeLocalValue(course.discountStartsAt),
      discountEndsAt: toDateTimeLocalValue(course.discountEndsAt),
      earlyBirdLimit: course.earlyBirdLimit ?? 0,
      minPriceFloor: course.minPriceFloor ?? 0,
      allowCoupons: course.allowCoupons !== false,
      allowPlatformCoupons: course.allowPlatformCoupons !== false,
    });
  }, [course]);

  const livePricing = useMemo(() => {
    return computeCoursePricing({
      price: Number(pricingForm.price || 0),
      discountType: pricingForm.discountType,
      discountValue: Number(pricingForm.discountValue || 0),
      discountLabel: pricingForm.discountLabel,
      discountStartsAt: pricingForm.discountStartsAt
        ? new Date(pricingForm.discountStartsAt).toISOString()
        : null,
      discountEndsAt: pricingForm.discountEndsAt
        ? new Date(pricingForm.discountEndsAt).toISOString()
        : null,
      earlyBirdLimit: Number(pricingForm.earlyBirdLimit || 0),
      minPriceFloor: Number(pricingForm.minPriceFloor || 0),
      allowCoupons: pricingForm.allowCoupons,
      allowPlatformCoupons: pricingForm.allowPlatformCoupons,
      enrollmentCount: course?.enrollmentCount || 0,
    });
  }, [pricingForm, course?.enrollmentCount]);

  const fetchCourseCoupons = useCallback(async () => {
    if (!course?._id) return;
    try {
      setLoadingCoupons(true);
      const { data } = await API.get('/coupons/instructor', {
        params: { courseId: course._id },
      });
      setAllowInstructorCoupons(data.allowInstructorCoupons !== false);
      setCouponSummary(
        data.summary || {
          totalCoupons: 0,
          activeCoupons: 0,
          totalRedemptions: 0,
          totalDiscountGiven: 0,
        }
      );
      setCoupons(data.coupons || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load course coupons.');
    } finally {
      setLoadingCoupons(false);
    }
  }, [course?._id]);

  useEffect(() => {
    fetchCourseCoupons();
  }, [fetchCourseCoupons]);

  const handleSavePricing = async (e) => {
    e.preventDefault();
    if (!course?._id) return;

    const payload = {
      price: Math.max(0, Number(pricingForm.price || 0)),
      discountType: pricingForm.discountType,
      discountValue:
        pricingForm.discountType === 'none'
          ? 0
          : Math.max(0, Number(pricingForm.discountValue || 0)),
      discountLabel: String(pricingForm.discountLabel || '').trim(),
      discountStartsAt: pricingForm.discountStartsAt
        ? new Date(pricingForm.discountStartsAt).toISOString()
        : null,
      discountEndsAt: pricingForm.discountEndsAt
        ? new Date(pricingForm.discountEndsAt).toISOString()
        : null,
      earlyBirdLimit: Math.max(0, Math.round(Number(pricingForm.earlyBirdLimit || 0))),
      minPriceFloor: Math.max(0, Number(pricingForm.minPriceFloor || 0)),
      allowCoupons: Boolean(pricingForm.allowCoupons),
      allowPlatformCoupons: Boolean(pricingForm.allowPlatformCoupons),
    };

    try {
      setSavingPricing(true);
      const { data } = await API.put(`/courses/${course._id}`, payload);
      toast.success(data.message || 'Course pricing & sale settings saved!');
      if (onCourseUpdated && data.course) {
        onCourseUpdated(data.course);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save pricing settings.');
    } finally {
      setSavingPricing(false);
    }
  };

  const openCreateCouponModal = () => {
    setEditingCoupon(null);
    const next = buildEmptyCouponForm();
    next.code = generateRandomCouponCode('COURSE');
    setCouponForm(next);
    setCouponModalOpen(true);
  };

  const openEditCouponModal = (c) => {
    setEditingCoupon(c);
    setCouponForm({
      code: c.code || '',
      title: c.title || '',
      description: c.description || '',
      discountType: c.discountType || 'percentage',
      discountValue: c.discountValue ?? 0,
      maxDiscountAmount: c.maxDiscountAmount > 0 ? c.maxDiscountAmount : '',
      minOrderAmount: c.minOrderAmount > 0 ? c.minOrderAmount : '',
      stackableWithSale: Boolean(c.stackableWithSale),
      maxUses: c.maxUses > 0 ? c.maxUses : '',
      maxUsesPerUser: c.maxUsesPerUser ?? 1,
      firstTimeBuyersOnly: Boolean(c.firstTimeBuyersOnly),
      autoApply: Boolean(c.autoApply),
      isPublic: c.isPublic !== false,
      isActive: c.isActive !== false,
      startsAt: toDateTimeLocalValue(c.startsAt),
      expiresAt: toDateTimeLocalValue(c.expiresAt),
    });
    setCouponModalOpen(true);
  };

  const handleSaveCoupon = async (e) => {
    e.preventDefault();
    if (!course?._id) return;
    const cleanCode = String(couponForm.code || '').trim().toUpperCase();
    if (!cleanCode) {
      toast.error('Coupon code is required.');
      return;
    }

    const payload = {
      courseId: course._id,
      code: cleanCode,
      title: String(couponForm.title || '').trim(),
      description: String(couponForm.description || '').trim(),
      discountType: couponForm.discountType,
      discountValue:
        couponForm.discountType === 'free' ? 100 : Number(couponForm.discountValue || 0),
      maxDiscountAmount:
        couponForm.discountType === 'percentage' && couponForm.maxDiscountAmount !== ''
          ? Number(couponForm.maxDiscountAmount)
          : 0,
      minOrderAmount: couponForm.minOrderAmount !== '' ? Number(couponForm.minOrderAmount) : 0,
      stackableWithSale: Boolean(couponForm.stackableWithSale),
      maxUses: couponForm.maxUses !== '' ? Number(couponForm.maxUses) : 0,
      maxUsesPerUser: couponForm.maxUsesPerUser !== '' ? Number(couponForm.maxUsesPerUser) : 1,
      firstTimeBuyersOnly: Boolean(couponForm.firstTimeBuyersOnly),
      autoApply: Boolean(couponForm.autoApply),
      isPublic: Boolean(couponForm.isPublic),
      isActive: Boolean(couponForm.isActive),
      startsAt: couponForm.startsAt ? new Date(couponForm.startsAt).toISOString() : null,
      expiresAt: couponForm.expiresAt ? new Date(couponForm.expiresAt).toISOString() : null,
    };

    try {
      setSavingCoupon(true);
      if (editingCoupon) {
        const { data } = await API.put(`/coupons/${editingCoupon._id}`, payload);
        toast.success(data.message || `Updated coupon ${cleanCode}.`);
      } else {
        const { data } = await API.post('/coupons/instructor', payload);
        toast.success(data.message || `Created coupon ${cleanCode}!`);
      }
      setCouponModalOpen(false);
      await fetchCourseCoupons();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save course coupon.');
    } finally {
      setSavingCoupon(false);
    }
  };

  const handleToggleCoupon = async (coupon) => {
    try {
      setBusyId(coupon._id);
      const { data } = await API.patch(`/coupons/${coupon._id}/toggle`);
      toast.success(
        data.message || `Coupon ${coupon.code} ${data.coupon?.isActive ? 'activated' : 'paused'}.`
      );
      await fetchCourseCoupons();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to toggle coupon.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteCoupon = async (coupon) => {
    if (!window.confirm(`Delete coupon "${coupon.code}"?`)) return;
    try {
      setBusyId(coupon._id);
      await API.delete(`/coupons/${coupon._id}`);
      toast.success(`Deleted coupon ${coupon.code}.`);
      await fetchCourseCoupons();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete coupon.');
    } finally {
      setBusyId(null);
    }
  };

  const copyToClipboard = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(label);
    } catch {
      toast.error('Clipboard permission denied.');
    }
  };

  const couponsDisabledByAdmin = !allowInstructorCoupons && !isAdmin;
  const instructorNet = livePricing.effectivePrice * 0.9;
  const platformFee = livePricing.effectivePrice * 0.1;

  return (
    <div className="bg-white rounded-2xl border border-surface-border shadow-card overflow-hidden animate-fade-in">
      {/* Studio Banner */}
      <div className="px-6 py-4 bg-gradient-to-r from-primary-900 to-primary-700 text-white flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-gold-300">
            Monetization &amp; Promotions Studio
          </span>
          <h2 className="text-lg font-bold flex items-center gap-2 mt-0.5">
            <HiOutlineTag className="w-5 h-5 text-gold-300" />
            <span>Course Pricing, Flash Sale &amp; Promotional Coupons</span>
          </h2>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="px-3 py-1 rounded-full bg-white/10 border border-white/20 font-mono font-bold">
            Active Price: {formatMoney(livePricing.effectivePrice)}
          </span>
          {livePricing.hasActiveSale && (
            <span className="px-3 py-1 rounded-full bg-accent-600 text-white font-bold">
              {livePricing.saleLabel || `${livePricing.savingsPercent}% OFF`}
            </span>
          )}
        </div>
      </div>

      <div className="p-6 space-y-8">
        {/* SECTION A: Course Pricing & Flash / Early-Bird Sale */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-surface-border">
            <div>
              <h3 className="text-base font-bold text-dark-900 flex items-center gap-2">
                <HiOutlineCurrencyDollar className="w-5 h-5 text-primary-600" />
                <span>Section A — Course Pricing &amp; Flash / Early-Bird Sale</span>
              </h3>
              <p className="text-xs text-dark-500">
                Set list price, scheduled flash sales, early-bird enrollment caps, and coupon eligibility rules.
              </p>
            </div>
          </div>

          {/* Live Preview Banner */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 p-4 rounded-xl bg-surface-canvas border border-surface-border">
            <div>
              <span className="text-[11px] font-bold uppercase text-dark-500">List Price</span>
              <p className="text-xl font-mono font-extrabold text-dark-900 mt-0.5">
                {formatMoney(livePricing.basePrice)}
              </p>
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase text-dark-500">
                Active Sale Price
              </span>
              <div className="flex items-baseline gap-2 mt-0.5">
                <p className="text-xl font-mono font-extrabold text-secondary-700">
                  {formatMoney(livePricing.effectivePrice)}
                </p>
                {livePricing.hasActiveSale && (
                  <span className="text-xs font-bold text-accent-700 bg-accent-50 border border-accent-200 px-2 py-0.5 rounded-full">
                    {livePricing.savingsPercent}% OFF
                  </span>
                )}
              </div>
              {pricingForm.discountType !== 'none' &&
                Number(pricingForm.discountValue) > 0 &&
                !livePricing.hasActiveSale &&
                livePricing.basePrice > 0 && (
                  <span className="text-[11px] text-gold-700 font-semibold block mt-0.5">
                    Configured sale is currently inactive (check date window / early-bird cap / floor)
                  </span>
                )}
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase text-dark-500">
                Savings Amount
              </span>
              <p className="text-xl font-mono font-extrabold text-accent-700 mt-0.5">
                {livePricing.hasActiveSale
                  ? `-${formatMoney(livePricing.saleDiscountAmount)}`
                  : '$0.00'}
              </p>
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase text-dark-500">
                Est. 90% Instructor Net
              </span>
              <p className="text-xl font-mono font-extrabold text-primary-700 mt-0.5">
                {formatMoney(instructorNet)}
              </p>
              <span className="text-[11px] text-dark-500 font-mono">
                10% Platform Fee: {formatMoney(platformFee)}
              </span>
            </div>
          </div>

          <form onSubmit={handleSavePricing} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block font-bold text-dark-700 uppercase mb-1">
                  List Price (USD)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={pricingForm.price}
                  onChange={(e) => setPricingForm((p) => ({ ...p, price: e.target.value }))}
                  className="input-field font-mono"
                />
              </div>

              <div>
                <label className="block font-bold text-dark-700 uppercase mb-1">
                  Sale Discount Type
                </label>
                <select
                  value={pricingForm.discountType}
                  onChange={(e) => setPricingForm((p) => ({ ...p, discountType: e.target.value }))}
                  className="input-field"
                >
                  <option value="none">No Active Sale</option>
                  <option value="percentage">Percentage Off (%)</option>
                  <option value="fixed">Fixed Amount Off ($)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-dark-700 uppercase mb-1">
                  {pricingForm.discountType === 'percentage' ? 'Discount (%)' : 'Discount ($)'}
                </label>
                <input
                  type="number"
                  min={0}
                  max={pricingForm.discountType === 'percentage' ? 100 : undefined}
                  step="0.01"
                  disabled={pricingForm.discountType === 'none'}
                  value={pricingForm.discountValue}
                  onChange={(e) =>
                    setPricingForm((p) => ({ ...p, discountValue: e.target.value }))
                  }
                  className="input-field font-mono"
                />
              </div>

              <div>
                <label className="block font-bold text-dark-700 uppercase mb-1">
                  Sale Badge Label
                </label>
                <input
                  type="text"
                  disabled={pricingForm.discountType === 'none'}
                  value={pricingForm.discountLabel}
                  onChange={(e) =>
                    setPricingForm((p) => ({ ...p, discountLabel: e.target.value }))
                  }
                  placeholder="e.g. Flash Sale / Early Bird"
                  className="input-field"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block font-bold text-dark-700 uppercase mb-1">
                  Sale Starts At
                </label>
                <input
                  type="datetime-local"
                  value={pricingForm.discountStartsAt}
                  onChange={(e) =>
                    setPricingForm((p) => ({ ...p, discountStartsAt: e.target.value }))
                  }
                  className="input-field"
                />
              </div>
              <div>
                <label className="block font-bold text-dark-700 uppercase mb-1">
                  Sale Ends At
                </label>
                <input
                  type="datetime-local"
                  value={pricingForm.discountEndsAt}
                  onChange={(e) =>
                    setPricingForm((p) => ({ ...p, discountEndsAt: e.target.value }))
                  }
                  className="input-field"
                />
              </div>
              <div>
                <label className="block font-bold text-dark-700 uppercase mb-1">
                  Early-Bird Seat Limit (0 = ∞)
                </label>
                <input
                  type="number"
                  min={0}
                  value={pricingForm.earlyBirdLimit}
                  onChange={(e) =>
                    setPricingForm((p) => ({ ...p, earlyBirdLimit: e.target.value }))
                  }
                  className="input-field font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-dark-700 uppercase mb-1">
                  Minimum Price Floor ($)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={pricingForm.minPriceFloor}
                  onChange={(e) =>
                    setPricingForm((p) => ({ ...p, minPriceFloor: e.target.value }))
                  }
                  className="input-field font-mono"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <div className="flex flex-wrap items-center gap-5">
                <label className="inline-flex items-center gap-2 font-semibold text-dark-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pricingForm.allowCoupons}
                    onChange={(e) =>
                      setPricingForm((p) => ({ ...p, allowCoupons: e.target.checked }))
                    }
                    className="rounded border-surface-border text-primary-600"
                  />
                  <span>Allow course promotional coupons</span>
                </label>

                <label className="inline-flex items-center gap-2 font-semibold text-dark-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pricingForm.allowPlatformCoupons}
                    onChange={(e) =>
                      setPricingForm((p) => ({ ...p, allowPlatformCoupons: e.target.checked }))
                    }
                    className="rounded border-surface-border text-primary-600"
                  />
                  <span>Allow platform-wide / category coupons</span>
                </label>
              </div>

              <button
                type="submit"
                disabled={savingPricing}
                className="btn-primary text-xs py-2 px-5"
              >
                {savingPricing ? 'Saving Pricing...' : 'Save Pricing & Sale Settings'}
              </button>
            </div>
          </form>
        </section>

        {/* SECTION B: Course Promotional Coupons */}
        <section className="space-y-4 pt-6 border-t border-surface-border">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-dark-900 flex items-center gap-2">
                <HiOutlineTag className="w-5 h-5 text-accent-600" />
                <span>Section B — Course Promotional Coupons</span>
              </h3>
              <p className="text-xs text-dark-500">
                Create shareable promo codes and one-click discounted course links for learners.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={fetchCourseCoupons}
                disabled={loadingCoupons}
                className="btn-outline text-xs py-2 px-3"
              >
                <HiOutlineRefresh className={`w-4 h-4 ${loadingCoupons ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                disabled={couponsDisabledByAdmin}
                onClick={openCreateCouponModal}
                className="btn-accent text-xs py-2 px-4 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <HiOutlinePlus className="w-4 h-4" />
                <span>Create Course Coupon</span>
              </button>
            </div>
          </div>

          {couponsDisabledByAdmin && (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
              <HiOutlineExclamationCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Instructor Course Coupons Disabled by Admin</p>
                <p className="mt-0.5">
                  The Admin has turned OFF the master &ldquo;Allow Instructor Course Coupons&rdquo; switch. You can still adjust course pricing above, while creating new instructor coupons is paused.
                </p>
              </div>
            </div>
          )}

          {/* Mini Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-surface-canvas border border-surface-border">
              <span className="font-bold uppercase text-dark-500 text-[10px]">Total Coupons</span>
              <p className="text-lg font-mono font-extrabold text-dark-900 mt-0.5">
                {couponSummary.totalCoupons ?? coupons.length}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-surface-canvas border border-surface-border">
              <span className="font-bold uppercase text-dark-500 text-[10px]">Active</span>
              <p className="text-lg font-mono font-extrabold text-secondary-700 mt-0.5">
                {couponSummary.activeCoupons ?? 0}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-surface-canvas border border-surface-border">
              <span className="font-bold uppercase text-dark-500 text-[10px]">Redemptions</span>
              <p className="text-lg font-mono font-extrabold text-primary-700 mt-0.5">
                {couponSummary.totalRedemptions ?? 0}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-surface-canvas border border-surface-border">
              <span className="font-bold uppercase text-dark-500 text-[10px]">Savings Given</span>
              <p className="text-lg font-mono font-extrabold text-accent-700 mt-0.5">
                {formatMoney(couponSummary.totalDiscountGiven ?? 0)}
              </p>
            </div>
          </div>

          {/* Coupon List */}
          {loadingCoupons ? (
            <div className="p-8 text-center text-xs text-dark-500 border border-surface-border rounded-xl">
              Loading course coupons...
            </div>
          ) : coupons.length === 0 ? (
            <div className="p-8 text-center text-xs text-dark-500 border border-dashed border-surface-border rounded-xl bg-surface-canvas/50">
              No promotional coupons created for this course yet. Click &ldquo;Create Course Coupon&rdquo; to launch one.
            </div>
          ) : (
            <div className="space-y-3">
              {coupons.map((c) => {
                const promoLink = `${window.location.origin}/courses/${course._id}?coupon=${c.code}`;
                const starts = formatDisplayDate(c.startsAt);
                const expires = formatDisplayDate(c.expiresAt);
                return (
                  <div
                    key={c._id}
                    className="p-4 rounded-xl border border-surface-border bg-white hover:border-primary-300 transition flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-extrabold text-sm px-2.5 py-1 rounded-lg bg-surface-sand border border-surface-border text-dark-900">
                          {c.code}
                        </span>
                        <span className="font-mono font-bold text-xs px-2.5 py-1 rounded-full bg-accent-50 text-accent-700 border border-accent-200">
                          {c.discountType === 'free'
                            ? '100% Free'
                            : c.discountType === 'percentage'
                            ? `${c.discountValue}% OFF${
                                Number(c.maxDiscountAmount) > 0
                                  ? ` (cap ${formatMoney(c.maxDiscountAmount)})`
                                  : ''
                              }`
                            : `${formatMoney(c.discountValue)} OFF`}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            c.isActive
                              ? 'bg-secondary-100 text-secondary-800'
                              : 'bg-dark-100 text-dark-600'
                          }`}
                        >
                          {c.isActive ? 'Active' : 'Paused'}
                        </span>
                        {c.isPublic && (
                          <span className="px-2 py-0.5 rounded bg-primary-50 text-primary-700 text-[10px] font-bold">
                            Public
                          </span>
                        )}
                        {c.autoApply && (
                          <span className="px-2 py-0.5 rounded bg-secondary-50 text-secondary-700 text-[10px] font-bold">
                            Auto-Apply
                          </span>
                        )}
                        {c.stackableWithSale && (
                          <span className="px-2 py-0.5 rounded bg-gold-50 text-gold-700 text-[10px] font-bold">
                            Stackable
                          </span>
                        )}
                        {c.firstTimeBuyersOnly && (
                          <span className="px-2 py-0.5 rounded bg-ai-50 text-ai-700 text-[10px] font-bold">
                            1st-Time Buyers
                          </span>
                        )}
                      </div>

                      <div className="text-xs text-dark-700">
                        <span className="font-bold text-dark-900">
                          {c.title || 'Course Promotion'}
                        </span>
                        {c.description && (
                          <span className="text-dark-500"> — {c.description}</span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-dark-500">
                        <span className="font-mono">
                          Uses: <strong>{c.usedCount || 0}</strong> /{' '}
                          {Number(c.maxUses) > 0 ? c.maxUses : '∞'} ({c.maxUsesPerUser || 1}/user)
                        </span>
                        {Number(c.minOrderAmount) > 0 && (
                          <span className="font-mono">
                            Min order: {formatMoney(c.minOrderAmount)}
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <HiOutlineClock className="w-3.5 h-3.5" />
                          {starts || 'Immediate'} → {expires || 'No expiry'}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => copyToClipboard(c.code, `Copied code "${c.code}"`)}
                        className="btn-outline text-xs py-1.5 px-3"
                      >
                        <HiOutlineClipboardCopy className="w-3.5 h-3.5" />
                        <span>Copy Code</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          copyToClipboard(promoLink, 'Copied shareable promo link!')
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary-50 hover:bg-primary-100 text-primary-800 border border-primary-200 font-semibold text-xs transition"
                      >
                        <HiOutlineLink className="w-3.5 h-3.5" />
                        <span>Copy Promo Link</span>
                      </button>

                      <button
                        type="button"
                        disabled={busyId === c._id}
                        onClick={() => handleToggleCoupon(c)}
                        aria-pressed={Boolean(c.isActive)}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none disabled:opacity-50 ${
                          c.isActive ? 'bg-secondary-600' : 'bg-dark-300'
                        }`}
                        title={c.isActive ? 'Turn OFF' : 'Turn ON'}
                      >
                        <span
                          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                            c.isActive ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditCouponModal(c)}
                        className="p-1.5 rounded-lg border border-surface-border text-dark-700 hover:bg-primary-50 hover:text-primary-700 transition"
                        title="Edit coupon"
                      >
                        <HiOutlinePencilAlt className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        disabled={busyId === c._id}
                        onClick={() => handleDeleteCoupon(c)}
                        className="p-1.5 rounded-lg border border-surface-border text-dark-500 hover:bg-rose-50 hover:text-rose-700 transition disabled:opacity-50"
                        title="Delete coupon"
                      >
                        <HiOutlineTrash className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Create / Edit Course Coupon Modal */}
      <Modal
        isOpen={couponModalOpen}
        onClose={() => setCouponModalOpen(false)}
        title={
          editingCoupon
            ? `Edit Course Coupon: ${editingCoupon.code}`
            : 'Create Course Promotional Coupon'
        }
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveCoupon} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div className="sm:col-span-2">
              <label className="block font-bold text-dark-700 uppercase mb-1">
                Coupon Code *
              </label>
              <input
                type="text"
                required
                value={couponForm.code}
                onChange={(e) =>
                  setCouponForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))
                }
                placeholder="COURSE-SAVE20"
                className="input-field font-mono font-bold uppercase tracking-wider"
              />
            </div>
            <button
              type="button"
              onClick={() =>
                setCouponForm((p) => ({ ...p, code: generateRandomCouponCode('COURSE') }))
              }
              className="btn-outline py-2 text-xs"
            >
              <HiOutlineSparkles className="w-4 h-4 text-primary-600" />
              <span>Generate Code</span>
            </button>
          </div>

          <div>
            <label className="block font-bold text-dark-700 uppercase mb-1">Promo Title</label>
            <input
              type="text"
              value={couponForm.title}
              onChange={(e) => setCouponForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="e.g. Cohort Launch Discount"
              className="input-field"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="block font-bold text-dark-700 uppercase">Description</label>
              <AIWriterButton
                size="xs"
                value={couponForm.description}
                onChange={(text) => setCouponForm((p) => ({ ...p, description: text }))}
                fieldType="coupon_description"
                fieldLabel="Coupon Description"
                context={{
                  code: couponForm.code,
                  title: couponForm.title,
                  discountType: couponForm.discountType,
                  discountValue: couponForm.discountValue,
                }}
              />
            </div>
            <textarea
              rows={2}
              value={couponForm.description}
              onChange={(e) => setCouponForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Optional description shown to prospective learners..."
              className="input-field"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block font-bold text-dark-700 uppercase mb-1">Discount Type</label>
              <select
                value={couponForm.discountType}
                onChange={(e) => setCouponForm((p) => ({ ...p, discountType: e.target.value }))}
                className="input-field"
              >
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed Amount ($)</option>
                {(isAdmin || editingCoupon?.discountType === 'free') && (
                  <option value="free">100% Free</option>
                )}
              </select>
            </div>
            <div>
              <label className="block font-bold text-dark-700 uppercase mb-1">
                {couponForm.discountType === 'percentage' ? 'Percent (%)' : 'Amount ($)'}
              </label>
              <input
                type="number"
                min={0}
                max={couponForm.discountType === 'percentage' ? 100 : undefined}
                step="0.01"
                disabled={couponForm.discountType === 'free'}
                value={couponForm.discountType === 'free' ? 100 : couponForm.discountValue}
                onChange={(e) =>
                  setCouponForm((p) => ({ ...p, discountValue: e.target.value }))
                }
                className="input-field font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-dark-700 uppercase mb-1">
                Max Discount Cap ($)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                disabled={couponForm.discountType !== 'percentage'}
                value={couponForm.maxDiscountAmount}
                onChange={(e) =>
                  setCouponForm((p) => ({ ...p, maxDiscountAmount: e.target.value }))
                }
                placeholder="No cap"
                className="input-field font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-dark-700 uppercase mb-1">
                Min Order ($)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={couponForm.minOrderAmount}
                onChange={(e) =>
                  setCouponForm((p) => ({ ...p, minOrderAmount: e.target.value }))
                }
                placeholder="0"
                className="input-field font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block font-bold text-dark-700 uppercase mb-1">
                Max Total Uses
              </label>
              <input
                type="number"
                min={0}
                value={couponForm.maxUses}
                onChange={(e) => setCouponForm((p) => ({ ...p, maxUses: e.target.value }))}
                placeholder="Unlimited"
                className="input-field font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-dark-700 uppercase mb-1">
                Max Uses / User
              </label>
              <input
                type="number"
                min={1}
                value={couponForm.maxUsesPerUser}
                onChange={(e) =>
                  setCouponForm((p) => ({ ...p, maxUsesPerUser: e.target.value }))
                }
                className="input-field font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-dark-700 uppercase mb-1">Starts At</label>
              <input
                type="datetime-local"
                value={couponForm.startsAt}
                onChange={(e) => setCouponForm((p) => ({ ...p, startsAt: e.target.value }))}
                className="input-field"
              />
            </div>
            <div>
              <label className="block font-bold text-dark-700 uppercase mb-1">Expires At</label>
              <input
                type="datetime-local"
                value={couponForm.expiresAt}
                onChange={(e) => setCouponForm((p) => ({ ...p, expiresAt: e.target.value }))}
                className="input-field"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-surface-canvas border border-surface-border grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="flex items-center gap-2 font-semibold text-dark-800 cursor-pointer">
              <input
                type="checkbox"
                checked={couponForm.isActive}
                onChange={(e) => setCouponForm((p) => ({ ...p, isActive: e.target.checked }))}
                className="rounded border-surface-border text-primary-600"
              />
              <span>Active immediately</span>
            </label>
            <label className="flex items-center gap-2 font-semibold text-dark-800 cursor-pointer">
              <input
                type="checkbox"
                checked={couponForm.isPublic}
                onChange={(e) => setCouponForm((p) => ({ ...p, isPublic: e.target.checked }))}
                className="rounded border-surface-border text-primary-600"
              />
              <span>Public (visible on course page)</span>
            </label>
            <label className="flex items-center gap-2 font-semibold text-dark-800 cursor-pointer">
              <input
                type="checkbox"
                checked={couponForm.autoApply}
                onChange={(e) => setCouponForm((p) => ({ ...p, autoApply: e.target.checked }))}
                className="rounded border-surface-border text-primary-600"
              />
              <span>Auto-apply at checkout</span>
            </label>
            <label className="flex items-center gap-2 font-semibold text-dark-800 cursor-pointer">
              <input
                type="checkbox"
                checked={couponForm.stackableWithSale}
                onChange={(e) =>
                  setCouponForm((p) => ({ ...p, stackableWithSale: e.target.checked }))
                }
                className="rounded border-surface-border text-primary-600"
              />
              <span>Stackable with course flash sale</span>
            </label>
            <label className="flex items-center gap-2 font-semibold text-dark-800 cursor-pointer sm:col-span-2">
              <input
                type="checkbox"
                checked={couponForm.firstTimeBuyersOnly}
                onChange={(e) =>
                  setCouponForm((p) => ({ ...p, firstTimeBuyersOnly: e.target.checked }))
                }
                className="rounded border-surface-border text-primary-600"
              />
              <span>First-time buyers only</span>
            </label>
          </div>

          <div className="pt-3 border-t border-surface-border flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setCouponModalOpen(false)}
              className="btn-outline text-xs py-2"
            >
              Cancel
            </button>
            <button type="submit" disabled={savingCoupon} className="btn-accent text-xs py-2">
              {savingCoupon
                ? 'Saving...'
                : editingCoupon
                ? 'Save Coupon Changes'
                : 'Create Course Coupon'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default CoursePricingCouponPanel;
