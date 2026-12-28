/**
 * ============================================================
 * SmartLearn LMS - Admin Coupon & Promotional Discount Manager
 * ============================================================
 */

import React, { useState, useEffect, useCallback } from 'react';
import API from '../../api/axios';
import AIWriterButton from '../common/AIWriterButton';
import Modal from '../common/Modal';
import { formatMoney, generateRandomCouponCode } from '../../utils/pricing';
import toast from 'react-hot-toast';
import {
  HiOutlineTag,
  HiOutlinePlus,
  HiOutlineRefresh,
  HiOutlineSearch,
  HiOutlineClipboardCopy,
  HiOutlinePencilAlt,
  HiOutlineTrash,
  HiOutlineSparkles,
  HiOutlineTicket,
  HiOutlineCheckCircle,
  HiOutlineGlobeAlt,
  HiOutlineAcademicCap,
  HiOutlineCurrencyDollar,
  HiOutlineClock,
} from 'react-icons/hi';

const STANDARD_CATEGORIES = [
  'Web Development',
  'Artificial Intelligence',
  'Computer Science',
  'Data Science',
  'Cyber Security',
  'Business & Leadership',
];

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

const buildEmptyForm = () => ({
  code: '',
  title: '',
  description: '',
  scope: 'global',
  courseId: '',
  category: STANDARD_CATEGORIES[0],
  customCategory: '',
  useCustomCategory: false,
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

const AdminCouponManager = ({ courses: propCourses = [] }) => {
  const [courses, setCourses] = useState(propCourses);
  const [summary, setSummary] = useState({
    totalCoupons: 0,
    activeCoupons: 0,
    systemCoupons: 0,
    instructorCoupons: 0,
    totalRedemptions: 0,
    totalDiscountGiven: 0,
  });
  const [coupons, setCoupons] = useState([]);
  const [redemptions, setRedemptions] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [scopeFilter, setScopeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCoupon, setEditingCoupon] = useState(null);
  const [form, setForm] = useState(buildEmptyForm);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    if (Array.isArray(propCourses) && propCourses.length > 0) {
      setCourses(propCourses);
    }
  }, [propCourses]);

  useEffect(() => {
    if (propCourses && propCourses.length > 0) return;
    let active = true;
    API.get('/courses')
      .then(({ data }) => {
        if (active && Array.isArray(data?.courses)) {
          setCourses(data.courses);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [propCourses]);

  const fetchCoupons = useCallback(async () => {
    try {
      setLoading(true);
      const { data } = await API.get('/coupons/admin', {
        params: {
          scope: scopeFilter,
          status: statusFilter,
          search: searchQuery,
        },
      });
      setSummary(
        data.summary || {
          totalCoupons: 0,
          activeCoupons: 0,
          systemCoupons: 0,
          instructorCoupons: 0,
          totalRedemptions: 0,
          totalDiscountGiven: 0,
        }
      );
      setCoupons(data.coupons || []);
      setRedemptions(data.redemptions || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load coupon dashboard.');
    } finally {
      setLoading(false);
    }
  }, [scopeFilter, statusFilter, searchQuery]);

  useEffect(() => {
    fetchCoupons();
  }, [fetchCoupons]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setSearchQuery(searchInput.trim());
  };

  const handleCopyCode = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success(`Copied coupon code "${code}"`);
    } catch {
      toast.error('Clipboard permission denied.');
    }
  };

  const openCreateModal = () => {
    setEditingCoupon(null);
    const next = buildEmptyForm();
    next.code = generateRandomCouponCode('ADMIN');
    if (courses.length > 0) {
      next.courseId = courses[0]._id;
    }
    setForm(next);
    setModalOpen(true);
  };

  const openEditModal = (coupon) => {
    setEditingCoupon(coupon);
    const cat = coupon.category || '';
    const isStandardCat = STANDARD_CATEGORIES.includes(cat);
    const courseIdVal =
      typeof coupon.course === 'object' ? coupon.course?._id || '' : coupon.course || coupon.courseId || '';

    setForm({
      code: coupon.code || '',
      title: coupon.title || '',
      description: coupon.description || '',
      scope: coupon.scope || 'global',
      courseId: courseIdVal || (courses[0]?._id || ''),
      category: isStandardCat ? cat : STANDARD_CATEGORIES[0],
      customCategory: !isStandardCat && cat ? cat : '',
      useCustomCategory: Boolean(cat && !isStandardCat),
      discountType: coupon.discountType || 'percentage',
      discountValue: coupon.discountValue ?? 0,
      maxDiscountAmount: coupon.maxDiscountAmount > 0 ? coupon.maxDiscountAmount : '',
      minOrderAmount: coupon.minOrderAmount > 0 ? coupon.minOrderAmount : '',
      stackableWithSale: Boolean(coupon.stackableWithSale),
      maxUses: coupon.maxUses > 0 ? coupon.maxUses : '',
      maxUsesPerUser: coupon.maxUsesPerUser ?? 1,
      firstTimeBuyersOnly: Boolean(coupon.firstTimeBuyersOnly),
      autoApply: Boolean(coupon.autoApply),
      isPublic: coupon.isPublic !== false,
      isActive: coupon.isActive !== false,
      startsAt: toDateTimeLocalValue(coupon.startsAt),
      expiresAt: toDateTimeLocalValue(coupon.expiresAt),
    });
    setModalOpen(true);
  };

  const handleSaveCoupon = async (e) => {
    e.preventDefault();
    const cleanCode = String(form.code || '').trim().toUpperCase();
    if (!cleanCode) {
      toast.error('Coupon code is required.');
      return;
    }

    const resolvedCategory = form.useCustomCategory
      ? String(form.customCategory || '').trim()
      : form.category;

    if (form.scope === 'category' && !resolvedCategory) {
      toast.error('Please select or enter a category.');
      return;
    }
    if (form.scope === 'course' && !form.courseId) {
      toast.error('Please select a target course.');
      return;
    }

    const payload = {
      code: cleanCode,
      title: String(form.title || '').trim(),
      description: String(form.description || '').trim(),
      scope: form.scope,
      courseId: form.scope === 'course' ? form.courseId : null,
      category: form.scope === 'category' ? resolvedCategory : '',
      discountType: form.discountType,
      discountValue: form.discountType === 'free' ? 100 : Number(form.discountValue || 0),
      maxDiscountAmount:
        form.discountType === 'percentage' && form.maxDiscountAmount !== ''
          ? Number(form.maxDiscountAmount)
          : 0,
      minOrderAmount: form.minOrderAmount !== '' ? Number(form.minOrderAmount) : 0,
      stackableWithSale: Boolean(form.stackableWithSale),
      maxUses: form.maxUses !== '' ? Number(form.maxUses) : 0,
      maxUsesPerUser: form.maxUsesPerUser !== '' ? Number(form.maxUsesPerUser) : 1,
      firstTimeBuyersOnly: Boolean(form.firstTimeBuyersOnly),
      autoApply: Boolean(form.autoApply),
      isPublic: Boolean(form.isPublic),
      isActive: Boolean(form.isActive),
      startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : null,
      expiresAt: form.expiresAt ? new Date(form.expiresAt).toISOString() : null,
    };

    try {
      setSaving(true);
      if (editingCoupon) {
        const { data } = await API.put(`/coupons/${editingCoupon._id}`, payload);
        toast.success(data.message || `Coupon ${cleanCode} updated.`);
      } else {
        const { data } = await API.post('/coupons/admin', payload);
        toast.success(data.message || `System coupon ${cleanCode} created!`);
      }
      setModalOpen(false);
      await fetchCoupons();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save coupon.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (coupon) => {
    try {
      setBusyId(coupon._id);
      const { data } = await API.patch(`/coupons/${coupon._id}/toggle`);
      toast.success(data.message || `Coupon ${coupon.code} ${data.coupon?.isActive ? 'activated' : 'paused'}.`);
      setCoupons((prev) =>
        prev.map((c) => (c._id === coupon._id ? { ...c, isActive: data.coupon?.isActive ?? !c.isActive } : c))
      );
      fetchCoupons();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to toggle coupon status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteCoupon = async (coupon) => {
    if (!window.confirm(`Delete coupon "${coupon.code}"? This cannot be undone.`)) return;
    try {
      setBusyId(coupon._id);
      await API.delete(`/coupons/${coupon._id}`);
      toast.success(`Deleted coupon ${coupon.code}.`);
      await fetchCoupons();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete coupon.');
    } finally {
      setBusyId(null);
    }
  };

  const renderScopeBadge = (c) => {
    if (c.scope === 'global') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-primary-50 text-primary-800 border border-primary-200">
          <HiOutlineGlobeAlt className="w-3.5 h-3.5" />
          Global Site-Wide
        </span>
      );
    }
    if (c.scope === 'category') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-ai-50 text-ai-700 border border-ai-200">
          <HiOutlineTag className="w-3.5 h-3.5" />
          Category: {c.category || 'Unspecified'}
        </span>
      );
    }
    const courseTitle =
      (typeof c.course === 'object' ? c.course?.title : null) ||
      courses.find((crs) => crs._id === (c.course || c.courseId))?.title ||
      'Course';
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-gold-50 text-gold-700 border border-gold-200 max-w-[220px] truncate">
        <HiOutlineAcademicCap className="w-3.5 h-3.5 shrink-0" />
        <span className="truncate">Course: {courseTitle}</span>
      </span>
    );
  };

  const renderCreator = (c) => {
    const isInstructor =
      c.creatorRole === 'instructor' ||
      c.createdByRole === 'instructor' ||
      c.createdBy?.role === 'instructor';
    if (isInstructor) {
      const name =
        [c.createdBy?.firstName, c.createdBy?.lastName].filter(Boolean).join(' ') ||
        c.instructorName ||
        'Instructor';
      return (
        <span className="text-xs font-semibold text-dark-800">
          Instructor: <span className="text-primary-700">{name}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded bg-surface-sand text-dark-800 text-[11px] font-bold">
        Admin
      </span>
    );
  };

  const renderDiscountLabel = (c) => {
    if (c.discountType === 'free') {
      return <span className="font-mono font-bold text-secondary-700">100% Free</span>;
    }
    if (c.discountType === 'percentage') {
      return (
        <div className="font-mono">
          <span className="font-bold text-accent-700">{c.discountValue}% OFF</span>
          {Number(c.maxDiscountAmount) > 0 && (
            <span className="block text-[11px] text-dark-500">
              (cap {formatMoney(c.maxDiscountAmount)})
            </span>
          )}
        </div>
      );
    }
    return <span className="font-mono font-bold text-accent-700">{formatMoney(c.discountValue)} OFF</span>;
  };

  const kpis = [
    {
      label: 'Total Coupons',
      value: summary.totalCoupons ?? 0,
      icon: HiOutlineTicket,
      tone: 'bg-primary-50 text-primary-700 border-primary-200',
    },
    {
      label: 'Active Coupons',
      value: summary.activeCoupons ?? 0,
      icon: HiOutlineCheckCircle,
      tone: 'bg-secondary-50 text-secondary-700 border-secondary-200',
    },
    {
      label: 'System-Wide Promos',
      value: summary.systemCoupons ?? 0,
      icon: HiOutlineGlobeAlt,
      tone: 'bg-ai-50 text-ai-700 border-ai-200',
    },
    {
      label: 'Instructor Course Promos',
      value: summary.instructorCoupons ?? 0,
      icon: HiOutlineAcademicCap,
      tone: 'bg-gold-50 text-gold-700 border-gold-200',
    },
    {
      label: 'Redemptions',
      value: summary.totalRedemptions ?? 0,
      icon: HiOutlineTag,
      tone: 'bg-surface-sand text-dark-800 border-surface-border',
    },
    {
      label: 'Total Savings Given',
      value: formatMoney(summary.totalDiscountGiven ?? 0),
      icon: HiOutlineCurrencyDollar,
      tone: 'bg-accent-50 text-accent-700 border-accent-200',
    },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {kpis.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="bg-white rounded-xl border border-surface-border shadow-card p-4 flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-dark-500">
                  {item.label}
                </span>
                <span className={`p-1.5 rounded-lg border ${item.tone}`}>
                  <Icon className="w-4 h-4" />
                </span>
              </div>
              <p className="mt-2 text-2xl font-mono font-extrabold text-dark-900">{item.value}</p>
            </div>
          );
        })}
      </div>

      {/* Filter & Toolbar Card */}
      <div className="bg-white rounded-2xl border border-surface-border shadow-card p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-dark-900 flex items-center gap-2">
              <HiOutlineTag className="w-5 h-5 text-primary-600" />
              <span>Coupon &amp; Promotional Discount Governance</span>
            </h2>
            <p className="text-xs text-dark-500 mt-0.5">
              Create global, category, or course-level promo codes and oversee all instructor course discounts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={fetchCoupons}
              disabled={loading}
              className="btn-outline text-xs py-2 px-3.5"
            >
              <HiOutlineRefresh className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={openCreateModal}
              className="btn-primary text-xs py-2 px-4"
            >
              <HiOutlinePlus className="w-4 h-4" />
              <span>Create System Coupon</span>
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-3 border-t border-surface-border">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: '', label: 'All Scopes' },
              { id: 'global', label: 'Global' },
              { id: 'category', label: 'Category' },
              { id: 'course', label: 'Course' },
            ].map((pill) => {
              const active = scopeFilter === pill.id;
              return (
                <button
                  key={pill.id || 'all'}
                  type="button"
                  onClick={() => setScopeFilter(pill.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition ${
                    active
                      ? 'bg-primary-900 text-white border-primary-900'
                      : 'bg-surface-canvas text-dark-700 border-surface-border hover:bg-surface-sand'
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 rounded-full border border-surface-border bg-white text-xs font-bold text-dark-700 outline-none"
            >
              <option value="">Status: All</option>
              <option value="active">Status: Active</option>
              <option value="inactive">Status: Inactive</option>
            </select>
          </div>

          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 w-full md:w-auto">
            <div className="relative flex-1 md:w-64">
              <HiOutlineSearch className="w-4 h-4 text-dark-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  if (e.target.value === '') setSearchQuery('');
                }}
                placeholder="Search code or title..."
                className="input-field pl-9 py-1.5 text-xs"
              />
            </div>
            <button type="submit" className="btn-outline text-xs py-1.5 px-3">
              Search
            </button>
          </form>
        </div>

        {/* Coupons Table */}
        <div className="overflow-x-auto border border-surface-border rounded-xl">
          <table className="min-w-full divide-y divide-surface-border text-left text-xs">
            <thead className="bg-surface-canvas text-dark-500 uppercase font-bold">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Title &amp; Description</th>
                <th className="px-4 py-3">Scope</th>
                <th className="px-4 py-3">Creator</th>
                <th className="px-4 py-3">Discount</th>
                <th className="px-4 py-3">Flags</th>
                <th className="px-4 py-3">Usage</th>
                <th className="px-4 py-3">Schedule</th>
                <th className="px-4 py-3">Active</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border bg-white">
              {loading ? (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-dark-500">
                    Loading coupons...
                  </td>
                </tr>
              ) : coupons.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-10 text-center text-dark-500">
                    No coupons match the selected filters.
                  </td>
                </tr>
              ) : (
                coupons.map((c) => {
                  const starts = formatDisplayDate(c.startsAt);
                  const expires = formatDisplayDate(c.expiresAt);
                  const isExpired = c.expiresAt && new Date(c.expiresAt) < new Date();
                  return (
                    <tr key={c._id} className="hover:bg-surface-canvas/60 transition">
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 bg-surface-sand border border-surface-border rounded-lg px-2.5 py-1">
                          <span className="font-mono font-extrabold text-dark-900 tracking-wide">
                            {c.code}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyCode(c.code)}
                            title="Copy code"
                            className="text-dark-500 hover:text-primary-700 transition"
                          >
                            <HiOutlineClipboardCopy className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 max-w-[220px]">
                        <p className="font-bold text-dark-900 truncate">
                          {c.title || 'Untitled Promotion'}
                        </p>
                        {c.description && (
                          <p className="text-[11px] text-dark-500 line-clamp-2 mt-0.5">
                            {c.description}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-3.5">{renderScopeBadge(c)}</td>

                      <td className="px-4 py-3.5 whitespace-nowrap">{renderCreator(c)}</td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {renderDiscountLabel(c)}
                        {Number(c.minOrderAmount) > 0 && (
                          <span className="block text-[10px] text-dark-500 mt-0.5">
                            Min {formatMoney(c.minOrderAmount)}
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-1 max-w-[160px]">
                          {c.isPublic && (
                            <span className="px-1.5 py-0.5 rounded bg-primary-50 text-primary-700 text-[10px] font-bold">
                              Public
                            </span>
                          )}
                          {c.autoApply && (
                            <span className="px-1.5 py-0.5 rounded bg-secondary-50 text-secondary-700 text-[10px] font-bold">
                              Auto-Apply
                            </span>
                          )}
                          {c.stackableWithSale && (
                            <span className="px-1.5 py-0.5 rounded bg-gold-50 text-gold-700 text-[10px] font-bold">
                              Stackable
                            </span>
                          )}
                          {c.firstTimeBuyersOnly && (
                            <span className="px-1.5 py-0.5 rounded bg-ai-50 text-ai-700 text-[10px] font-bold">
                              1st-Time Buyers
                            </span>
                          )}
                          {!c.isPublic &&
                            !c.autoApply &&
                            !c.stackableWithSale &&
                            !c.firstTimeBuyersOnly && (
                              <span className="text-[10px] text-dark-400">Standard</span>
                            )}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap font-mono">
                        <span className="font-bold text-dark-900">
                          {c.usedCount || 0} / {Number(c.maxUses) > 0 ? c.maxUses : '∞'}
                        </span>
                        {Number(c.maxUsesPerUser) > 0 && (
                          <span className="block text-[10px] text-dark-500">
                            {c.maxUsesPerUser}/user
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-[11px] text-dark-600 min-w-[155px]">
                        <div className="flex items-start gap-1">
                          <HiOutlineClock className="w-3.5 h-3.5 text-dark-400 shrink-0 mt-0.5" />
                          <div>
                            <div>{starts || 'Immediate'}</div>
                            <div className={isExpired ? 'text-rose-600 font-semibold' : ''}>
                              → {expires || 'No expiry'}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <button
                          type="button"
                          disabled={busyId === c._id}
                          onClick={() => handleToggleActive(c)}
                          aria-pressed={Boolean(c.isActive)}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none disabled:opacity-50 ${
                            c.isActive ? 'bg-secondary-600' : 'bg-dark-300'
                          }`}
                          title={c.isActive ? 'Turn OFF coupon' : 'Turn ON coupon'}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                              c.isActive ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </td>

                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(c)}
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
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Recent Redemptions Table */}
      <div className="bg-white rounded-2xl border border-surface-border shadow-card overflow-hidden">
        <div className="px-6 py-4 border-b border-surface-border flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-dark-900">Recent Coupon Redemptions</h3>
            <p className="text-xs text-dark-500">
              Latest discounted checkouts and savings applied across courses.
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-dark-500">
            {redemptions.length} shown
          </span>
        </div>

        {redemptions.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-surface-border text-left text-xs">
              <thead className="bg-surface-canvas text-dark-500 uppercase font-bold">
                <tr>
                  <th className="px-5 py-3">Student</th>
                  <th className="px-5 py-3">Course</th>
                  <th className="px-5 py-3">Coupon Code</th>
                  <th className="px-5 py-3">Original Price</th>
                  <th className="px-5 py-3">Discount</th>
                  <th className="px-5 py-3">Final Paid</th>
                  <th className="px-5 py-3">Redeemed At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {redemptions.map((r, idx) => {
                  const student = r.user || r.student;
                  const studentName =
                    [student?.firstName, student?.lastName].filter(Boolean).join(' ') ||
                    r.studentName ||
                    student?.email ||
                    'Student';
                  const courseTitle = r.course?.title || r.courseTitle || 'Course';
                  const code = r.couponCode || r.coupon?.code || '—';
                  const original = r.originalAmount ?? r.originalPrice ?? 0;
                  const discount = r.discountAmount ?? r.discount ?? 0;
                  const finalPaid = r.finalAmount ?? r.finalPaid ?? Math.max(0, original - discount);
                  const redeemedAt = formatDisplayDate(r.redeemedAt || r.createdAt) || '—';

                  return (
                    <tr key={r._id || `${code}-${idx}`} className="hover:bg-surface-canvas/60">
                      <td className="px-5 py-3 font-semibold text-dark-900">{studentName}</td>
                      <td className="px-5 py-3 text-dark-700">{courseTitle}</td>
                      <td className="px-5 py-3">
                        <span className="font-mono font-bold px-2 py-0.5 rounded bg-surface-sand text-dark-900">
                          {code}
                        </span>
                      </td>
                      <td className="px-5 py-3 font-mono text-dark-600">{formatMoney(original)}</td>
                      <td className="px-5 py-3 font-mono font-bold text-secondary-700">
                        -{formatMoney(discount)}
                      </td>
                      <td className="px-5 py-3 font-mono font-bold text-dark-900">
                        {formatMoney(finalPaid)}
                      </td>
                      <td className="px-5 py-3 text-dark-500">{redeemedAt}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-8 text-center text-xs text-dark-500">
            No coupon redemptions recorded yet.
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingCoupon ? `Edit Coupon: ${editingCoupon.code}` : 'Create System Coupon'}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSaveCoupon} className="space-y-4 text-xs">
          {/* Code + Generate */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div className="sm:col-span-2">
              <label className="block font-bold text-dark-700 uppercase mb-1">
                Coupon Code *
              </label>
              <input
                type="text"
                required
                value={form.code}
                onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                placeholder="ADMIN-SUMMER25"
                className="input-field font-mono font-bold uppercase tracking-wider"
              />
            </div>
            <button
              type="button"
              onClick={() =>
                setForm((p) => ({ ...p, code: generateRandomCouponCode('ADMIN') }))
              }
              className="btn-outline py-2 text-xs"
            >
              <HiOutlineSparkles className="w-4 h-4 text-primary-600" />
              <span>Generate Random</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-dark-700 uppercase mb-1">Promo Title</label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. Back to Campus Site-Wide Sale"
                className="input-field"
              />
            </div>
            <div>
              <label className="block font-bold text-dark-700 uppercase mb-1">Scope</label>
              <select
                value={form.scope}
                onChange={(e) => setForm((p) => ({ ...p, scope: e.target.value }))}
                className="input-field"
              >
                <option value="global">Global (All Courses)</option>
                <option value="category">Category Specific</option>
                <option value="course">Single Course Specific</option>
              </select>
            </div>
          </div>

          {/* Scope-conditional selector */}
          {form.scope === 'category' && (
            <div className="p-3.5 rounded-xl bg-surface-canvas border border-surface-border space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="font-bold text-dark-700 uppercase">Target Category</label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-dark-600 font-semibold">
                  <input
                    type="checkbox"
                    checked={form.useCustomCategory}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, useCustomCategory: e.target.checked }))
                    }
                    className="rounded border-surface-border text-primary-600"
                  />
                  <span>Use custom category name</span>
                </label>
              </div>
              {form.useCustomCategory ? (
                <input
                  type="text"
                  value={form.customCategory}
                  onChange={(e) => setForm((p) => ({ ...p, customCategory: e.target.value }))}
                  placeholder="Enter exact category name..."
                  className="input-field"
                />
              ) : (
                <select
                  value={form.category}
                  onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                  className="input-field"
                >
                  {STANDARD_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {form.scope === 'course' && (
            <div className="p-3.5 rounded-xl bg-surface-canvas border border-surface-border">
              <label className="block font-bold text-dark-700 uppercase mb-1">Target Course</label>
              <select
                value={form.courseId}
                onChange={(e) => setForm((p) => ({ ...p, courseId: e.target.value }))}
                className="input-field"
              >
                <option value="">-- Select Course --</option>
                {courses.map((crs) => (
                  <option key={crs._id} value={crs._id}>
                    {crs.title} ({formatMoney(crs.price || 0)})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="block font-bold text-dark-700 uppercase">Description</label>
              <AIWriterButton
                size="xs"
                value={form.description}
                onChange={(text) => setForm((p) => ({ ...p, description: text }))}
                fieldType="coupon_description"
                fieldLabel="Coupon Description"
                context={{
                  code: form.code,
                  title: form.title,
                  discountType: form.discountType,
                  discountValue: form.discountValue,
                }}
              />
            </div>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Optional promotional note shown to students..."
              className="input-field"
            />
          </div>

          {/* Discount Configuration */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block font-bold text-dark-700 uppercase mb-1">Discount Type</label>
              <select
                value={form.discountType}
                onChange={(e) => setForm((p) => ({ ...p, discountType: e.target.value }))}
                className="input-field"
              >
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed Amount ($)</option>
                <option value="free">100% Free</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-dark-700 uppercase mb-1">
                {form.discountType === 'percentage'
                  ? 'Percent (%)'
                  : form.discountType === 'fixed'
                  ? 'Amount (USD)'
                  : 'Value'}
              </label>
              <input
                type="number"
                min={0}
                max={form.discountType === 'percentage' ? 100 : undefined}
                step="0.01"
                disabled={form.discountType === 'free'}
                value={form.discountType === 'free' ? 100 : form.discountValue}
                onChange={(e) => setForm((p) => ({ ...p, discountValue: e.target.value }))}
                className="input-field font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-dark-700 uppercase mb-1">
                Max Cap ($)
              </label>
              <input
                type="number"
                min={0}
                step="0.01"
                disabled={form.discountType !== 'percentage'}
                value={form.maxDiscountAmount}
                onChange={(e) => setForm((p) => ({ ...p, maxDiscountAmount: e.target.value }))}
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
                value={form.minOrderAmount}
                onChange={(e) => setForm((p) => ({ ...p, minOrderAmount: e.target.value }))}
                placeholder="0"
                className="input-field font-mono"
              />
            </div>
          </div>

          {/* Usage & Schedule */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block font-bold text-dark-700 uppercase mb-1">
                Max Total Uses
              </label>
              <input
                type="number"
                min={0}
                value={form.maxUses}
                onChange={(e) => setForm((p) => ({ ...p, maxUses: e.target.value }))}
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
                value={form.maxUsesPerUser}
                onChange={(e) => setForm((p) => ({ ...p, maxUsesPerUser: e.target.value }))}
                className="input-field font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-dark-700 uppercase mb-1">Starts At</label>
              <input
                type="datetime-local"
                value={form.startsAt}
                onChange={(e) => setForm((p) => ({ ...p, startsAt: e.target.value }))}
                className="input-field"
              />
            </div>
            <div>
              <label className="block font-bold text-dark-700 uppercase mb-1">Expires At</label>
              <input
                type="datetime-local"
                value={form.expiresAt}
                onChange={(e) => setForm((p) => ({ ...p, expiresAt: e.target.value }))}
                className="input-field"
              />
            </div>
          </div>

          {/* Behavioral Flags */}
          <div className="p-3.5 rounded-xl bg-surface-canvas border border-surface-border grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="flex items-center gap-2 font-semibold text-dark-800 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                className="rounded border-surface-border text-primary-600"
              />
              <span>Active immediately</span>
            </label>
            <label className="flex items-center gap-2 font-semibold text-dark-800 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isPublic}
                onChange={(e) => setForm((p) => ({ ...p, isPublic: e.target.checked }))}
                className="rounded border-surface-border text-primary-600"
              />
              <span>Public (show on course/checkout)</span>
            </label>
            <label className="flex items-center gap-2 font-semibold text-dark-800 cursor-pointer">
              <input
                type="checkbox"
                checked={form.autoApply}
                onChange={(e) => setForm((p) => ({ ...p, autoApply: e.target.checked }))}
                className="rounded border-surface-border text-primary-600"
              />
              <span>Auto-apply at checkout</span>
            </label>
            <label className="flex items-center gap-2 font-semibold text-dark-800 cursor-pointer">
              <input
                type="checkbox"
                checked={form.stackableWithSale}
                onChange={(e) => setForm((p) => ({ ...p, stackableWithSale: e.target.checked }))}
                className="rounded border-surface-border text-primary-600"
              />
              <span>Stackable with course flash sale</span>
            </label>
            <label className="flex items-center gap-2 font-semibold text-dark-800 cursor-pointer sm:col-span-2">
              <input
                type="checkbox"
                checked={form.firstTimeBuyersOnly}
                onChange={(e) =>
                  setForm((p) => ({ ...p, firstTimeBuyersOnly: e.target.checked }))
                }
                className="rounded border-surface-border text-primary-600"
              />
              <span>First-time buyers only (no prior paid orders)</span>
            </label>
          </div>

          <div className="pt-3 border-t border-surface-border flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="btn-outline text-xs py-2"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-primary text-xs py-2"
            >
              {saving ? 'Saving...' : editingCoupon ? 'Save Changes' : 'Create System Coupon'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default AdminCouponManager;
