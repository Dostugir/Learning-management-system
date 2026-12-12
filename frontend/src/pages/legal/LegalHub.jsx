/**
 * ============================================================
 * SmartLearn Academy - Legal & Policies Hub (/legal)
 * ============================================================
 *
 * Public index linking learners and instructors to Terms of Use, Privacy Policy,
 * Refund & Withdrawal Policy, Instructor Agreement, and Academic Integrity rules.
 */

import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { HiOutlineArrowRight, HiOutlineScale } from 'react-icons/hi';
import { POLICIES } from '../../content/legal/policies';
import siteInfo from '../../content/legal/siteInfo';

const LegalHub = () => {
  useEffect(() => {
    document.title = `Legal & Policies — ${siteInfo.productName}`;
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="bg-surface-canvas min-h-screen">
      <header className="bg-primary-900 text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-gold-300">
            <HiOutlineScale className="w-4 h-4" /> Legal &amp; Policies
          </span>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold mt-3 tracking-tight">How {siteInfo.productName} works, in writing</h1>
          <p className="mt-3 max-w-2xl text-sm sm:text-base text-white/80">
            The rules for using the platform, how we handle your data and money, and what we expect from learners and
            instructors. Each page starts with a short summary.
          </p>
        </div>
      </header>
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 grid sm:grid-cols-2 gap-4">
        {POLICIES.map((p) => (
          <Link
            key={p.slug}
            to={p.path}
            className="group rounded-2xl border border-surface-border bg-white p-6 hover:border-primary-300 hover:shadow-card transition"
          >
            <span className="text-[11px] font-bold uppercase tracking-wider text-primary-600">{p.audience}</span>
            <span className="mt-1 flex items-center justify-between font-display text-lg font-semibold text-dark-900">
              {p.title}
              <HiOutlineArrowRight className="w-5 h-5 text-dark-400 group-hover:text-primary-600 group-hover:translate-x-0.5 transition" />
            </span>
            <span className="block text-sm text-dark-500 mt-2">{p.summary}</span>
          </Link>
        ))}
      </div>
      <p className="max-w-5xl mx-auto px-4 sm:px-6 pb-12 text-xs text-dark-500">
        Effective {siteInfo.effectiveDate} · Questions:{' '}
        <a href={`mailto:${siteInfo.supportEmail}`} className="font-semibold text-primary-700 hover:underline">
          {siteInfo.supportEmail}
        </a>
      </p>
    </div>
  );
};

export default LegalHub;
