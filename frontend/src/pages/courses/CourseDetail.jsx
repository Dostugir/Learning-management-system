/**
 * ============================================================
 * SmartLearn Academy - Institutional Course Detail Page
 * ============================================================
 *
 * Features:
 * - Deep Petrol institutional header + metadata rail
 * - Dual-Track enrollment (Free Audit vs. Verified Certificate)
 * - Audit -> Verified checkout upgrade flow
 * - What You'll Learn outcomes & Skills tags
 * - Collapsible Syllabus Accordion with Free Preview modal
 * - Verified Learner Reviews & Rating Breakdown
 */

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useParams, Link, useNavigate, useSearchParams } from 'react-router-dom';
import API from '../../api/axios';
import { trackCourseEvent } from '../../utils/courseTracker';
import AIWriterButton from '../../components/common/AIWriterButton';
import { useAuth } from '../../context/AuthContext';
import { useNavigation } from '../../context/NavigationContext';
import { computeCoursePricing, formatMoney, formatCountdown } from '../../utils/pricing';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import Modal from '../../components/common/Modal';
import VideoTranscriptPlayer from '../../components/player/VideoTranscriptPlayer';
import LessonDocumentViewer from '../../components/course/LessonDocumentViewer';
import toast from 'react-hot-toast';
import {
  HiOutlineAcademicCap,
  HiOutlineBadgeCheck,
  HiOutlineSparkles,
  HiOutlineCheckCircle,
  HiOutlineClock,
  HiOutlineGlobeAlt,
  HiOutlineChevronDown,
  HiOutlineChevronUp,
  HiOutlinePlay,
  HiOutlineDocumentText,
  HiOutlineBookmark,
  HiBookmark,
  HiStar,
  HiOutlineStar,
  HiOutlineUsers,
  HiOutlineLockOpen,
  HiOutlinePencilAlt,
  HiOutlineTag,
  HiOutlineGift,
} from 'react-icons/hi';

const formatCouponSummary = (coupon) => {
  if (!coupon) return '';
  if (coupon.discountType === 'free') return '100% OFF';
  if (coupon.discountType === 'percentage') return `${coupon.discountValue}% OFF`;
  if (coupon.discountType === 'fixed') return `${formatMoney(coupon.discountValue)} OFF`;
  return 'PROMO';
};

const CourseDetail = () => {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const { user, isAuthenticated, isStudent, isAdmin, refreshUser } = useAuth();
  const navigate = useNavigate();
  const { getRouteState, saveRouteState, updateCurrentLabel, purgePaymentHistory } = useNavigation();

  const urlCouponCode = (searchParams.get('coupon') || '').trim().toUpperCase();
  const detailKey = `course_detail_${id}`;

  useEffect(() => {
    if (id) trackCourseEvent(id, 'view', 'detail');
  }, [id]);
  const cachedDetail = useMemo(() => getRouteState(detailKey), [detailKey, getRouteState]);

  const [course, setCourse] = useState(() => cachedDetail?.course || null);
  const [assessments, setAssessments] = useState(() => cachedDetail?.assessments || []);
  const [loading, setLoading] = useState(() => !cachedDetail?.course);
  const [enrollment, setEnrollment] = useState(() => cachedDetail?.enrollment || null);
  const [enrolling, setEnrolling] = useState(false);
  const [activeTab, setActiveTab] = useState(() => cachedDetail?.activeTab || 'syllabus');
  const [selectedTrack, setSelectedTrack] = useState(
    () => cachedDetail?.selectedTrack || 'verified'
  );
  const [expandedModules, setExpandedModules] = useState(
    () => new Set(cachedDetail?.expandedModules || [0])
  );
  const [bookmarked, setBookmarked] = useState(() => Boolean(cachedDetail?.bookmarked));

  // Free Preview Lesson Modal
  const [previewLesson, setPreviewLesson] = useState(null);
  const [previewTheater, setPreviewTheater] = useState(false);

  // Reviews State
  const [reviewData, setReviewData] = useState(
    () =>
      cachedDetail?.reviewData || {
        reviews: [],
        count: 0,
        averageRating: 0,
        breakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
      }
  );
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', comment: '' });
  const [submittingReview, setSubmittingReview] = useState(false);

  // Checkout Modal State
  const [checkoutModalOpen, setCheckoutModalOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('card');
  const [cardNumber, setCardNumber] = useState('4242 •••• •••• 4242');
  const [mobileNumber, setMobileNumber] = useState('01700000000');
  const [customerCity, setCustomerCity] = useState('Dhaka');
  const [customerAddress, setCustomerAddress] = useState('Dhaka, Bangladesh');
  const [processingPayment, setProcessingPayment] = useState(false);
  const [settings, setSettings] = useState(() => cachedDetail?.settings || null);
  const [pendingOrder, setPendingOrder] = useState(() => cachedDetail?.pendingOrder || null);

  // Public Offers & Coupon State
  const [publicCoupons, setPublicCoupons] = useState(() => cachedDetail?.publicCoupons || []);
  const [couponInput, setCouponInput] = useState(() => urlCouponCode || '');
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponError, setCouponError] = useState('');
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const autoApplyKeyRef = useRef('');
  const manuallyRemovedCouponRef = useRef(false);

  // Reward Points & Course-Only Dollars State
  const [rewardConfig, setRewardConfig] = useState(null);
  const [useRewardCredit, setUseRewardCredit] = useState(false);
  const [rewardCreditInput, setRewardCreditInput] = useState('');

  const pricing = useMemo(() => computeCoursePricing(course), [course]);
  const appliedBreakdown = appliedCoupon?.pricing || null;
  const appliedCouponCode = appliedCoupon?.coupon?.code || '';
  const basePrice = appliedBreakdown
    ? Number(appliedBreakdown.basePrice ?? pricing.basePrice)
    : pricing.basePrice;
  const courseSaleDiscount = appliedBreakdown
    ? Number(appliedBreakdown.courseSaleDiscount ?? pricing.saleDiscountAmount)
    : pricing.saleDiscountAmount;
  const couponDiscount = appliedBreakdown ? Number(appliedBreakdown.couponDiscount || 0) : 0;
  const finalAmount = appliedBreakdown
    ? Number(appliedBreakdown.finalAmount ?? pricing.effectivePrice)
    : pricing.effectivePrice;
  const activePrice = finalAmount;

  // Hybrid Reward-Dollars + Real-Money Checkout Calculations
  const subtotalBeforeReward = Math.max(0, Number(finalAmount || 0));
  const availableRewardCredit = Math.max(0, Number(user?.rewardCreditBalance || 0));
  const maxRewardPct = Number(rewardConfig?.maxRewardCreditPercentPerOrder ?? 100);
  const maxRewardByPolicy =
    Math.round(((subtotalBeforeReward * maxRewardPct) / 100) * 100) / 100;
  const maxUsableRewardCredit =
    Math.round(
      Math.min(availableRewardCredit, subtotalBeforeReward, maxRewardByPolicy) * 100
    ) / 100;
  const allowMergeWithRealMoney = rewardConfig?.allowMergeWithRealMoney !== false;
  const canCoverFullWithReward =
    subtotalBeforeReward > 0 && maxUsableRewardCredit >= subtotalBeforeReward;
  const rewardToggleBlockedByMergePolicy =
    !allowMergeWithRealMoney && !canCoverFullWithReward;

  const rewardCreditApplied = (() => {
    if (!useRewardCredit || !rewardConfig?.enabled || !isStudent || maxUsableRewardCredit <= 0) {
      return 0;
    }
    if (!allowMergeWithRealMoney) {
      return canCoverFullWithReward ? subtotalBeforeReward : 0;
    }
    const parsed = Number(rewardCreditInput);
    const raw = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    return Math.round(Math.min(raw, maxUsableRewardCredit) * 100) / 100;
  })();

  const realMoneyDue =
    Math.round(Math.max(0, subtotalBeforeReward - rewardCreditApplied) * 100) / 100;
  const estimatedPointsToEarn =
    rewardConfig?.enabled && realMoneyDue > 0
      ? Math.round(realMoneyDue * Number(rewardConfig.pointsPerDollarSpent || 0)) +
        Math.round(Number(rewardConfig.purchaseBonusPoints || 0))
      : 0;

  useEffect(() => {
    if (!useRewardCredit) return;
    if (maxUsableRewardCredit <= 0 || rewardToggleBlockedByMergePolicy) {
      setUseRewardCredit(false);
      setRewardCreditInput('');
      return;
    }
    if (!allowMergeWithRealMoney) {
      setRewardCreditInput(subtotalBeforeReward.toFixed(2));
      return;
    }
    const parsed = Number(rewardCreditInput);
    if (rewardCreditInput !== '' && Number.isFinite(parsed) && parsed > maxUsableRewardCredit) {
      setRewardCreditInput(maxUsableRewardCredit.toFixed(2));
    }
  }, [
    useRewardCredit,
    maxUsableRewardCredit,
    allowMergeWithRealMoney,
    rewardToggleBlockedByMergePolicy,
    subtotalBeforeReward,
    rewardCreditInput,
  ]);
  const saleCountdown = useMemo(
    () => (pricing.hasActiveSale ? formatCountdown(pricing.saleEndsAt) : ''),
    [pricing.hasActiveSale, pricing.saleEndsAt]
  );

  useEffect(() => {
    setAppliedCoupon(null);
    setCouponInput(urlCouponCode || '');
    setCouponError('');
    autoApplyKeyRef.current = '';
    manuallyRemovedCouponRef.current = false;
  }, [id]);

  const loadReviews = async (courseId) => {
    try {
      const { data } = await API.get(`/reviews/course/${courseId}`);
      setReviewData({
        reviews: data.reviews || [],
        count: data.count || 0,
        averageRating: data.averageRating || 0,
        breakdown: data.breakdown || { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
      });
    } catch {}
  };

  useEffect(() => {
    const fetchCourseData = async ({ silent = false } = {}) => {
      try {
        if (!silent) setLoading(true);
        const [courseRes, setRes] = await Promise.all([
          API.get(`/courses/${id}`),
          API.get('/settings').catch(() => ({ data: { settings: null } })),
        ]);
        const courseObj = courseRes.data.course;
        setCourse(courseObj);
        setSettings(setRes.data?.settings || null);
        if (!cachedDetail?.selectedTrack) {
          setSelectedTrack(courseObj.price > 0 ? 'verified' : 'verified');
        }

        const [, pubRes] = await Promise.all([
          loadReviews(courseObj._id),
          API.get(`/coupons/course/${courseObj._id}/public`).catch(() => ({
            data: { coupons: [] },
          })),
        ]);
        setPublicCoupons(Array.isArray(pubRes?.data?.coupons) ? pubRes.data.coupons : []);

        if (isAuthenticated && isStudent) {
          const [enrRes, ordRes] = await Promise.all([
            API.get('/enrollments/my-enrollments'),
            API.get('/orders/my-orders').catch(() => ({ data: { orders: [] } })),
          ]);
          const found = (enrRes.data.enrollments || []).find(
            (e) => (e.course?._id || e.course) === courseObj._id && e.status !== 'dropped'
          );
          setEnrollment(found || null);

          const pend = (ordRes.data.orders || []).find(
            (o) =>
              (o.course?._id || o.course) === courseObj._id &&
              o.status === 'pending' &&
              !(o.paymentMethod === 'shurjopay' && o.gatewayStatus === 'initiated')
          );
          setPendingOrder(pend || null);
        }

        if (isAuthenticated) {
          try {
            const [assessRes, bmRes, rwdCfgRes] = await Promise.all([
              API.get(`/assessments/course/${courseObj._id}`),
              API.get('/bookmarks'),
              API.get('/rewards/config').catch(() => ({ data: { config: null } })),
            ]);
            setAssessments(assessRes.data.assessments || []);
            const isBm = (bmRes.data.bookmarks || []).some(
              (b) => (b.course?._id || b.course) === courseObj._id
            );
            setBookmarked(isBm);
            setRewardConfig(rwdCfgRes?.data?.config || null);
          } catch {}
        }
      } catch (err) {
        console.error('Error fetching course:', err);
        toast.error('Failed to load course details.');
      } finally {
        setLoading(false);
      }
    };

    fetchCourseData({ silent: Boolean(cachedDetail?.course) });
  }, [id, isAuthenticated, isStudent, cachedDetail]);

  useEffect(() => {
    if (!course) return;
    updateCurrentLabel(course.title || 'Course Details');
    saveRouteState(detailKey, {
      course,
      assessments,
      enrollment,
      settings,
      reviewData,
      activeTab,
      selectedTrack,
      expandedModules: Array.from(expandedModules),
      bookmarked,
      pendingOrder,
      publicCoupons,
    });
  }, [
    detailKey,
    saveRouteState,
    updateCurrentLabel,
    course,
    assessments,
    enrollment,
    settings,
    reviewData,
    activeTab,
    selectedTrack,
    expandedModules,
    bookmarked,
    pendingOrder,
    publicCoupons,
  ]);

  const applyCouponCode = useCallback(
    async (rawCode, { silent = false } = {}) => {
      if (!course?._id) return false;
      const normalized = String(rawCode || '').trim().toUpperCase();
      if (!normalized) {
        if (!silent) setCouponError('Please enter a coupon code.');
        return false;
      }
      if (pricing.allowCoupons === false) {
        const msg = 'Coupons are not enabled for this course.';
        if (!silent) {
          setCouponError(msg);
          toast.error(msg);
        }
        return false;
      }
      if (!isAuthenticated) {
        setCouponInput(normalized);
        if (!silent) {
          toast(`Sign in to apply promo code ${normalized}.`);
          navigate('/login');
        }
        return false;
      }

      try {
        setValidatingCoupon(true);
        setCouponError('');
        const { data } = await API.post('/coupons/validate', {
          courseId: course._id,
          code: normalized,
        });
        if (!data?.valid || !data?.coupon || !data?.pricing) {
          const msg = data?.message || 'Invalid or expired coupon code.';
          if (!silent) {
            setCouponError(msg);
            toast.error(msg);
          }
          return false;
        }
        manuallyRemovedCouponRef.current = false;
        setAppliedCoupon({ coupon: data.coupon, pricing: data.pricing });
        setCouponInput(data.coupon.code || normalized);
        if (!silent) {
          toast.success(data.message || `Coupon ${data.coupon.code} applied!`);
        }
        return true;
      } catch (err) {
        const msg = err.response?.data?.message || 'Could not validate coupon code.';
        if (!silent) {
          setCouponError(msg);
          toast.error(msg);
        }
        return false;
      } finally {
        setValidatingCoupon(false);
      }
    },
    [course?._id, pricing.allowCoupons, isAuthenticated, navigate]
  );

  const handleRemoveCoupon = () => {
    manuallyRemovedCouponRef.current = true;
    setAppliedCoupon(null);
    setCouponInput('');
    setCouponError('');
  };

  const handleOfferBadgeClick = (coupon) => {
    if (!coupon?.code) return;
    if (appliedCouponCode === coupon.code) {
      handleRemoveCoupon();
      return;
    }
    if (!isAuthenticated) {
      setCouponInput(coupon.code);
      toast(`Promo ${coupon.code} pre-filled. Sign in to apply it at checkout.`);
      return;
    }
    applyCouponCode(coupon.code);
  };

  useEffect(() => {
    if (!course?._id || pricing.basePrice <= 0 || pricing.allowCoupons === false) return;
    if (manuallyRemovedCouponRef.current) return;

    const autoCandidate = publicCoupons.find((c) => c.autoApply);
    const targetCode = urlCouponCode || autoCandidate?.code || '';
    if (!targetCode) return;

    if (!isAuthenticated) {
      if (urlCouponCode && !couponInput) {
        setCouponInput(urlCouponCode);
      }
      return;
    }

    const attemptKey = `${course._id}:${targetCode}:auth`;
    if (autoApplyKeyRef.current === attemptKey || appliedCoupon) return;
    autoApplyKeyRef.current = attemptKey;

    applyCouponCode(targetCode, { silent: !urlCouponCode });
  }, [
    course?._id,
    pricing.basePrice,
    pricing.allowCoupons,
    publicCoupons,
    urlCouponCode,
    isAuthenticated,
    appliedCoupon,
    couponInput,
    applyCouponCode,
  ]);

  const handleToggleBookmark = async () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    try {
      const { data } = await API.post('/bookmarks/toggle', { courseId: course._id });
      setBookmarked(data.bookmarked);
      toast.success(data.message);
    } catch {
      toast.error('Could not save bookmark.');
    }
  };

  // Never keep checkout modal visible once verified enrollment is active (including on Back navigation)
  useEffect(() => {
    if (enrollment && enrollment.status !== 'dropped' && enrollment.trackType !== 'audit') {
      setCheckoutModalOpen(false);
    }
  }, [enrollment]);

  const handleEnrollAction = async (chosenTrack = selectedTrack) => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }

    if (pricing.basePrice > 0 && chosenTrack === 'verified') {
      setCheckoutModalOpen(true);
      return;
    }

    try {
      setEnrolling(true);
      const { data } = await API.post('/enrollments/enroll', {
        courseId: course._id,
        trackType: chosenTrack,
      });
      setEnrollment(data.enrollment);
      toast.success(data.message);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to enroll.');
    } finally {
      setEnrolling(false);
    }
  };

  const handleCompletePayment = async (e) => {
    e.preventDefault();
    try {
      setProcessingPayment(true);
      const rewardPayload =
        rewardCreditApplied > 0
          ? { useRewardCredit: true, rewardCreditAmount: rewardCreditApplied }
          : { useRewardCredit: false, rewardCreditAmount: 0 };

      if (realMoneyDue > 0 && paymentMethod === 'shurjopay') {
        const { data } = await API.post('/orders/shurjopay/initiate', {
          courseId: course._id,
          couponCode: appliedCouponCode || undefined,
          ...rewardPayload,
          customerPhone: mobileNumber,
          customerAddress,
          customerCity,
        });
        if (!data?.checkoutUrl) {
          throw new Error('shurjoPay gateway did not return a checkout URL.');
        }
        setCheckoutModalOpen(false);
        window.location.assign(data.checkoutUrl);
        return;
      }

      const { data } = await API.post('/orders/checkout', {
        courseId: course._id,
        paymentMethod: realMoneyDue === 0 ? 'free' : paymentMethod,
        couponCode: appliedCouponCode || undefined,
        ...rewardPayload,
      });
      setCheckoutModalOpen(false);
      setUseRewardCredit(false);
      setRewardCreditInput('');
      purgePaymentHistory();
      await refreshUser?.();

      if (data.requiresApproval) {
        setPendingOrder(data.order);
        saveRouteState(detailKey, (prev) => ({
          ...(prev || {}),
          pendingOrder: data.order,
        }));
        toast.success(
          data.message || 'Payment submitted! Verified Track unlocks once Admin accepts.'
        );
        return;
      }

      setEnrollment(data.enrollment);
      setPendingOrder(null);
      saveRouteState(detailKey, (prev) => ({
        ...(prev || {}),
        enrollment: data.enrollment,
        pendingOrder: null,
      }));
      toast.success(data.message || 'Verified Track unlocked!');
      navigate(`/course/${course._id}/learn`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Payment failed.');
    } finally {
      setProcessingPayment(false);
    }
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }
    try {
      setSubmittingReview(true);
      const { data } = await API.post(`/reviews/course/${course._id}`, reviewForm);
      toast.success(data.message);
      setReviewForm({ rating: 5, title: '', comment: '' });
      await loadReviews(course._id);
      if (data.newCourseRating) {
        setCourse((prev) => ({ ...prev, rating: data.newCourseRating }));
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not submit review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const toggleModule = (idx) => {
    setExpandedModules((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  if (loading) return <LoadingSpinner text="Loading course syllabus..." />;

  if (!course) {
    return (
      <div className="text-center py-20 px-4">
        <h2 className="font-display text-2xl font-semibold text-dark-900">Course not found.</h2>
        <Link to="/courses" className="text-primary-600 font-bold text-sm mt-2 inline-block">
          Return to Catalog
        </Link>
      </div>
    );
  }

  const isEnrolled = Boolean(enrollment && enrollment.status !== 'dropped');
  const isAuditOnly = enrollment?.trackType === 'audit' && pricing.basePrice > 0;
  const isCourseOwner = Boolean(
    user &&
      course &&
      String(course.instructor?._id || course.instructor) === String(user.id || user._id)
  );
  const canManageOrPreview = Boolean(isAdmin || isCourseOwner);
  const displayRating = Number(reviewData.averageRating || course.rating || 4.8);

  return (
    <div className="min-h-screen bg-surface-canvas pb-20">
      {/* Institutional Banner */}
      <div className="bg-primary-900 text-white py-12 lg:py-16 px-4 sm:px-6 lg:px-8 border-b border-primary-800">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-8">
            {/* Breadcrumb */}
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300 mb-4">
              <Link to="/courses" className="hover:text-white">
                Catalog
              </Link>
              <span>/</span>
              <Link
                to={`/courses?category=${encodeURIComponent(course.category)}`}
                className="hover:text-white"
              >
                {course.category}
              </Link>
              <span>/</span>
              <span className="text-gold-300 font-semibold">{course.credentialType || 'Course'}</span>
            </div>

            {/* Institution Pill */}
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-white/10 border border-white/15 text-xs font-semibold text-gold-200 mb-4">
              <HiOutlineAcademicCap className="w-4 h-4 text-gold-300" />
              <span>{course.institutionName || 'SmartLearn Faculty'}</span>
            </div>

            <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight leading-tight mb-4">
              {course.title}
            </h1>

            <p className="text-slate-300 text-base leading-relaxed max-w-3xl mb-6">
              {course.description}
            </p>

            {/* Metadata Highlights */}
            <div className="flex flex-wrap items-center gap-6 text-xs sm:text-sm text-slate-200">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-primary-600 flex items-center justify-center font-bold text-white text-xs border border-white/20">
                  {course.instructor?.firstName?.[0] || 'F'}
                </div>
                <span>
                  Lead Instructor:{' '}
                  <strong className="text-white">
                    {course.instructor?.firstName} {course.instructor?.lastName}
                  </strong>
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <HiStar className="w-4 h-4 text-gold-400" />
                <span className="font-mono font-bold text-white">{displayRating.toFixed(1)}</span>
                <span className="text-slate-400">({reviewData.count} reviews)</span>
              </div>

              <div className="flex items-center gap-1.5">
                <HiOutlineUsers className="w-4 h-4 text-primary-300" />
                <span className="font-mono">{course.enrollmentCount || 0}</span>
                <span className="text-slate-300">enrolled learners</span>
              </div>
            </div>
          </div>

          {/* Right Enrollment & Track Card */}
          <div className="lg:col-span-4 bg-white rounded-2xl p-6 text-dark-900 shadow-modal border border-surface-border">
            {course.thumbnail && (
              <img
                src={course.thumbnail}
                alt={course.title}
                className="w-full h-40 object-cover rounded-xl mb-5 border border-surface-border"
              />
            )}

            {/* Track Choice (when not enrolled yet & paid course) */}
            {!isEnrolled && pricing.basePrice > 0 && course.auditAvailable !== false && (
              <div className="grid grid-cols-2 gap-2 p-1 bg-surface-canvas rounded-xl border border-surface-border mb-4">
                <button
                  type="button"
                  onClick={() => setSelectedTrack('verified')}
                  className={`py-2 px-2.5 rounded-lg text-xs font-bold transition ${
                    selectedTrack === 'verified'
                      ? 'bg-primary-900 text-white shadow-sm'
                      : 'text-dark-600 hover:text-dark-900'
                  }`}
                >
                  Verified Track ({activePrice === 0 ? 'Free' : formatMoney(activePrice)})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedTrack('audit')}
                  className={`py-2 px-2.5 rounded-lg text-xs font-bold transition ${
                    selectedTrack === 'audit'
                      ? 'bg-primary-900 text-white shadow-sm'
                      : 'text-dark-600 hover:text-dark-900'
                  }`}
                >
                  Free Audit ($0)
                </button>
              </div>
            )}

            {/* Price & Track Summary */}
            <div className="mb-4">
              <div className="flex items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="font-mono text-3xl font-extrabold text-dark-900">
                    {pricing.basePrice === 0 || selectedTrack === 'audit'
                      ? 'Free'
                      : activePrice === 0
                      ? 'Free'
                      : formatMoney(activePrice)}
                  </span>
                  {selectedTrack === 'verified' &&
                    pricing.basePrice > 0 &&
                    (pricing.hasActiveSale || couponDiscount > 0) && (
                      <span className="font-mono text-sm line-through text-dark-400">
                        {formatMoney(pricing.basePrice)}
                      </span>
                    )}
                </div>
                <span className="text-[11px] font-bold px-2.5 py-1 rounded bg-gold-50 text-gold-700 border border-gold-200 flex-shrink-0">
                  {pricing.basePrice === 0
                    ? 'Full Access + Certificate'
                    : selectedTrack === 'audit'
                    ? 'Open Audit Access'
                    : 'Verified Certificate Track'}
                </span>
              </div>

              {selectedTrack === 'verified' &&
                pricing.basePrice > 0 &&
                (pricing.hasActiveSale || appliedCoupon) && (
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {pricing.hasActiveSale && (
                      <>
                        <span className="px-2 py-0.5 rounded bg-accent-50 text-accent-700 border border-accent-200 text-[11px] font-extrabold">
                          {pricing.savingsPercent}% OFF
                        </span>
                        {pricing.saleLabel &&
                          pricing.saleLabel !== `${pricing.savingsPercent}% OFF` && (
                            <span className="px-2 py-0.5 rounded bg-primary-50 text-primary-700 border border-primary-200 text-[11px] font-bold">
                              {pricing.saleLabel}
                            </span>
                          )}
                        {saleCountdown && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-semibold">
                            <HiOutlineClock className="w-3 h-3" />
                            {saleCountdown}
                          </span>
                        )}
                        {pricing.earlyBirdRemaining !== null &&
                          pricing.earlyBirdRemaining > 0 && (
                            <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-bold">
                              Only {pricing.earlyBirdRemaining} early-bird spots left!
                            </span>
                          )}
                      </>
                    )}
                    {appliedCoupon && (
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
                        <HiOutlineTag className="w-3 h-3" />
                        <span>
                          {appliedCouponCode} (-{formatMoney(couponDiscount)})
                        </span>
                        <button
                          type="button"
                          onClick={handleRemoveCoupon}
                          className="underline hover:text-emerald-950 ml-0.5"
                        >
                          Clear
                        </button>
                      </span>
                    )}
                  </div>
                )}

              <ul className="mt-3 space-y-1.5 text-xs text-dark-600">
                <li className="flex items-center gap-2">
                  <HiOutlineCheckCircle className="w-4 h-4 text-secondary-600 flex-shrink-0" />
                  <span>Full video &amp; reading module access</span>
                </li>
                <li className="flex items-center gap-2">
                  <HiOutlineCheckCircle className="w-4 h-4 text-secondary-600 flex-shrink-0" />
                  <span>Inline Gemini AI Tutor &amp; Study Notes</span>
                </li>
                <li className="flex items-center gap-2">
                  {selectedTrack === 'audit' && pricing.basePrice > 0 ? (
                    <>
                      <HiOutlineLockOpen className="w-4 h-4 text-dark-400 flex-shrink-0" />
                      <span className="text-dark-400">
                        Graded exams &amp; certificate available upon upgrade
                      </span>
                    </>
                  ) : (
                    <>
                      <HiOutlineBadgeCheck className="w-4 h-4 text-gold-500 flex-shrink-0" />
                      <span className="font-semibold text-dark-900">
                        Graded quizzes + Verifiable Certificate
                      </span>
                    </>
                  )}
                </li>
              </ul>
            </div>

            {(!isEnrolled || isAuditOnly) &&
              publicCoupons.length > 0 &&
              pricing.basePrice > 0 &&
              pricing.allowCoupons !== false && (
                <div className="mb-4 p-3 rounded-xl bg-surface-canvas border border-surface-border space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-dark-600">
                    <span className="inline-flex items-center gap-1.5">
                      <HiOutlineTag className="w-3.5 h-3.5 text-primary-600" />
                      Available Promos
                    </span>
                    {appliedCoupon && (
                      <button
                        type="button"
                        onClick={handleRemoveCoupon}
                        className="text-[11px] font-semibold text-rose-600 hover:underline normal-case"
                      >
                        Clear {appliedCouponCode}
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {publicCoupons.map((c) => {
                      const isApplied = appliedCouponCode === c.code;
                      return (
                        <button
                          key={c._id || c.code}
                          type="button"
                          onClick={() => handleOfferBadgeClick(c)}
                          disabled={validatingCoupon}
                          title={c.description || c.title || c.code}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition ${
                            isApplied
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                              : 'bg-white border-primary-200 text-primary-800 hover:bg-primary-50'
                          }`}
                        >
                          <span className="font-mono">{c.code}</span>
                          <span className="text-dark-400">•</span>
                          <span>
                            {isApplied
                              ? 'Applied ✓'
                              : `${formatCouponSummary(c)} • Click to apply`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

            {canManageOrPreview ? (
              <div className="space-y-2.5">
                <Link
                  to={`/course/${course._id}/learn`}
                  className="w-full py-3 rounded-xl bg-secondary-600 hover:bg-secondary-700 text-white font-bold text-sm text-center flex items-center justify-center gap-2 shadow-sm transition"
                >
                  <HiOutlinePlay className="w-4 h-4" />
                  <span>Watch Videos &amp; Modules →</span>
                </Link>
                <Link
                  to={`/edit-course/${course._id}`}
                  className="w-full py-2.5 rounded-xl bg-primary-50 hover:bg-primary-100 text-primary-800 border border-primary-200 font-bold text-xs text-center flex items-center justify-center gap-2 transition"
                >
                  <HiOutlinePencilAlt className="w-4 h-4" />
                  <span>Edit Course, Modules &amp; Videos</span>
                </Link>
              </div>
            ) : isEnrolled ? (
              <div className="space-y-2.5">
                <Link
                  to={`/course/${course._id}/learn`}
                  className="w-full py-3 rounded-xl bg-secondary-600 hover:bg-secondary-700 text-white font-bold text-sm text-center block shadow-sm transition"
                >
                  Continue Learning Classroom →
                </Link>

                {isAuditOnly && pendingOrder && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold text-center">
                    Verified Upgrade Pending Admin Acceptance ({pendingOrder.transactionId})
                  </div>
                )}

                {isAuditOnly && !pendingOrder && (
                  <button
                    type="button"
                    onClick={() => {
                      trackCourseEvent(id, 'checkout_open', 'detail');
                      setCheckoutModalOpen(true);
                    }}
                    className="w-full py-2.5 rounded-xl bg-accent-600 hover:bg-accent-700 text-white font-bold text-xs text-center transition"
                  >
                    Upgrade to Verified Certificate (
                    {activePrice === 0 ? 'Free' : formatMoney(activePrice)})
                  </button>
                )}

                <Link
                  to="/ai-chat"
                  className="w-full py-2.5 rounded-xl border border-ai-200 bg-ai-50/70 text-ai-600 font-bold text-xs text-center flex items-center justify-center gap-2 hover:bg-ai-100 transition"
                >
                  <HiOutlineSparkles className="w-4 h-4" />
                  <span>Open Standalone AI Tutor</span>
                </Link>
              </div>
            ) : pendingOrder ? (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1">
                <p className="font-bold">Payment Pending Admin Acceptance</p>
                <p>
                  TxID <span className="font-mono">{pendingOrder.transactionId}</span> (${Number(pendingOrder.amount || 0).toFixed(2)}) is awaiting Admin approval. Verified Track unlocks automatically once accepted.
                </p>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleEnrollAction(selectedTrack)}
                disabled={enrolling}
                className="w-full py-3.5 rounded-xl bg-accent-600 hover:bg-accent-700 text-white font-bold text-sm text-center shadow-sm transition disabled:opacity-50"
              >
                {enrolling
                  ? 'Enrolling...'
                  : pricing.basePrice === 0
                  ? 'Enroll Free Now'
                  : selectedTrack === 'audit'
                  ? 'Start Free Audit Track'
                  : `Enroll Verified — ${activePrice === 0 ? 'Free' : formatMoney(activePrice)}`}
              </button>
            )}

            <button
              type="button"
              onClick={handleToggleBookmark}
              className="w-full mt-3 py-2 rounded-xl border border-surface-border hover:bg-surface-canvas text-xs font-semibold text-dark-700 flex items-center justify-center gap-1.5 transition"
            >
              {bookmarked ? (
                <>
                  <HiBookmark className="w-4 h-4 text-accent-600" />
                  <span>Saved in Library</span>
                </>
              ) : (
                <>
                  <HiOutlineBookmark className="w-4 h-4" />
                  <span>Save Course for Later</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* At-a-Glance Metadata Rail */}
      <div className="bg-white border-b border-surface-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="flex items-center gap-3">
            <HiOutlineClock className="w-5 h-5 text-primary-600 flex-shrink-0" />
            <div>
              <p className="text-[11px] uppercase font-bold text-dark-500">Duration</p>
              <p className="text-sm font-bold text-dark-900">
                {course.durationWeeks || 4} weeks ({course.effortHours || 5} hrs/wk)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <HiOutlineAcademicCap className="w-5 h-5 text-primary-600 flex-shrink-0" />
            <div>
              <p className="text-[11px] uppercase font-bold text-dark-500">Difficulty Level</p>
              <p className="text-sm font-bold text-dark-900">{course.level || 'Introductory'}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <HiOutlineGlobeAlt className="w-5 h-5 text-primary-600 flex-shrink-0" />
            <div>
              <p className="text-[11px] uppercase font-bold text-dark-500">Language</p>
              <p className="text-sm font-bold text-dark-900">{course.language || 'English'}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <HiOutlineBadgeCheck className="w-5 h-5 text-gold-500 flex-shrink-0" />
            <div>
              <p className="text-[11px] uppercase font-bold text-dark-500">Credential</p>
              <p className="text-sm font-bold text-dark-900">
                {course.credentialType || 'Verified Certificate'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Detail Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-10 space-y-10">
        {/* What You'll Learn & Skills */}
        {((course.learningOutcomes && course.learningOutcomes.length > 0) ||
          (course.skills && course.skills.length > 0)) && (
          <div className="bg-white rounded-2xl border border-surface-border p-6 sm:p-8 shadow-card grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8">
              <h2 className="font-display text-2xl font-semibold text-dark-900 mb-4">
                What You&apos;ll Learn
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {(course.learningOutcomes || []).map((item, idx) => (
                  <div key={idx} className="flex items-start gap-2.5 text-sm text-dark-700">
                    <HiOutlineCheckCircle className="w-5 h-5 text-secondary-600 flex-shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-surface-border pt-6 lg:pt-0 lg:pl-8">
              <h3 className="text-xs font-bold uppercase tracking-wider text-dark-500 mb-3">
                Skills You&apos;ll Gain
              </h3>
              <div className="flex flex-wrap gap-2">
                {(course.skills || []).map((skill) => (
                  <span
                    key={skill}
                    className="px-3 py-1 rounded-lg bg-primary-50 text-primary-800 border border-primary-200 text-xs font-semibold"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Section Tabs */}
        <div>
          <div className="flex border-b border-surface-border mb-8 gap-6 overflow-x-auto">
            {[
              { id: 'syllabus', label: `Syllabus (${course.modules?.length || 0} Modules)` },
              { id: 'assessments', label: `Assignments & Quizzes (${assessments.length})` },
              { id: 'reviews', label: `Learner Reviews (${reviewData.count})` },
              { id: 'instructor', label: 'Faculty & Institution' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`pb-3.5 text-sm font-bold border-b-2 whitespace-nowrap transition ${
                  activeTab === tab.id
                    ? 'border-primary-600 text-primary-700'
                    : 'border-transparent text-dark-500 hover:text-dark-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tab 1: Collapsible Syllabus Accordion */}
          {activeTab === 'syllabus' && (
            <div className="space-y-4">
              {course.modules && course.modules.length > 0 ? (
                course.modules.map((mod, modIdx) => {
                  const expanded = expandedModules.has(modIdx);
                  const moduleCheckpoints = assessments.filter(
                    (a) => String(a.afterModule || '') === String(mod._id)
                  );
                  return (
                    <React.Fragment key={mod._id}>
                    <div
                      className="bg-white rounded-xl border border-surface-border shadow-card overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => toggleModule(modIdx)}
                        className="w-full px-6 py-4 flex items-center justify-between text-left hover:bg-surface-canvas transition"
                      >
                        <div>
                          <span className="text-[11px] font-bold uppercase tracking-wider text-primary-600">
                            Module {modIdx + 1}
                          </span>
                          <h3 className="text-base sm:text-lg font-bold text-dark-900 mt-0.5">
                            {mod.title}
                          </h3>
                          {mod.description && (
                            <p className="text-xs text-dark-500 mt-1">{mod.description}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-3 flex-shrink-0 ml-4">
                          {mod.isLocked && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200">
                              🔒 Locked
                            </span>
                          )}
                          <span className="text-xs font-mono font-semibold px-2.5 py-1 bg-surface-sand text-dark-700 rounded-md">
                            {mod.lessons?.length || 0} units
                          </span>
                          {expanded ? (
                            <HiOutlineChevronUp className="w-5 h-5 text-dark-500" />
                          ) : (
                            <HiOutlineChevronDown className="w-5 h-5 text-dark-500" />
                          )}
                        </div>
                      </button>

                      {expanded && (
                        <div className="divide-y divide-surface-border border-t border-surface-border px-6 bg-surface-canvas/40">
                          {mod.lessons?.map((les, lesIdx) => (
                            <div
                              key={les._id}
                              className="py-3.5 flex items-center justify-between gap-4 text-sm"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                {les.contentType === 'video' ? (
                                  <HiOutlinePlay className="w-4 h-4 text-primary-600 flex-shrink-0" />
                                ) : (
                                  <HiOutlineDocumentText className="w-4 h-4 text-primary-600 flex-shrink-0" />
                                )}
                                <span className="font-medium text-dark-900 truncate">
                                  {lesIdx + 1}. {les.title}
                                </span>
                                <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-surface-sand text-dark-600">
                                  {les.contentType}
                                </span>
                                {Array.isArray(les.attachments) && les.attachments.length > 0 && (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-primary-50 text-primary-700">
                                    {les.attachments.length} {les.attachments.length === 1 ? 'File' : 'Files'}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-2.5 flex-shrink-0">
                                {(les.isFreePreview || canManageOrPreview) && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      trackCourseEvent(id, 'preview_play', 'detail');
                                      setPreviewLesson(les);
                                    }}
                                    className="px-2.5 py-1 rounded bg-primary-50 text-primary-700 hover:bg-primary-100 text-xs font-bold border border-primary-200 transition"
                                  >
                                    {les.isFreePreview ? 'Free Preview' : 'Watch Video / Unit'}
                                  </button>
                                )}
                                {canManageOrPreview && (
                                  <Link
                                    to={`/edit-course/${course._id}?editLesson=${les._id}`}
                                    className="px-2.5 py-1 rounded bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-bold border border-blue-200 transition"
                                  >
                                    Edit
                                  </Link>
                                )}
                                <span className="text-xs font-mono text-dark-500">
                                  {les.duration || 15}m
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Inline Checkpoint Strip between modules */}
                    {moduleCheckpoints.length > 0 && (
                      <div className="ml-4 pl-4 border-l-2 border-dashed border-primary-300 space-y-2">
                        {moduleCheckpoints.map((cp) => {
                          const isAssign = cp.type === 'assignment';
                          const isExam = cp.type === 'exam';
                          return (
                            <div
                              key={cp._id}
                              className={`flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-xl border border-l-4 text-xs shadow-sm ${
                                isAssign
                                  ? 'bg-orange-50 border-orange-300 border-l-orange-500 text-orange-950'
                                  : isExam
                                  ? 'bg-amber-50 border-amber-300 border-l-amber-600 text-amber-950'
                                  : 'bg-indigo-50 border-indigo-300 border-l-indigo-600 text-indigo-950'
                              }`}
                            >
                              <div className="flex flex-wrap items-center gap-2 min-w-0">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase text-white ${
                                    isAssign ? 'bg-orange-500' : isExam ? 'bg-amber-600' : 'bg-indigo-600'
                                  }`}
                                >
                                  {cp.type}
                                </span>
                                <span className="font-bold truncate">{cp.title}</span>
                                {cp.unlocksNextModule && (
                                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold">
                                    🔒 Unlocks Next Module
                                  </span>
                                )}
                              </div>
                              <span className="font-mono text-[11px] font-semibold opacity-85">
                                {cp.totalMarks} marks{cp.duration > 0 ? ` • ${cp.duration}m` : ''}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    </React.Fragment>
                  );
                })
              ) : (
                <div className="bg-white rounded-xl p-8 text-center text-dark-500 border border-surface-border">
                  No syllabus modules published for this course yet.
                </div>
              )}
            </div>
          )}

          {/* Tab 2: Assignments, Quizzes & Exams */}
          {activeTab === 'assessments' && (
            <div className="space-y-4">
              {canManageOrPreview && (
                <div className="flex flex-wrap items-center justify-between gap-2 p-4 rounded-xl bg-indigo-50/70 border border-indigo-200 text-xs">
                  <span className="font-semibold text-indigo-900">
                    Manage or generate new AI assignments &amp; quizzes for this course.
                  </span>
                  <Link
                    to={`/edit-course/${course._id}#assessments`}
                    className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
                  >
                    + Create Assignment / Quiz (AI)
                  </Link>
                </div>
              )}

              {assessments.length > 0 ? (
                assessments.map((a) => {
                  const isAssign = a.type === 'assignment';
                  const targetPath = `/course/${course._id}/${isAssign ? 'assignment' : 'quiz'}/${a._id}`;
                  const isPastDue = Boolean(a.dueDate && new Date(a.dueDate) < new Date());
                  return (
                    <div
                      key={a._id}
                      className="bg-white rounded-xl border border-surface-border p-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shadow-card"
                    >
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-[10px] font-bold uppercase px-2.5 py-0.5 rounded border ${
                              isAssign
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : a.type === 'exam'
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-ai-50 text-ai-600 border-ai-200'
                            }`}
                          >
                            {a.type}
                          </span>
                          {a.afterModuleTitle && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-primary-50 text-primary-700 border border-primary-200">
                              After: {a.afterModuleTitle}
                            </span>
                          )}
                          {isAssign && a.unlocksNextModule && a.afterModuleTitle && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                              🔒 Unlocks Next Module
                            </span>
                          )}
                          {isAssign && a.alreadyAttempted && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                              ✓ Submitted
                            </span>
                          )}
                          {a.dueDate && (
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                                isPastDue
                                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                  : 'bg-amber-50 text-amber-800 border border-amber-200'
                              }`}
                            >
                              {isPastDue ? 'Past Due: ' : 'Due: '}
                              {new Date(a.dueDate).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                        <h4 className="text-base font-bold text-dark-900">{a.title}</h4>
                        {a.description && (
                          <p className="text-xs text-dark-600 line-clamp-2">{a.description}</p>
                        )}
                        <p className="text-xs text-dark-500 font-mono">
                          {a.questionCount ?? 0} {isAssign ? 'tasks' : 'questions'} • Marks: {a.totalMarks} (pass: {a.passingMarks})
                          {a.duration > 0 ? ` • Duration: ${a.duration} mins` : isAssign ? ' • Untimed' : ''}
                        </p>
                      </div>
                      {canManageOrPreview ? (
                        <div className="flex items-center gap-2 shrink-0">
                          <Link to={targetPath} className="btn-primary text-xs">
                            {isAssign ? 'Preview Assignment →' : 'Preview Quiz →'}
                          </Link>
                          <Link
                            to={`/edit-course/${course._id}#assessments`}
                            className="px-3.5 py-2 rounded-lg border border-surface-border text-xs font-bold text-dark-700 hover:bg-surface-canvas"
                          >
                            Manage
                          </Link>
                        </div>
                      ) : isEnrolled ? (
                        isAuditOnly ? (
                          <button
                            type="button"
                            onClick={() => {
                              trackCourseEvent(id, 'checkout_open', 'detail');
                              setCheckoutModalOpen(true);
                            }}
                            className="px-4 py-2 rounded-lg bg-accent-600 text-white text-xs font-bold hover:bg-accent-700 shrink-0"
                          >
                            Upgrade to Unlock Graded {isAssign ? 'Assignment' : 'Exam'}
                          </button>
                        ) : (
                          <Link to={targetPath} className="btn-primary text-xs shrink-0">
                            {isAssign ? 'Open Assignment →' : 'Attempt Assessment →'}
                          </Link>
                        )
                      ) : (
                        <span className="text-xs text-dark-500 font-semibold shrink-0">
                          Enroll to access
                        </span>
                      )}
                    </div>
                  );
                })
              ) : (
                <div className="bg-white rounded-xl p-8 text-center text-dark-500 border border-surface-border">
                  {isAuthenticated
                    ? 'No published assignments or quizzes yet for this course.'
                    : 'Sign in to inspect course assignments and quizzes.'}
                </div>
              )}
            </div>
          )}

          {/* Tab 3: Verified Learner Reviews */}
          {activeTab === 'reviews' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-4 space-y-6">
                <div className="bg-white rounded-xl border border-surface-border p-6 shadow-card">
                  <p className="text-xs font-bold uppercase tracking-wider text-dark-500">
                    Learner Rating
                  </p>
                  <div className="flex items-baseline gap-3 mt-2 mb-4">
                    <span className="font-mono text-4xl font-extrabold text-dark-900">
                      {displayRating.toFixed(1)}
                    </span>
                    <div className="flex items-center gap-0.5 text-gold-500">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <HiStar key={n} className="w-5 h-5" />
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    {[5, 4, 3, 2, 1].map((star) => {
                      const count = reviewData.breakdown[star] || 0;
                      const pct = reviewData.count > 0 ? Math.round((count / reviewData.count) * 100) : 0;
                      return (
                        <div key={star} className="flex items-center gap-2 text-xs">
                          <span className="w-8 font-mono font-semibold text-dark-700">{star}★</span>
                          <div className="flex-1 h-2 bg-surface-sand rounded-full overflow-hidden">
                            <div
                              className="h-full bg-gold-500 rounded-full"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="w-8 text-right font-mono text-dark-500">{count}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Review Form */}
                <form
                  onSubmit={handleSubmitReview}
                  className="bg-white rounded-xl border border-surface-border p-6 shadow-card space-y-3"
                >
                  <h4 className="text-sm font-bold text-dark-900">Share Your Feedback</h4>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setReviewForm({ ...reviewForm, rating: star })}
                        className="p-1"
                      >
                        {star <= reviewForm.rating ? (
                          <HiStar className="w-6 h-6 text-gold-500" />
                        ) : (
                          <HiOutlineStar className="w-6 h-6 text-dark-400" />
                        )}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={reviewForm.title}
                    onChange={(e) => setReviewForm({ ...reviewForm, title: e.target.value })}
                    placeholder="Headline (optional)"
                    className="w-full px-3 py-2 border border-surface-border rounded-lg text-sm outline-none focus:border-primary-600"
                  />
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-dark-600 uppercase">Your Review</span>
                      <AIWriterButton
                        size="xs"
                        value={reviewForm.comment}
                        onChange={(text) => setReviewForm({ ...reviewForm, comment: text })}
                        fieldType="course_review"
                        fieldLabel="Course Review"
                        context={{
                          courseTitle: course?.title,
                          rating: reviewForm.rating,
                          headline: reviewForm.title,
                        }}
                      />
                    </div>
                    <textarea
                      rows={3}
                      required
                      value={reviewForm.comment}
                      onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
                      placeholder="What helped you most in this course?"
                      className="w-full px-3 py-2 border border-surface-border rounded-lg text-sm outline-none focus:border-primary-600"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="btn-primary w-full text-xs"
                  >
                    {submittingReview ? 'Publishing...' : 'Publish Review'}
                  </button>
                </form>
              </div>

              <div className="lg:col-span-8 space-y-4">
                {reviewData.reviews.length > 0 ? (
                  reviewData.reviews.map((rev) => (
                    <div
                      key={rev._id}
                      className="bg-white rounded-xl border border-surface-border p-6 shadow-card"
                    >
                      <div className="flex items-center justify-between gap-3 mb-2">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-primary-900 text-white text-xs font-bold flex items-center justify-center">
                            {rev.user?.firstName?.[0] || 'L'}
                          </div>
                          <div>
                            <p className="text-sm font-bold text-dark-900">
                              {rev.user?.firstName} {rev.user?.lastName}
                            </p>
                            <p className="text-[11px] text-dark-500">
                              {new Date(rev.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-gold-50 text-gold-700 font-mono text-xs font-bold">
                          <HiStar className="w-3.5 h-3.5 text-gold-500" />
                          {rev.rating}.0
                        </span>
                      </div>
                      {rev.title && (
                        <h5 className="text-sm font-bold text-dark-900 mb-1">{rev.title}</h5>
                      )}
                      <p className="text-sm text-dark-600 leading-relaxed">{rev.comment}</p>
                    </div>
                  ))
                ) : (
                  <div className="bg-white rounded-xl border border-surface-border p-8 text-center text-dark-500">
                    No learner reviews posted yet. Be the first to review!
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab 4: Instructor */}
          {activeTab === 'instructor' && (
            <div className="bg-white rounded-xl border border-surface-border p-8 shadow-card">
              <div className="flex items-center gap-4 mb-4">
                <div className="w-16 h-16 rounded-2xl bg-primary-900 text-white flex items-center justify-center font-extrabold text-2xl">
                  {course.instructor?.firstName?.[0] || 'F'}
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-primary-600">
                    {course.institutionName || 'SmartLearn Faculty'}
                  </span>
                  <h3 className="text-xl font-bold text-dark-900">
                    {course.instructor?.firstName} {course.instructor?.lastName}
                  </h3>
                  <p className="text-xs text-dark-500">{course.instructor?.email}</p>
                </div>
              </div>
              <p className="text-sm text-dark-700 leading-relaxed max-w-3xl">
                {course.instructor?.bio || 'Lead faculty educator on SmartLearn Academy.'}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Video, Transcript & Lesson Preview Modal */}
      <Modal
        isOpen={Boolean(previewLesson)}
        onClose={() => setPreviewLesson(null)}
        title={previewLesson ? `Preview: ${previewLesson.title}` : 'Lesson Preview'}
        maxWidth={previewTheater ? 'max-w-7xl' : 'max-w-4xl'}
      >
        {previewLesson && (
          <div className="space-y-4">
            <span className="inline-block px-2.5 py-0.5 rounded bg-primary-50 text-primary-700 text-xs font-bold uppercase">
              {previewLesson.contentType} Unit • {previewLesson.duration || 15} mins
            </span>

            <VideoTranscriptPlayer lesson={previewLesson} onTheaterChange={setPreviewTheater} />
            <LessonDocumentViewer lesson={previewLesson} />

            {previewLesson.lessonInfo && (
              <div className="p-3.5 rounded-xl bg-primary-50 border border-primary-200 text-xs text-dark-800">
                <strong className="block uppercase text-[10px] text-primary-700 mb-1">
                  Lesson Info
                </strong>
                <p className="whitespace-pre-wrap">{previewLesson.lessonInfo}</p>
              </div>
            )}

            <div className="p-4 rounded-xl bg-surface-canvas border border-surface-border text-sm text-dark-800 whitespace-pre-wrap leading-relaxed max-h-60 overflow-y-auto">
              {previewLesson.content || 'Preview material ready inside the classroom.'}
            </div>

            {canManageOrPreview ? (
              <div className="flex flex-wrap gap-2 justify-end">
                <Link
                  to={`/edit-course/${course._id}?editLesson=${previewLesson._id}`}
                  className="px-4 py-2 rounded-lg bg-blue-600 text-white font-bold text-xs"
                >
                  Edit This Video / Transcript / Info
                </Link>
                <Link
                  to={`/course/${course._id}/learn?lesson=${previewLesson._id}`}
                  className="px-4 py-2 rounded-lg bg-secondary-600 text-white font-bold text-xs"
                >
                  Open in Full Classroom →
                </Link>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setPreviewLesson(null);
                  handleEnrollAction(
                    pricing.basePrice > 0 && course.auditAvailable !== false ? 'audit' : 'verified'
                  );
                }}
                className="btn-accent w-full text-xs"
              >
                Start Full Course Free →
              </button>
            )}
          </div>
        )}
      </Modal>

      {/* Commercial Checkout Modal */}
      <Modal
        isOpen={checkoutModalOpen}
        onClose={() => setCheckoutModalOpen(false)}
        title="Verified Certificate Track Checkout"
      >
        <form onSubmit={handleCompletePayment} className="space-y-4">
          <div className="p-4 bg-surface-canvas rounded-xl border border-surface-border">
            <div className="flex justify-between items-center gap-3 text-sm font-bold text-dark-900">
              <span>{course.title}</span>
              <div className="text-right flex-shrink-0">
                {(courseSaleDiscount > 0 || couponDiscount > 0) && (
                  <span className="text-xs font-mono line-through text-dark-400 mr-2">
                    {formatMoney(basePrice)}
                  </span>
                )}
                <span className="text-lg font-mono text-primary-700 font-extrabold">
                  {finalAmount === 0 ? 'Free' : formatMoney(finalAmount)}
                </span>
              </div>
            </div>
            <p className="text-xs text-dark-500 mt-1">
              Unlocks graded assessments, AI rubric evaluation, and a cryptographically verifiable credential.
            </p>
          </div>

          {/* Coupon Code Input & Public Promo Chips */}
          <div className="p-3.5 rounded-xl bg-white border border-surface-border space-y-2.5">
            <label className="flex items-center gap-1.5 text-xs font-bold text-dark-700 uppercase">
              <HiOutlineTag className="w-3.5 h-3.5 text-primary-600" />
              <span>Promo / Coupon Code</span>
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={couponInput}
                onChange={(e) => {
                  setCouponInput(e.target.value.toUpperCase());
                  if (couponError) setCouponError('');
                }}
                disabled={pricing.allowCoupons === false || validatingCoupon}
                placeholder={
                  pricing.allowCoupons === false
                    ? 'Coupons disabled for this course'
                    : 'Enter promo code'
                }
                className="flex-1 px-3 py-2 border border-surface-border rounded-lg text-sm font-mono uppercase outline-none focus:border-primary-600 disabled:bg-surface-canvas disabled:text-dark-400"
              />
              {appliedCoupon && couponInput.trim().toUpperCase() === appliedCouponCode ? (
                <button
                  type="button"
                  onClick={handleRemoveCoupon}
                  className="px-4 py-2 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition"
                >
                  Remove
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => applyCouponCode(couponInput)}
                  disabled={
                    pricing.allowCoupons === false || validatingCoupon || !couponInput.trim()
                  }
                  className="px-4 py-2 rounded-lg bg-primary-900 hover:bg-primary-800 text-white text-xs font-bold transition disabled:opacity-50"
                >
                  {validatingCoupon ? 'Checking...' : 'Apply'}
                </button>
              )}
            </div>

            {appliedCoupon && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                <span className="inline-flex items-center gap-1.5">
                  <HiOutlineCheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  <span>
                    <strong className="font-mono">{appliedCouponCode}</strong> applied — saving{' '}
                    {formatMoney(couponDiscount)}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={handleRemoveCoupon}
                  className="text-emerald-900 underline font-bold hover:text-emerald-950"
                >
                  Remove
                </button>
              </div>
            )}

            {couponError && (
              <p className="text-xs font-semibold text-rose-600">{couponError}</p>
            )}

            {pricing.allowCoupons === false && (
              <p className="text-[11px] text-dark-500">
                Promotional coupons are not enabled for this course.
              </p>
            )}

            {publicCoupons.length > 0 && pricing.allowCoupons !== false && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] font-semibold text-dark-500">Available:</span>
                {publicCoupons.map((c) => {
                  const isApplied = appliedCouponCode === c.code;
                  return (
                    <button
                      key={c._id || c.code}
                      type="button"
                      onClick={() => handleOfferBadgeClick(c)}
                      disabled={validatingCoupon}
                      title={c.description || c.title || c.code}
                      className={`px-2 py-0.5 rounded-md border text-[11px] font-bold transition ${
                        isApplied
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                          : 'bg-surface-canvas border-surface-border text-primary-800 hover:border-primary-300 hover:bg-primary-50'
                      }`}
                    >
                      <span className="font-mono">{c.code}</span> ({formatCouponSummary(c)})
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Use Course Reward Dollars Panel */}
          {rewardConfig?.enabled &&
            isStudent &&
            subtotalBeforeReward > 0 &&
            availableRewardCredit > 0 && (
              <div className="p-3.5 rounded-xl bg-gradient-to-r from-gold-50 via-white to-secondary-50 border border-gold-200 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <label
                    className={`flex items-start gap-2.5 text-xs ${
                      rewardToggleBlockedByMergePolicy ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={useRewardCredit}
                      disabled={rewardToggleBlockedByMergePolicy}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setUseRewardCredit(checked);
                        if (checked) {
                          const defaultAmt = allowMergeWithRealMoney
                            ? maxUsableRewardCredit
                            : subtotalBeforeReward;
                          setRewardCreditInput(defaultAmt.toFixed(2));
                        } else {
                          setRewardCreditInput('');
                        }
                      }}
                      className="mt-0.5 w-4 h-4 rounded border-gold-400 text-secondary-600 focus:ring-secondary-500"
                    />
                    <div>
                      <span className="inline-flex items-center gap-1.5 font-bold text-dark-900">
                        <HiOutlineGift className="w-4 h-4 text-gold-600" />
                        <span>Use Course Reward Dollars</span>
                      </span>
                      <p className="text-[11px] text-dark-600 mt-0.5">
                        Available:{' '}
                        <strong className="font-mono text-secondary-700">
                          {formatMoney(availableRewardCredit)}
                        </strong>{' '}
                        • Max for this order:{' '}
                        <strong className="font-mono text-dark-900">
                          {formatMoney(maxUsableRewardCredit)}
                        </strong>
                      </p>
                    </div>
                  </label>
                  <Link
                    to="/rewards"
                    className="text-[11px] font-bold text-primary-700 hover:underline whitespace-nowrap"
                  >
                    Rewards Hub
                  </Link>
                </div>

                {rewardToggleBlockedByMergePolicy && (
                  <p className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                    Partial merging with real money is disabled by policy. You need at least{' '}
                    <strong className="font-mono">{formatMoney(subtotalBeforeReward)}</strong> in
                    reward dollars to cover this order 100%.
                  </p>
                )}

                {useRewardCredit && allowMergeWithRealMoney && maxUsableRewardCredit > 0 && (
                  <div className="flex items-center gap-2 pt-1">
                    <div className="relative flex-1">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs font-bold text-dark-500">
                        $
                      </span>
                      <input
                        type="number"
                        min="0"
                        max={maxUsableRewardCredit}
                        step="0.01"
                        value={rewardCreditInput}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === '') {
                            setRewardCreditInput('');
                            return;
                          }
                          const num = Number(val);
                          if (!Number.isFinite(num) || num < 0) return;
                          setRewardCreditInput(
                            num > maxUsableRewardCredit ? maxUsableRewardCredit.toFixed(2) : val
                          );
                        }}
                        placeholder="0.00"
                        className="w-full pl-7 pr-3 py-2 rounded-lg border border-gold-300 bg-white font-mono text-sm font-bold text-dark-900 outline-none focus:border-secondary-600 focus:ring-2 focus:ring-secondary-100"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => setRewardCreditInput(maxUsableRewardCredit.toFixed(2))}
                      className="px-3 py-2 rounded-lg bg-secondary-600 hover:bg-secondary-700 text-white text-xs font-bold whitespace-nowrap transition"
                    >
                      Use Max
                    </button>
                  </div>
                )}

                <p className="text-[11px] text-dark-500">
                  {allowMergeWithRealMoney
                    ? maxRewardPct < 100
                      ? `Reward dollars can cover up to ${maxRewardPct}% of this course and merge smoothly with real money.`
                      : 'Course-only reward dollars can cover up to 100% or merge smoothly with real money.'
                    : 'This order can only be paid using reward dollars when covering 100% of the total.'}
                </p>
              </div>
            )}

          {/* Itemized Order Breakdown */}
          <div className="p-3.5 rounded-xl bg-surface-canvas border border-surface-border space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <p className="font-bold uppercase tracking-wider text-dark-500 text-[11px]">
                Order Breakdown
              </p>
              {estimatedPointsToEarn > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gold-50 border border-gold-200 text-gold-800 font-mono text-[10px] font-bold">
                  <HiOutlineGift className="w-3 h-3 text-gold-600" />
                  <span>Earn +{estimatedPointsToEarn.toLocaleString()} Reward Points</span>
                </span>
              )}
            </div>
            <div className="flex justify-between text-dark-700">
              <span>Regular Course Price</span>
              <span className="font-mono font-semibold">{formatMoney(basePrice)}</span>
            </div>
            {courseSaleDiscount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>
                  Course Sale Discount
                  {pricing.saleLabel ? ` (${pricing.saleLabel})` : ''}
                </span>
                <span className="font-mono font-semibold">
                  -{formatMoney(courseSaleDiscount)}
                </span>
              </div>
            )}
            {couponDiscount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>
                  Coupon Discount (<span className="font-mono font-bold">{appliedCouponCode}</span>)
                </span>
                <span className="font-mono font-semibold">-{formatMoney(couponDiscount)}</span>
              </div>
            )}
            {rewardCreditApplied > 0 && (
              <div className="flex justify-between text-secondary-700 font-semibold">
                <span className="inline-flex items-center gap-1">
                  <HiOutlineGift className="w-3.5 h-3.5 text-gold-600" />
                  <span>Reward Dollars Applied</span>
                </span>
                <span className="font-mono font-bold">-{formatMoney(rewardCreditApplied)}</span>
              </div>
            )}
            <div className="pt-2 border-t border-surface-border flex justify-between items-center text-sm font-extrabold text-dark-900">
              <span>{rewardCreditApplied > 0 ? 'Real Money Due' : 'Total Due'}</span>
              <span className="font-mono text-primary-700">
                {realMoneyDue === 0 ? 'Free ($0.00)' : formatMoney(realMoneyDue)}
              </span>
            </div>
          </div>

          {realMoneyDue > 0 && settings && !settings.allowPaymentReceive && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
              Course payment receiving is currently turned OFF by the Admin.
            </div>
          )}

          {realMoneyDue > 0 &&
            settings?.requireAdminPaymentApproval &&
            settings?.allowPaymentReceive && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                <strong>Admin Payment Acceptance Active:</strong> Your payment will enter Pending
                status until accepted by Admin, then Verified Track unlocks automatically.
              </div>
            )}

          {realMoneyDue === 0 && rewardCreditApplied > 0 ? (
            <div className="p-4 rounded-xl bg-secondary-50 border border-secondary-200 text-secondary-900 space-y-1">
              <div className="flex items-center gap-2 font-bold text-sm">
                <HiOutlineCheckCircle className="w-5 h-5 text-secondary-600 flex-shrink-0" />
                <span>Covered 100% by Course Reward Dollars — Instant Verified Access</span>
              </div>
              <p className="text-xs text-secondary-800 pl-7">
                {formatMoney(rewardCreditApplied)} will be deducted from your course-only reward
                balance with no real-money charge.
              </p>
            </div>
          ) : realMoneyDue === 0 ? (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-1">
              <div className="flex items-center gap-2 font-bold text-sm">
                <HiOutlineCheckCircle className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                <span>
                  {appliedCouponCode
                    ? '100% Covered by Coupon — Free Verified Enrollment'
                    : '100% Discount Applied — Free Verified Enrollment'}
                </span>
              </div>
              <p className="text-xs text-emerald-800 pl-7">
                No payment details required. Confirm below to unlock the Verified Certificate Track immediately.
              </p>
            </div>
          ) : (
            <>
              <div>
                <label className="block text-xs font-bold text-dark-700 uppercase mb-2">
                  Select Payment Method
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {[
                    { id: 'card', name: 'Card' },
                    { id: 'bkash', name: 'bKash' },
                    { id: 'nagad', name: 'Nagad' },
                    { id: 'stripe', name: 'Stripe' },
                    ...(settings?.shurjopayEnabled !== false
                      ? [{ id: 'shurjopay', name: 'shurjoPay' }]
                      : []),
                    { id: 'wallet', name: 'Wallet' },
                  ].map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPaymentMethod(m.id)}
                      className={`py-2 px-1 text-xs font-bold rounded-lg border transition ${
                        paymentMethod === m.id
                          ? m.id === 'shurjopay'
                            ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                            : 'border-primary-600 bg-primary-50 text-primary-700'
                          : 'border-surface-border text-dark-600 hover:bg-surface-canvas'
                      }`}
                    >
                      {m.name}
                    </button>
                  ))}
                </div>
              </div>

              {paymentMethod === 'shurjopay' ? (
                <div className="space-y-3">
                  <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-emerald-900">
                        shurjoPay Hosted Checkout (bKash, Nagad, Cards, NetBanking)
                      </span>
                      <span className="px-2 py-0.5 rounded bg-white border border-emerald-300 text-[10px] font-bold uppercase text-emerald-800">
                        {settings?.shurjopayMode === 'production' ? 'Live' : 'Sandbox'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between font-bold text-emerald-950 pt-1">
                      <span>Gateway Charge</span>
                      <span className="font-mono text-sm">
                        {settings?.shurjopayCurrency === 'USD'
                          ? `${formatMoney(realMoneyDue)} USD`
                          : `৳${Math.max(
                              1,
                              Math.round(
                                realMoneyDue *
                                  Number(settings?.shurjopayExchangeRate || 120) *
                                  100
                              ) / 100
                            ).toLocaleString()} BDT`}
                      </span>
                    </div>
                    {settings?.shurjopayCurrency !== 'USD' && (
                      <p className="text-[11px] text-emerald-800/80">
                        Converted at 1 USD = {settings?.shurjopayExchangeRate || 120} BDT • Redirects
                        securely to shurjoPay &amp; verifies automatically on return.
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-dark-700 mb-1">
                        Mobile Phone
                      </label>
                      <input
                        type="text"
                        required
                        value={mobileNumber}
                        onChange={(e) => setMobileNumber(e.target.value)}
                        placeholder="017XXXXXXXX"
                        className="w-full px-3 py-2 border border-surface-border rounded-lg text-sm outline-none font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-dark-700 mb-1">
                        City
                      </label>
                      <input
                        type="text"
                        required
                        value={customerCity}
                        onChange={(e) => setCustomerCity(e.target.value)}
                        placeholder="Dhaka"
                        className="w-full px-3 py-2 border border-surface-border rounded-lg text-sm outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-dark-700 mb-1">
                      Billing Address
                    </label>
                    <input
                      type="text"
                      required
                      value={customerAddress}
                      onChange={(e) => setCustomerAddress(e.target.value)}
                      placeholder="House/Road, Area, Dhaka"
                      className="w-full px-3 py-2 border border-surface-border rounded-lg text-sm outline-none"
                    />
                  </div>
                </div>
              ) : paymentMethod === 'wallet' ? (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs space-y-1">
                  <div className="flex justify-between font-bold text-emerald-900">
                    <span>Available Wallet Balance</span>
                    <span className="font-mono">${Number(user?.walletBalance || 0).toFixed(2)}</span>
                  </div>
                  {Number(user?.walletBalance || 0) < realMoneyDue && (
                    <p className="text-rose-700 font-semibold">
                      Insufficient wallet balance for this course ({formatMoney(realMoneyDue)} needed).
                    </p>
                  )}
                </div>
              ) : paymentMethod === 'card' || paymentMethod === 'stripe' ? (
                <div>
                  <label className="block text-xs font-semibold text-dark-700 mb-1">
                    Card Number (Demo Simulation)
                  </label>
                  <input
                    type="text"
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    className="w-full px-3 py-2 border border-surface-border rounded-lg text-sm outline-none font-mono"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-dark-700 mb-1">
                    {paymentMethod.toUpperCase()} Wallet Number
                  </label>
                  <input
                    type="text"
                    value={mobileNumber}
                    onChange={(e) => setMobileNumber(e.target.value)}
                    className="w-full px-3 py-2 border border-surface-border rounded-lg text-sm outline-none font-mono"
                  />
                </div>
              )}
            </>
          )}

          <p className="text-[11px] text-dark-500 leading-relaxed">
            By paying you agree to the{' '}
            <Link to="/terms#payments" target="_blank" rel="noopener" className="text-primary-700 font-semibold underline hover:text-primary-900">Terms of Use</Link> and the{' '}
            <Link to="/refund-policy" target="_blank" rel="noopener" className="text-primary-700 font-semibold underline hover:text-primary-900">Refund &amp; Withdrawal Policy</Link>.
            Approved refunds are credited to your SmartLearn wallet.
          </p>

          <button
            type="submit"
            disabled={
              processingPayment ||
              (realMoneyDue > 0 && settings && !settings.allowPaymentReceive) ||
              (realMoneyDue > 0 &&
                paymentMethod === 'shurjopay' &&
                settings?.shurjopayEnabled === false) ||
              (realMoneyDue > 0 &&
                paymentMethod === 'wallet' &&
                Number(user?.walletBalance || 0) < realMoneyDue)
            }
            className="btn-accent w-full py-3 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {processingPayment
              ? realMoneyDue > 0 && paymentMethod === 'shurjopay'
                ? 'Connecting to shurjoPay Gateway...'
                : 'Processing Transaction...'
              : realMoneyDue === 0 && rewardCreditApplied > 0
              ? `Pay with Reward Dollars (${formatMoney(rewardCreditApplied)}) →`
              : realMoneyDue === 0
              ? 'Complete Free Verified Enrollment →'
              : paymentMethod === 'shurjopay'
              ? `Pay ${rewardCreditApplied > 0 ? 'Balance ' : ''}with shurjoPay (${
                  settings?.shurjopayCurrency === 'USD'
                    ? formatMoney(realMoneyDue)
                    : `৳${Math.max(
                        1,
                        Math.round(
                          realMoneyDue *
                            Number(settings?.shurjopayExchangeRate || 120) *
                            100
                        ) / 100
                      ).toLocaleString()} BDT`
                }) →`
              : settings?.requireAdminPaymentApproval
              ? `Submit Payment (${formatMoney(realMoneyDue)}) →`
              : `Complete Checkout (${formatMoney(realMoneyDue)}) →`}
          </button>
        </form>
      </Modal>
    </div>
  );
};

export default CourseDetail;
