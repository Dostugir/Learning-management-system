/**
 * ============================================================
 * SmartLearn Academy - Enhanced Course Authoring Form
 * ============================================================
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import API from '../../api/axios';
import AIWriterButton from '../../components/common/AIWriterButton';
import { useAuth } from '../../context/AuthContext';
import { computeCoursePricing, formatMoney } from '../../utils/pricing';
import toast from 'react-hot-toast';
import { HiOutlineTag, HiOutlineChevronDown, HiOutlineChevronUp } from 'react-icons/hi';

const categories = [
  'Web Development',
  'Artificial Intelligence',
  'Computer Science',
  'Data Science',
  'Cyber Security',
  'Business & Leadership',
];

const CreateCourse = () => {
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();
  const [settings, setSettings] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: 'Web Development',
    price: 0,
    thumbnail: '',
    status: 'draft',
    level: 'Introductory',
    durationWeeks: 6,
    effortHours: 5,
    language: 'English',
    institutionName: 'SmartLearn Faculty',
    credentialType: 'Course',
    learningOutcomes: '',
    skills: '',
    auditAvailable: true,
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
  const [showPromoSettings, setShowPromoSettings] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const { data } = await API.get('/settings');
        setSettings(data.settings);
      } catch {}
    };
    loadSettings();
  }, []);

  const courseCreationBlocked =
    !isAdmin &&
    ((settings && !settings.allowCourseCreation) || user?.canCreateCourse === false);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData({ ...formData, [name]: type === 'checkbox' ? checked : value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (courseCreationBlocked) {
      toast.error('Course creation permission is currently turned OFF by Admin.');
      return;
    }
    if (!formData.title || !formData.description) {
      toast.error('Title and description are required.');
      return;
    }

    try {
      setLoading(true);
      const payload = {
        ...formData,
        price: Math.max(0, Number(formData.price || 0)),
        discountValue:
          formData.discountType === 'none'
            ? 0
            : Math.max(0, Number(formData.discountValue || 0)),
        discountLabel: String(formData.discountLabel || '').trim(),
        discountStartsAt: formData.discountStartsAt
          ? new Date(formData.discountStartsAt).toISOString()
          : null,
        discountEndsAt: formData.discountEndsAt
          ? new Date(formData.discountEndsAt).toISOString()
          : null,
        earlyBirdLimit: Math.max(0, Math.round(Number(formData.earlyBirdLimit || 0))),
        minPriceFloor: Math.max(0, Number(formData.minPriceFloor || 0)),
        allowCoupons: Boolean(formData.allowCoupons),
        allowPlatformCoupons: Boolean(formData.allowPlatformCoupons),
      };
      const { data } = await API.post('/courses', payload);
      toast.success(data.message || 'Course created! Now add modules, lessons, and AI quizzes.');
      navigate(`/edit-course/${data.course._id}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create course.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-10">
      <div className="bg-white rounded-2xl p-8 border border-surface-border shadow-card">
        <span className="text-xs font-bold uppercase tracking-wider text-primary-600">
          Faculty Course Studio
        </span>
        <h1 className="font-display text-3xl font-semibold text-dark-900 mt-1 mb-2">
          Create Institutional Course
        </h1>
        <p className="text-dark-500 text-sm mb-6">
          Configure syllabus metadata, credential format, and learning outcomes before adding modules and AI assessments.
        </p>

        {courseCreationBlocked ? (
          <div className="mb-6 p-4 rounded-xl border border-rose-200 bg-rose-50 text-rose-800 text-xs font-semibold">
            {settings && !settings.allowCourseCreation
              ? 'Global Course Creation is currently turned OFF by the Admin.'
              : 'Your instructor account does not currently have Admin permission to create courses.'}
          </div>
        ) : !isAdmin && settings?.requireAdminCourseApproval ? (
          <div className="mb-6 p-4 rounded-xl border border-amber-200 bg-amber-50 text-amber-800 text-xs font-medium">
            <strong>Admin Acceptance Required:</strong> New courses start as Pending Drafts. Once the Admin accepts your course creation request, module and lesson uploads will unlock.
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-xs font-bold text-dark-700 uppercase mb-1.5">
              Course Title
            </label>
            <input
              type="text"
              name="title"
              required
              value={formData.title}
              onChange={handleChange}
              placeholder="e.g. Distributed Cloud Architecture and Microservices"
              className="w-full px-4 py-2.5 border border-surface-border rounded-lg text-sm focus:border-primary-600 outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-dark-700 uppercase mb-1.5">
                Subject Category
              </label>
              <select
                name="category"
                value={formData.category}
                onChange={handleChange}
                className="w-full px-3 py-2.5 border border-surface-border rounded-lg text-sm bg-white outline-none"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-dark-700 uppercase mb-1.5">
                Difficulty Level
              </label>
              <select
                name="level"
                value={formData.level}
                onChange={handleChange}
                className="w-full px-3 py-2.5 border border-surface-border rounded-lg text-sm bg-white outline-none"
              >
                <option value="Introductory">Introductory</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-dark-700 uppercase mb-1.5">
                Credential Format
              </label>
              <select
                name="credentialType"
                value={formData.credentialType}
                onChange={handleChange}
                className="w-full px-3 py-2.5 border border-surface-border rounded-lg text-sm bg-white outline-none"
              >
                <option value="Course">Course</option>
                <option value="Certificate">Certificate</option>
                <option value="Micro-Program">Micro-Program</option>
                <option value="Executive">Executive</option>
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="block text-xs font-bold text-dark-700 uppercase">
                Description
              </label>
              <AIWriterButton
                size="xs"
                value={formData.description}
                onChange={(text) => setFormData({ ...formData, description: text })}
                fieldType="course_description"
                fieldLabel="Course Description"
                context={{
                  title: formData.title,
                  category: formData.category,
                  level: formData.level,
                }}
              />
            </div>
            <textarea
              rows={4}
              name="description"
              required
              value={formData.description}
              onChange={handleChange}
              placeholder="Summarize the scope, hands-on projects, and academic rigor..."
              className="w-full px-4 py-2.5 border border-surface-border rounded-lg text-sm focus:border-primary-600 outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-dark-700 uppercase mb-1.5">
                Faculty / Partner Institute
              </label>
              <input
                type="text"
                name="institutionName"
                value={formData.institutionName}
                onChange={handleChange}
                className="w-full px-4 py-2.5 border border-surface-border rounded-lg text-sm outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-dark-700 uppercase mb-1.5">
                Skills (Comma-separated)
              </label>
              <input
                type="text"
                name="skills"
                value={formData.skills}
                onChange={handleChange}
                placeholder="React 18, Node.js, REST APIs"
                className="w-full px-4 py-2.5 border border-surface-border rounded-lg text-sm outline-none"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="block text-xs font-bold text-dark-700 uppercase">
                What Learners Will Gain (One outcome per line)
              </label>
              <AIWriterButton
                size="xs"
                value={formData.learningOutcomes}
                onChange={(text) => setFormData({ ...formData, learningOutcomes: text })}
                fieldType="learning_outcomes"
                fieldLabel="Learning Outcomes"
                context={{
                  title: formData.title,
                  category: formData.category,
                  level: formData.level,
                }}
              />
            </div>
            <textarea
              rows={3}
              name="learningOutcomes"
              value={formData.learningOutcomes}
              onChange={handleChange}
              placeholder="Design normalized SQL schemas&#10;Build REST endpoints with RBAC"
              className="w-full px-4 py-2.5 border border-surface-border rounded-lg text-sm outline-none"
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold text-dark-700 uppercase mb-1.5">
                Weeks
              </label>
              <input
                type="number"
                name="durationWeeks"
                min={1}
                value={formData.durationWeeks}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-surface-border rounded-lg text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-dark-700 uppercase mb-1.5">
                Hours / Wk
              </label>
              <input
                type="number"
                name="effortHours"
                min={1}
                value={formData.effortHours}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-surface-border rounded-lg text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-dark-700 uppercase mb-1.5">
                Price (USD)
              </label>
              <input
                type="number"
                name="price"
                min={0}
                value={formData.price}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-surface-border rounded-lg text-sm outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-dark-700 uppercase mb-1.5">
                Status
              </label>
              <select
                name="status"
                value={formData.status}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-surface-border rounded-lg text-sm bg-white outline-none"
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div>
              <label className="block text-xs font-bold text-dark-700 uppercase mb-1.5">
                Thumbnail Image URL
              </label>
              <input
                type="text"
                name="thumbnail"
                value={formData.thumbnail}
                onChange={handleChange}
                placeholder="https://images.unsplash.com/..."
                className="w-full px-4 py-2 border border-surface-border rounded-lg text-sm outline-none"
              />
            </div>

            <label className="flex items-center gap-2.5 text-sm font-medium text-dark-800 pt-5 cursor-pointer">
              <input
                type="checkbox"
                name="auditAvailable"
                checked={formData.auditAvailable}
                onChange={handleChange}
                className="rounded border-surface-border text-primary-600"
              />
              <span>Allow Free Audit Track on Paid Course</span>
            </label>
          </div>

          {/* Collapsible Promotional Discount & Coupon Settings */}
          {(() => {
            const livePricing = computeCoursePricing({
              price: Number(formData.price || 0),
              discountType: formData.discountType,
              discountValue: Number(formData.discountValue || 0),
              discountLabel: formData.discountLabel,
              discountStartsAt: formData.discountStartsAt
                ? new Date(formData.discountStartsAt).toISOString()
                : null,
              discountEndsAt: formData.discountEndsAt
                ? new Date(formData.discountEndsAt).toISOString()
                : null,
              earlyBirdLimit: Number(formData.earlyBirdLimit || 0),
              minPriceFloor: Number(formData.minPriceFloor || 0),
              allowCoupons: formData.allowCoupons,
              allowPlatformCoupons: formData.allowPlatformCoupons,
              enrollmentCount: 0,
            });
            return (
              <div className="rounded-xl border border-surface-border bg-surface-canvas/60 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowPromoSettings((prev) => !prev)}
                  className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-surface-sand/60 transition"
                >
                  <div className="flex items-center gap-2">
                    <HiOutlineTag className="w-4 h-4 text-primary-600" />
                    <span className="text-xs font-bold uppercase tracking-wider text-dark-800">
                      Promotional Discount &amp; Coupon Settings (Optional)
                    </span>
                    {livePricing.hasActiveSale && (
                      <span className="px-2 py-0.5 rounded-full bg-secondary-100 text-secondary-800 text-[10px] font-bold">
                        Sale: {formatMoney(livePricing.effectivePrice)} ({livePricing.savingsPercent}% OFF)
                      </span>
                    )}
                  </div>
                  {showPromoSettings ? (
                    <HiOutlineChevronUp className="w-4 h-4 text-dark-500" />
                  ) : (
                    <HiOutlineChevronDown className="w-4 h-4 text-dark-500" />
                  )}
                </button>

                {showPromoSettings && (
                  <div className="p-4 border-t border-surface-border bg-white space-y-4 text-xs">
                    {/* Live Preview Banner */}
                    <div className="p-3 rounded-lg bg-surface-canvas border border-surface-border flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-4">
                        <div>
                          <span className="text-[10px] font-bold uppercase text-dark-500 block">
                            List Price
                          </span>
                          <span className="font-mono font-bold text-sm text-dark-900">
                            {formatMoney(livePricing.basePrice)}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] font-bold uppercase text-dark-500 block">
                            Preview Sale Price
                          </span>
                          <span className="font-mono font-extrabold text-sm text-secondary-700">
                            {formatMoney(livePricing.effectivePrice)}
                          </span>
                        </div>
                        {livePricing.hasActiveSale && (
                          <span className="px-2 py-0.5 rounded-full bg-accent-50 text-accent-700 border border-accent-200 font-bold">
                            {livePricing.saleLabel || `${livePricing.savingsPercent}% OFF`}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-mono text-dark-500">
                        Est. 90% Net: {formatMoney(livePricing.effectivePrice * 0.9)}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block font-bold text-dark-700 uppercase mb-1">
                          Discount Type
                        </label>
                        <select
                          name="discountType"
                          value={formData.discountType}
                          onChange={handleChange}
                          className="input-field text-xs"
                        >
                          <option value="none">None</option>
                          <option value="percentage">Percentage (%)</option>
                          <option value="fixed">Fixed Amount ($)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-bold text-dark-700 uppercase mb-1">
                          {formData.discountType === 'percentage'
                            ? 'Discount (%)'
                            : 'Discount ($)'}
                        </label>
                        <input
                          type="number"
                          name="discountValue"
                          min={0}
                          max={formData.discountType === 'percentage' ? 100 : undefined}
                          step="0.01"
                          disabled={formData.discountType === 'none'}
                          value={formData.discountValue}
                          onChange={handleChange}
                          className="input-field font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-dark-700 uppercase mb-1">
                          Promo Label
                        </label>
                        <input
                          type="text"
                          name="discountLabel"
                          disabled={formData.discountType === 'none'}
                          value={formData.discountLabel}
                          onChange={handleChange}
                          placeholder="e.g. Launch Offer"
                          className="input-field text-xs"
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
                          name="discountStartsAt"
                          value={formData.discountStartsAt}
                          onChange={handleChange}
                          className="input-field text-xs"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-dark-700 uppercase mb-1">
                          Sale Ends At
                        </label>
                        <input
                          type="datetime-local"
                          name="discountEndsAt"
                          value={formData.discountEndsAt}
                          onChange={handleChange}
                          className="input-field text-xs"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-dark-700 uppercase mb-1">
                          Early-Bird Limit (0 = ∞)
                        </label>
                        <input
                          type="number"
                          name="earlyBirdLimit"
                          min={0}
                          value={formData.earlyBirdLimit}
                          onChange={handleChange}
                          className="input-field font-mono text-xs"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-dark-700 uppercase mb-1">
                          Min Price Floor ($)
                        </label>
                        <input
                          type="number"
                          name="minPriceFloor"
                          min={0}
                          step="0.01"
                          value={formData.minPriceFloor}
                          onChange={handleChange}
                          className="input-field font-mono text-xs"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-6 pt-1">
                      <label className="flex items-center gap-2 font-semibold text-dark-800 cursor-pointer">
                        <input
                          type="checkbox"
                          name="allowCoupons"
                          checked={formData.allowCoupons}
                          onChange={handleChange}
                          className="rounded border-surface-border text-primary-600"
                        />
                        <span>Allow Course Coupons</span>
                      </label>
                      <label className="flex items-center gap-2 font-semibold text-dark-800 cursor-pointer">
                        <input
                          type="checkbox"
                          name="allowPlatformCoupons"
                          checked={formData.allowPlatformCoupons}
                          onChange={handleChange}
                          className="rounded border-surface-border text-primary-600"
                        />
                        <span>Allow Platform / Category Coupons</span>
                      </label>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          <div className="pt-4 flex justify-end gap-3 border-t border-surface-border">
            <button
              type="button"
              onClick={() => navigate('/manage-courses')}
              className="btn-outline text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || courseCreationBlocked}
              className="btn-accent text-xs disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Creating...' : 'Save & Build Syllabus →'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateCourse;
