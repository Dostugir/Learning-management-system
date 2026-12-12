/**
 * SmartLearn LMS - Legal policy page (Terms, Privacy, Refunds, Instructor
 * Agreement, Academic Integrity). Content lives in content/legal/policies.js.
 */
import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { HiOutlinePrinter, HiOutlineArrowRight, HiOutlineScale } from 'react-icons/hi';
import { POLICIES, getPolicy } from '../../content/legal/policies';
import siteInfo from '../../content/legal/siteInfo';
import NotFoundFallback from './LegalHub';

/** Inline formatting: **bold** and [label](/path or mailto:) links */
export const renderInline = (text) => {
  const parts = [];
  const re = /\*\*(.+?)\*\*|\[([^\]]+)\]\(([^)]+)\)/g;
  let last = 0;
  let m;
  let key = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    if (m[1]) parts.push(<strong key={key++} className="font-semibold text-dark-900">{m[1]}</strong>);
    else {
      const href = m[3];
      parts.push(
        href.startsWith('/') ? (
          <Link key={key++} to={href} className="text-primary-700 font-semibold hover:underline">{m[2]}</Link>
        ) : (
          <a key={key++} href={href} className="text-primary-700 font-semibold hover:underline">{m[2]}</a>
        )
      );
    }
    last = re.lastIndex;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
};

const Block = ({ block }) => {
  if (typeof block === 'string') return <p className="mb-3 leading-relaxed">{renderInline(block)}</p>;
  if (block.list) {
    return (
      <ul className="list-disc pl-5 mb-3 space-y-1.5 leading-relaxed marker:text-primary-400">
        {block.list.map((item, i) => <li key={i}>{renderInline(item)}</li>)}
      </ul>
    );
  }
  if (block.note) {
    return (
      <p className="mb-3 text-[13px] leading-relaxed rounded-lg border border-amber-200 bg-amber-50 text-amber-900 px-3 py-2.5">
        {renderInline(block.note)}
      </p>
    );
  }
  return null;
};

const LegalPage = ({ slug }) => {
  const policy = getPolicy(slug);
  const { hash } = useLocation();
  const [activeId, setActiveId] = useState('');

  useEffect(() => {
    if (!policy) return;
    document.title = `${policy.title} — ${siteInfo.productName}`;
    if (!hash) {
      window.scrollTo(0, 0);
      return undefined;
    }
    // The app's scroll restoration can run after this page mounts and pull
    // the window back to the top, so re-apply the jump a few times.
    const timers = [60, 300, 700].map((ms) =>
      setTimeout(() => {
        const el = document.getElementById(hash.slice(1));
        if (el && Math.abs(el.getBoundingClientRect().top - 96) > 40) {
          // 'instant' overrides the site-wide smooth scrolling so the jump always lands
          window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 96, behavior: 'instant' });
        }
      }, ms)
    );
    return () => timers.forEach(clearTimeout);
  }, [policy, hash]);

  // Highlight the section being read in the contents list
  useEffect(() => {
    if (!policy) return undefined;
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveId(visible[0].target.id);
      },
      { rootMargin: '-90px 0px -65% 0px' }
    );
    policy.sections.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) obs.observe(el);
    });
    return () => obs.disconnect();
  }, [policy]);

  if (!policy) return <NotFoundFallback />;

  const related = POLICIES.filter((p) => p.slug !== policy.slug);

  return (
    <div className="bg-surface-canvas min-h-screen">
      <header className="bg-primary-900 text-white print:bg-white print:text-black">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
          <Link to="/legal" className="inline-flex items-center gap-1.5 text-xs font-semibold text-gold-300 hover:underline print:hidden">
            <HiOutlineScale className="w-4 h-4" /> Legal &amp; Policies
          </Link>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold mt-3 tracking-tight">{policy.title}</h1>
          <p className="mt-3 max-w-3xl text-sm sm:text-base text-white/80 print:text-black">{policy.summary}</p>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-white/70 print:text-black">
            <span>Effective: <b className="text-white print:text-black">{siteInfo.effectiveDate}</b></span>
            <span>Version {siteInfo.version}</span>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 font-semibold text-white hover:underline print:hidden"
            >
              <HiOutlinePrinter className="w-4 h-4" /> Print / save as PDF
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 lg:py-12 grid lg:grid-cols-[230px_1fr] gap-8">
        <nav aria-label="On this page" className="hidden lg:block print:hidden">
          <div className="sticky top-24">
            <p className="text-[11px] font-bold uppercase tracking-wider text-dark-400 mb-2">On this page</p>
            <ol className="space-y-0.5 text-[13px] border-l border-surface-border">
              {policy.sections.map((s, i) => (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      document.getElementById(s.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      window.history.replaceState(null, '', `#${s.id}`);
                    }}
                    className={`block -ml-px pl-3 py-1 border-l-2 transition ${
                      activeId === s.id
                        ? 'border-primary-600 text-primary-800 font-semibold'
                        : 'border-transparent text-dark-500 hover:text-dark-800'
                    }`}
                  >
                    {i + 1}. {s.title}
                  </a>
                </li>
              ))}
            </ol>
          </div>
        </nav>

        <main className="min-w-0">
          {policy.keyPoints?.length > 0 && (
            <section className="mb-8 rounded-2xl border border-primary-100 bg-primary-50/60 p-5 sm:p-6">
              <h2 className="text-sm font-bold text-primary-900 mb-2">The short version</h2>
              <ul className="space-y-1.5 text-sm text-dark-700">
                {policy.keyPoints.map((k, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="text-primary-600 mt-0.5">✓</span>
                    <span>{renderInline(k)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[11px] text-dark-500">This summary helps you read the policy; the full text below is what applies.</p>
            </section>
          )}

          <article className="bg-white rounded-2xl border border-surface-border shadow-card p-5 sm:p-8 text-[15px] text-dark-700">
            {policy.sections.map((s, i) => (
              <section key={s.id} id={s.id} className="scroll-mt-24 mb-8 last:mb-0">
                <h2 className="font-display text-xl font-semibold text-dark-900 mb-3">
                  {i + 1}. {s.title}
                </h2>
                {s.blocks.map((b, j) => <Block key={j} block={b} />)}
              </section>
            ))}
          </article>

          <section className="mt-8 print:hidden">
            <h2 className="text-sm font-bold text-dark-800 mb-3">Related policies</h2>
            <div className="grid sm:grid-cols-2 gap-3">
              {related.map((p) => (
                <Link
                  key={p.slug}
                  to={p.path}
                  className="group rounded-xl border border-surface-border bg-white p-4 hover:border-primary-300 hover:shadow-card transition"
                >
                  <span className="flex items-center justify-between text-sm font-semibold text-dark-900">
                    {p.title}
                    <HiOutlineArrowRight className="w-4 h-4 text-dark-400 group-hover:text-primary-600 transition" />
                  </span>
                  <span className="block text-xs text-dark-500 mt-1 line-clamp-2">{p.summary}</span>
                </Link>
              ))}
            </div>
            <p className="mt-6 text-xs text-dark-500">
              Questions about this policy? Email{' '}
              <a href={`mailto:${siteInfo.supportEmail}`} className="font-semibold text-primary-700 hover:underline">
                {siteInfo.supportEmail}
              </a>
              .
            </p>
          </section>
        </main>
      </div>
    </div>
  );
};

export default LegalPage;
