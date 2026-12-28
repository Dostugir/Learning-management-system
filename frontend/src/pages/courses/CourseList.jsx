/**
 * ============================================================
 * SmartLearn Academy - Faceted Course Catalog
 * ============================================================
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import API from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { useNavigation } from '../../context/NavigationContext';
import CourseCard from '../../components/course/CourseCard';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import EmptyState from '../../components/common/EmptyState';
import {
  HiOutlineSearch,
  HiOutlineAdjustments,
  HiOutlineX,
  HiOutlineBadgeCheck,
} from 'react-icons/hi';

const CATEGORIES = [
  'Artificial Intelligence',
  'Web Development',
  'Data Science',
  'Computer Science',
  'Cyber Security',
  'Business & Leadership',
];

const LEVELS = ['Introductory', 'Intermediate', 'Advanced'];
const CREDENTIAL_TYPES = ['Course', 'Certificate', 'Micro-Program', 'Executive'];

const CourseList = () => {
  const { isAuthenticated } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const { getRouteState, saveRouteState } = useNavigation();

  const normalizeList = (raw, validList) => {
    if (!raw) return [];
    return raw
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
      .map((item) => validList.find((v) => v.toLowerCase() === item.toLowerCase()) || item);
  };

  const catalogCacheKey = useMemo(
    () => `courses_list_${searchParams.toString() || 'all'}`,
    [searchParams]
  );
  const cachedCatalog = useMemo(() => getRouteState(catalogCacheKey), [catalogCacheKey, getRouteState]);

  const [courses, setCourses] = useState(() => cachedCatalog?.courses || []);
  const [loading, setLoading] = useState(() => !cachedCatalog?.courses);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [bookmarkedIds, setBookmarkedIds] = useState(new Set());

  const [search, setSearch] = useState(() => searchParams.get('search') ?? cachedCatalog?.search ?? '');
  const [submittedSearch, setSubmittedSearch] = useState(
    () => searchParams.get('search') ?? cachedCatalog?.submittedSearch ?? ''
  );
  const [selectedCategories, setSelectedCategories] = useState(() =>
    searchParams.get('category')
      ? normalizeList(searchParams.get('category'), CATEGORIES)
      : cachedCatalog?.selectedCategories || []
  );
  const [selectedLevels, setSelectedLevels] = useState(() =>
    searchParams.get('level')
      ? normalizeList(searchParams.get('level'), LEVELS)
      : cachedCatalog?.selectedLevels || []
  );
  const [selectedCredentials, setSelectedCredentials] = useState(() =>
    searchParams.get('credentialType')
      ? normalizeList(searchParams.get('credentialType'), CREDENTIAL_TYPES)
      : cachedCatalog?.selectedCredentials || []
  );
  const [access, setAccess] = useState(
    () => searchParams.get('access') || cachedCatalog?.access || 'all'
  );
  const [minRating, setMinRating] = useState(
    () => searchParams.get('minRating') || cachedCatalog?.minRating || ''
  );
  const [sort, setSort] = useState(() => searchParams.get('sort') || cachedCatalog?.sort || 'popular');

  // Sync URL query params when navigated via Navbar mega menu / Home links or Back/Forward
  useEffect(() => {
    const hasExplicitParams = searchParams.toString().length > 0;
    const urlSearch = searchParams.get('search');
    const urlCat = searchParams.get('category');
    const urlLevel = searchParams.get('level');
    const urlCred = searchParams.get('credentialType');
    const urlAccess = searchParams.get('access');
    if (hasExplicitParams) {
      setSearch(urlSearch || '');
      setSubmittedSearch(urlSearch || '');
      setSelectedCategories(normalizeList(urlCat, CATEGORIES));
      setSelectedLevels(normalizeList(urlLevel, LEVELS));
      setSelectedCredentials(normalizeList(urlCred, CREDENTIAL_TYPES));
      setAccess(urlAccess || 'all');
    } else if (cachedCatalog) {
      setSearch(cachedCatalog.search || '');
      setSubmittedSearch(cachedCatalog.submittedSearch || '');
      setSelectedCategories(cachedCatalog.selectedCategories || []);
      setSelectedLevels(cachedCatalog.selectedLevels || []);
      setSelectedCredentials(cachedCatalog.selectedCredentials || []);
      setAccess(cachedCatalog.access || 'all');
      setMinRating(cachedCatalog.minRating || '');
      setSort(cachedCatalog.sort || 'popular');
    } else {
      setSearch('');
      setSubmittedSearch('');
      setSelectedCategories([]);
      setSelectedLevels([]);
      setSelectedCredentials([]);
      setAccess('all');
    }
  }, [searchParams, cachedCatalog]);

  const fetchCourses = useCallback(async ({ silent = false } = {}) => {
    try {
      if (!silent) setLoading(true);
      const params = new URLSearchParams();
      if (submittedSearch.trim()) params.append('search', submittedSearch.trim());
      if (selectedCategories.length > 0) params.append('category', selectedCategories.join(','));
      if (selectedLevels.length > 0) params.append('level', selectedLevels.join(','));
      if (selectedCredentials.length > 0) params.append('credentialType', selectedCredentials.join(','));
      if (access && access !== 'all') params.append('access', access);
      if (minRating) params.append('minRating', minRating);
      if (sort) params.append('sort', sort);

      const { data } = await API.get(`/courses?${params.toString()}`);
      const list = data.courses || [];
      setCourses(list);
      saveRouteState(catalogCacheKey, {
        courses: list,
        search: submittedSearch,
        submittedSearch,
        selectedCategories,
        selectedLevels,
        selectedCredentials,
        access,
        minRating,
        sort,
      });
    } catch (err) {
      console.error('Failed to retrieve course list:', err);
    } finally {
      setLoading(false);
    }
  }, [submittedSearch, selectedCategories, selectedLevels, selectedCredentials, access, minRating, sort, catalogCacheKey, saveRouteState]);

  useEffect(() => {
    fetchCourses({ silent: Boolean(cachedCatalog?.courses) });
  }, [fetchCourses, cachedCatalog]);

  useEffect(() => {
    if (!isAuthenticated) return;
    const fetchBookmarks = async () => {
      try {
        const { data } = await API.get('/bookmarks');
        setBookmarkedIds(new Set((data.bookmarks || []).map((b) => b.course?._id || b.course)));
      } catch {}
    };
    fetchBookmarks();
  }, [isAuthenticated]);

  const toggleItem = (list, setList, value) => {
    setList(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  };

  const resetAllFilters = () => {
    setSearch('');
    setSubmittedSearch('');
    setSelectedCategories([]);
    setSelectedLevels([]);
    setSelectedCredentials([]);
    setAccess('all');
    setMinRating('');
    setSort('popular');
    setSearchParams({});
  };

  const activeFilterCount =
    selectedCategories.length +
    selectedLevels.length +
    selectedCredentials.length +
    (access !== 'all' ? 1 : 0) +
    (minRating ? 1 : 0) +
    (search.trim() ? 1 : 0);

  const FilterPanel = () => (
    <div className="space-y-6">
      <div className="flex items-center justify-between pb-3 border-b border-surface-border">
        <span className="text-xs font-bold uppercase tracking-wider text-dark-900">
          Refine Catalog
        </span>
        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={resetAllFilters}
            className="text-xs font-semibold text-accent-600 hover:underline"
          >
            Clear all ({activeFilterCount})
          </button>
        )}
      </div>

      {/* Subject */}
      <div>
        <h4 className="text-xs font-bold uppercase tracking-wider text-dark-500 mb-2.5">
          Subject
        </h4>
        <div className="space-y-2">
          {CATEGORIES.map((cat) => (
            <label key={cat} className="flex items-center gap-2.5 text-sm text-dark-700 cursor-pointer">
              <input
                type="checkbox"
                checked={selectedCategories.includes(cat)}
                onChange={() => toggleItem(selectedCategories, setSelectedCategories, cat)}
                className="rounded border-surface-border text-primary-600 focus:ring-primary-500"
              />
              <span>{cat}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Difficulty Level */}
      <div className="pt-4 border-t border-surface-border">
        <h4 className="text-xs font-bold uppercase tracking-wider text-dark-500 mb-2.5">
          Level
        </h4>
        <div className="space-y-2">
          {LEVELS.map((lvl) => (
            <label key={lvl} className="flex items-center gap-2.5 text-sm text-dark-700 cursor-pointer">
              <input
                type="checkbox"
                checked={selectedLevels.includes(lvl)}
                onChange={() => toggleItem(selectedLevels, setSelectedLevels, lvl)}
                className="rounded border-surface-border text-primary-600 focus:ring-primary-500"
              />
              <span>{lvl}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Credential Format */}
      <div className="pt-4 border-t border-surface-border">
        <h4 className="text-xs font-bold uppercase tracking-wider text-dark-500 mb-2.5">
          Credential Format
        </h4>
        <div className="space-y-2">
          {CREDENTIAL_TYPES.map((ct) => (
            <label key={ct} className="flex items-center gap-2.5 text-sm text-dark-700 cursor-pointer">
              <input
                type="checkbox"
                checked={selectedCredentials.includes(ct)}
                onChange={() => toggleItem(selectedCredentials, setSelectedCredentials, ct)}
                className="rounded border-surface-border text-primary-600 focus:ring-primary-500"
              />
              <span>{ct}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Access & Price */}
      <div className="pt-4 border-t border-surface-border">
        <h4 className="text-xs font-bold uppercase tracking-wider text-dark-500 mb-2.5">
          Access &amp; Pricing
        </h4>
        <div className="space-y-2 text-sm text-dark-700">
          {[
            { id: 'all', label: 'All Courses' },
            { id: 'free', label: 'Free Courses Only' },
            { id: 'audit', label: 'Free Audit Eligible' },
            { id: 'paid', label: 'Verified Certificate Paid' },
          ].map((opt) => (
            <label key={opt.id} className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="radio"
                name="access"
                checked={access === opt.id}
                onChange={() => setAccess(opt.id)}
                className="text-primary-600 focus:ring-primary-500"
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Minimum Rating */}
      <div className="pt-4 border-t border-surface-border">
        <h4 className="text-xs font-bold uppercase tracking-wider text-dark-500 mb-2.5">
          Learner Rating
        </h4>
        <select
          value={minRating}
          onChange={(e) => setMinRating(e.target.value)}
          className="w-full px-3 py-2 bg-surface-canvas border border-surface-border rounded-lg text-sm outline-none"
        >
          <option value="">Any rating</option>
          <option value="4.5">4.5★ and above</option>
          <option value="4.0">4.0★ and above</option>
        </select>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-surface-canvas">
      {/* Institutional Catalog Header */}
      <div className="bg-primary-900 text-white border-b border-primary-800 py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-gold-300">
              Academic &amp; Career Catalog
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold mt-1">
              Explore Courses &amp; Credentials
            </h1>
            <p className="text-sm text-slate-300 mt-1.5 max-w-xl">
              Filter by subject, difficulty level, credential format, and audit availability.
            </p>
          </div>

          <Link
            to="/programs"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 text-xs font-bold text-white transition self-start"
          >
            <HiOutlineBadgeCheck className="w-4 h-4 text-gold-300" />
            <span>View Stacked Certificate Programs →</span>
          </Link>
        </div>
      </div>

      {/* Main Catalog Workspace */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Top Search & Sort Strip */}
        <div className="bg-white p-3.5 rounded-xl border border-surface-border shadow-card mb-6 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (submittedSearch === search) {
                fetchCourses();
              } else {
                setSubmittedSearch(search);
              }
            }}
            className="relative flex-1"
          >
            <HiOutlineSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-dark-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search titles, skills (e.g. RAG, MySQL, React), or faculty..."
              className="w-full pl-10 pr-24 py-2 bg-surface-canvas border border-surface-border rounded-lg text-sm focus:bg-white focus:border-primary-600 outline-none"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 px-3 py-1 rounded-md bg-primary-600 text-white text-xs font-semibold hover:bg-primary-800"
            >
              Search
            </button>
          </form>

          <div className="flex items-center justify-between md:justify-end gap-3">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(!mobileFiltersOpen)}
              className="lg:hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-surface-border text-xs font-bold text-dark-800 bg-surface-canvas"
            >
              <HiOutlineAdjustments className="w-4 h-4" />
              <span>Filters {activeFilterCount > 0 ? `(${activeFilterCount})` : ''}</span>
            </button>

            <span className="text-xs font-mono text-dark-500 hidden sm:inline">
              {courses.length} {courses.length === 1 ? 'result' : 'results'}
            </span>

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="px-3 py-2 border border-surface-border rounded-lg text-xs font-semibold text-dark-800 bg-surface-canvas outline-none"
            >
              <option value="popular">Sort: Most Popular</option>
              <option value="rating">Sort: Highest Rated</option>
              <option value="newest">Sort: Newest</option>
              <option value="price-low">Sort: Price Low → High</option>
              <option value="price-high">Sort: Price High → Low</option>
            </select>
          </div>
        </div>

        {/* Active Filter Chips */}
        {activeFilterCount > 0 && (
          <div className="flex flex-wrap items-center gap-2 mb-6">
            {selectedCategories.map((c) => (
              <button
                key={c}
                onClick={() => toggleItem(selectedCategories, setSelectedCategories, c)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-50 text-primary-700 border border-primary-200 text-xs font-semibold"
              >
                <span>{c}</span>
                <HiOutlineX className="w-3.5 h-3.5" />
              </button>
            ))}
            {selectedLevels.map((l) => (
              <button
                key={l}
                onClick={() => toggleItem(selectedLevels, setSelectedLevels, l)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-secondary-50 text-secondary-700 border border-secondary-200 text-xs font-semibold"
              >
                <span>{l}</span>
                <HiOutlineX className="w-3.5 h-3.5" />
              </button>
            ))}
            {selectedCredentials.map((ct) => (
              <button
                key={ct}
                onClick={() => toggleItem(selectedCredentials, setSelectedCredentials, ct)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gold-50 text-gold-700 border border-gold-200 text-xs font-semibold"
              >
                <span>{ct}</span>
                <HiOutlineX className="w-3.5 h-3.5" />
              </button>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Desktop Facet Sidebar */}
          <aside className="hidden lg:block lg:col-span-3 bg-white rounded-xl border border-surface-border p-5 shadow-card sticky top-20">
            <FilterPanel />
          </aside>

          {/* Mobile Collapsible Facet Panel */}
          {mobileFiltersOpen && (
            <div className="lg:hidden bg-white rounded-xl border border-surface-border p-5 shadow-card mb-4">
              <FilterPanel />
            </div>
          )}

          {/* Results Grid */}
          <div className="lg:col-span-9">
            {loading ? (
              <LoadingSpinner text="Searching course catalog..." />
            ) : courses.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                {courses.map((course) => (
                  <CourseCard
                    key={course._id}
                    course={course}
                    initialBookmarked={bookmarkedIds.has(course._id)}
                    trackingSource={submittedSearch ? 'search' : 'catalog'}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                title="No matching courses found"
                description="Try removing a subject, difficulty, or rating filter to broaden your catalog results."
                actionText="Reset All Filters"
                onAction={resetAllFilters}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default CourseList;
