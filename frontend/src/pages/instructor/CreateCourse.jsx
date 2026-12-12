/**
 * ============================================================
 * SmartLearn Academy - Enhanced Course Authoring Form
 * ============================================================
 */

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import API from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';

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
  });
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
      const { data } = await API.post('/courses', formData);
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
            <label className="block text-xs font-bold text-dark-700 uppercase mb-1.5">
              Description
            </label>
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
            <label className="block text-xs font-bold text-dark-700 uppercase mb-1.5">
              What Learners Will Gain (One outcome per line)
            </label>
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
