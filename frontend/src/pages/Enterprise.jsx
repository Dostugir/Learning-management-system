/**
 * ============================================================
 * SmartLearn Academy - Enterprise & For Organizations Page
 * ============================================================
 */

import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import API from '../api/axios';
import toast from 'react-hot-toast';
import {
  HiOutlineOfficeBuilding,
  HiOutlineChartBar,
  HiOutlineBadgeCheck,
  HiOutlineShieldCheck,
  HiOutlineSparkles,
  HiOutlineCheckCircle,
} from 'react-icons/hi';

const FOCUS_OPTIONS = [
  'Artificial Intelligence & LLMs',
  'Full-Stack Web Engineering',
  'Data Science & Analytics',
  'Cyber Security & Cloud',
  'Executive Tech Leadership',
];

const Enterprise = () => {
  const [form, setForm] = useState({
    fullName: '',
    workEmail: '',
    organization: '',
    teamSize: '10-50',
    focusAreas: ['Artificial Intelligence & LLMs'],
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const toggleFocus = (area) => {
    setForm((prev) => ({
      ...prev,
      focusAreas: prev.focusAreas.includes(area)
        ? prev.focusAreas.filter((f) => f !== area)
        : [...prev.focusAreas, area],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const { data } = await API.post('/enterprise/inquiries', form);
      toast.success(data.message);
      setSubmitted(true);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit inquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface-canvas pb-16">
      {/* Hero */}
      <section className="bg-primary-900 text-white py-16 px-4 sm:px-6 lg:px-8 border-b border-primary-800">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-white/10 text-gold-300 text-xs font-bold uppercase tracking-wider mb-4">
              <HiOutlineOfficeBuilding className="w-4 h-4" />
              SmartLearn for Organizations
            </span>
            <h1 className="font-display text-4xl sm:text-5xl font-semibold leading-tight mb-4">
              Close Critical Technical &amp; Leadership Skill Gaps Across Your Teams
            </h1>
            <p className="text-slate-300 text-base max-w-2xl leading-relaxed mb-8">
              Equip engineering cohorts, product managers, and university departments with structured certificate tracks, AI-assisted tutoring, and verifiable completion metrics.
            </p>
            <div className="grid grid-cols-3 gap-4 max-w-lg">
              <div className="p-3.5 rounded-xl bg-white/10 border border-white/10">
                <span className="font-mono text-2xl font-bold text-gold-300 block">20+</span>
                <span className="text-[11px] text-slate-300">Skill Modules</span>
              </div>
              <div className="p-3.5 rounded-xl bg-white/10 border border-white/10">
                <span className="font-mono text-2xl font-bold text-gold-300 block">24/7</span>
                <span className="text-[11px] text-slate-300">AI Mentoring</span>
              </div>
              <div className="p-3.5 rounded-xl bg-white/10 border border-white/10">
                <span className="font-mono text-2xl font-bold text-gold-300 block">100%</span>
                <span className="text-[11px] text-slate-300">Verified IDs</span>
              </div>
            </div>
          </div>

          {/* Inquiry Card */}
          <div className="lg:col-span-5 bg-white text-dark-900 rounded-2xl border border-surface-border shadow-modal p-6 sm:p-8">
            {submitted ? (
              <div className="text-center py-8 space-y-3">
                <div className="w-12 h-12 rounded-full bg-secondary-50 text-secondary-600 flex items-center justify-center mx-auto">
                  <HiOutlineCheckCircle className="w-7 h-7" />
                </div>
                <h3 className="font-display text-2xl font-semibold text-dark-900">
                  Request Received
                </h3>
                <p className="text-sm text-dark-600">
                  Our partnerships team will reach out to <strong>{form.workEmail}</strong> with tailored cohort options for <strong>{form.organization}</strong>.
                </p>
                <Link to="/programs" className="btn-primary text-xs inline-flex mt-2">
                  Browse Certificate Programs →
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-dark-900">
                    Request a Team Cohort Plan
                  </h2>
                  <p className="text-xs text-dark-500 mt-0.5">
                    Get custom learning paths and volume pricing for your organization.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-dark-700 mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={form.fullName}
                      onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                      placeholder="Alex Morgan"
                      className="w-full px-3 py-2 border border-surface-border rounded-lg text-sm outline-none focus:border-primary-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-dark-700 mb-1">
                      Work Email
                    </label>
                    <input
                      type="email"
                      required
                      value={form.workEmail}
                      onChange={(e) => setForm({ ...form, workEmail: e.target.value })}
                      placeholder="alex@company.com"
                      className="w-full px-3 py-2 border border-surface-border rounded-lg text-sm outline-none focus:border-primary-600"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-dark-700 mb-1">
                      Organization
                    </label>
                    <input
                      type="text"
                      required
                      value={form.organization}
                      onChange={(e) => setForm({ ...form, organization: e.target.value })}
                      placeholder="Acme Engineering"
                      className="w-full px-3 py-2 border border-surface-border rounded-lg text-sm outline-none focus:border-primary-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-dark-700 mb-1">
                      Team Size
                    </label>
                    <select
                      value={form.teamSize}
                      onChange={(e) => setForm({ ...form, teamSize: e.target.value })}
                      className="w-full px-3 py-2 border border-surface-border rounded-lg text-sm bg-white outline-none"
                    >
                      <option value="10-50">10 – 50 Learners</option>
                      <option value="51-250">51 – 250 Learners</option>
                      <option value="250+">250+ Enterprise</option>
                      <option value="University">University Campus</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-dark-700 mb-1.5">
                    Priority Skill Tracks
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {FOCUS_OPTIONS.map((opt) => {
                      const active = form.focusAreas.includes(opt);
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => toggleFocus(opt)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition ${
                            active
                              ? 'bg-primary-900 text-white border-primary-900'
                              : 'bg-surface-canvas text-dark-700 border-surface-border'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase text-dark-700 mb-1">
                    Goals &amp; Timeline
                  </label>
                  <textarea
                    rows={2}
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    placeholder="Tell us about your team's upskilling objectives..."
                    className="w-full px-3 py-2 border border-surface-border rounded-lg text-sm outline-none focus:border-primary-600"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-accent w-full py-3"
                >
                  {submitting ? 'Submitting Inquiry...' : 'Submit Cohort Request →'}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Enterprise Capabilities */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              icon: HiOutlineBadgeCheck,
              title: 'Curated Role Pathways',
              desc: 'Map employees directly to Professional Certificates in Applied AI, Cloud Security, and Full-Stack Systems.',
            },
            {
              icon: HiOutlineChartBar,
              title: 'Progress & Competency Audits',
              desc: 'Verify mastery through timed quizzes, rubric-graded essays, and cryptographically traceable certificate IDs.',
            },
            {
              icon: HiOutlineSparkles,
              title: 'Always-On AI Academic Support',
              desc: 'Learners receive grounded assistance directly inside lecture modules without blocking senior engineers.',
            },
          ].map((cap) => {
            const Icon = cap.icon;
            return (
              <div key={cap.title} className="bg-white rounded-xl border border-surface-border p-6 shadow-card">
                <div className="w-10 h-10 rounded-lg bg-primary-50 text-primary-600 flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-dark-900 mb-2">{cap.title}</h3>
                <p className="text-sm text-dark-600 leading-relaxed">{cap.desc}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};

export default Enterprise;
