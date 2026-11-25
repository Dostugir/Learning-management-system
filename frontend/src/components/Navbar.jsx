/**
 * ============================================================
 * SmartLearn Academy - Global Navigation Bar
 * ============================================================
 *
 * Institutional navigation shell featuring:
 * - "Explore" mega-menu (Subjects, Credentials, Career Goals)
 * - Predictive course search bar with keyboard shortcut (/)
 * - Role-aware compact utility navigation
 * - Real-time notifications & account menu
 */

import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import API from '../api/axios';
import { getInitials } from '../utils/helpers';
import {
  HiOutlineMenu,
  HiOutlineX,
  HiOutlineAcademicCap,
  HiOutlineBookOpen,
  HiOutlineChartBar,
  HiOutlineCog,
  HiOutlineLogout,
  HiOutlineUser,
  HiOutlineCollection,
  HiOutlineUserGroup,
  HiOutlineBell,
  HiOutlineCurrencyDollar,
  HiOutlineSparkles,
  HiOutlineSearch,
  HiOutlineChevronDown,
  HiOutlineBadgeCheck,
  HiOutlineOfficeBuilding,
  HiOutlineArrowRight,
  HiOutlineBookmark,
} from 'react-icons/hi';

const EXPLORE_SUBJECTS = [
  { name: 'Artificial Intelligence', desc: 'LLMs, RAG & Machine Learning', query: 'Artificial Intelligence' },
  { name: 'Web Development', desc: 'Full-Stack React, Node.js & APIs', query: 'Web Development' },
  { name: 'Data Science', desc: 'Analytics, Python & Statistics', query: 'Data Science' },
  { name: 'Computer Science', desc: 'Algorithms, Systems & Databases', query: 'Computer Science' },
  { name: 'Cyber Security', desc: 'AppSec, Cloud & Threat Defense', query: 'Cyber Security' },
  { name: 'Business & Leadership', desc: 'Strategy, Product & Management', query: 'Business & Leadership' },
];

const EXPLORE_CREDENTIALS = [
  {
    title: 'Individual Courses',
    badge: 'Audit Free',
    desc: 'Learn core concepts at your own pace or upgrade for verified grading.',
    to: '/courses',
  },
  {
    title: 'Professional Certificates',
    badge: 'Career Track',
    desc: 'Multi-course job-ready pathways with stackable credentials.',
    to: '/programs',
  },
  {
    title: 'Executive Education',
    badge: 'Leadership',
    desc: 'Applied frameworks for senior engineers, managers, and founders.',
    to: '/courses?credentialType=executive',
  },
];

const Navbar = () => {
  const { user, isAuthenticated, isAdmin, isInstructor, isStudent, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [exploreOpen, setExploreOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  // Global predictive search
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searching, setSearching] = useState(false);

  const exploreRef = useRef(null);
  const searchRef = useRef(null);
  const searchInputRef = useRef(null);
  const dropdownRef = useRef(null);
  const notifRef = useRef(null);

  // Close popovers on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (exploreRef.current && !exploreRef.current.contains(e.target)) setExploreOpen(false);
      if (searchRef.current && !searchRef.current.contains(e.target)) setSearchOpen(false);
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setDropdownOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target)) setNotifOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // '/' keyboard shortcut to focus search
  useEffect(() => {
    const onKeyDown = (e) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape') {
        setExploreOpen(false);
        setSearchOpen(false);
        setDropdownOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setExploreOpen(false);
    setSearchOpen(false);
    setDropdownOpen(false);
    setNotifOpen(false);
  }, [location.pathname, location.search]);

  // Debounced predictive search
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 2) {
      setSearchResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setSearching(true);
        const { data } = await API.get(`/courses?search=${encodeURIComponent(trimmed)}`);
        setSearchResults((data.courses || []).slice(0, 5));
        setSearchOpen(true);
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 240);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Fetch notifications
  useEffect(() => {
    if (!isAuthenticated) return;
    const fetchNotifs = async () => {
      try {
        const { data } = await API.get('/notifications');
        setNotifications(data.notifications?.slice(0, 5) || []);
        setUnreadCount(data.unreadCount || 0);
      } catch {}
    };
    fetchNotifs();
  }, [isAuthenticated, location.pathname]);

  const handleMarkAllRead = async () => {
    try {
      await API.put('/notifications/read-all');
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {}
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setSearchOpen(false);
    if (q) {
      navigate(`/courses?search=${encodeURIComponent(q)}`);
    } else {
      navigate('/courses');
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const getRoleLinks = () => {
    if (!isAuthenticated) return [];
    const links = [{ to: '/dashboard', label: 'Dashboard', icon: HiOutlineChartBar }];
    if (isStudent) {
      links.push({ to: '/my-courses', label: 'My Learning', icon: HiOutlineCollection });
      links.push({ to: '/ai-chat', label: 'AI Tutor', icon: HiOutlineSparkles, isAI: true });
    }
    if (isInstructor) {
      links.push({ to: '/manage-courses', label: 'Studio', icon: HiOutlineCollection });
      links.push({ to: '/ai-grader', label: 'AI Grader', icon: HiOutlineSparkles, isAI: true });
      links.push({ to: '/instructor/earnings', label: 'Earnings', icon: HiOutlineCurrencyDollar });
    }
    if (isAdmin) {
      links.push({ to: '/admin', label: 'Admin', icon: HiOutlineCog });
      links.push({ to: '/admin/users', label: 'Users', icon: HiOutlineUserGroup });
    }
    return links;
  };

  const roleLinks = getRoleLinks();

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-surface-border shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-3">
          {/* Left: Brand + Explore Mega-Menu */}
          <div className="flex items-center gap-4">
            <Link to="/" className="flex items-center gap-2.5 flex-shrink-0">
              <div className="w-9 h-9 rounded-lg bg-primary-900 flex items-center justify-center text-white shadow-sm">
                <HiOutlineAcademicCap className="w-5 h-5 text-gold-300" />
              </div>
              <div className="leading-none">
                <span className="text-lg font-extrabold text-primary-900 tracking-tight block">
                  SmartLearn
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary-600 block">
                  Academy
                </span>
              </div>
            </Link>

            {/* Explore Mega Menu Trigger */}
            <div className="relative hidden md:block" ref={exploreRef}>
              <button
                type="button"
                onClick={() => setExploreOpen((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold border transition ${
                  exploreOpen
                    ? 'bg-primary-900 text-white border-primary-900'
                    : 'bg-primary-50 text-primary-700 border-primary-200 hover:bg-primary-100'
                }`}
              >
                <span>Explore</span>
                <HiOutlineChevronDown
                  className={`w-4 h-4 transition-transform ${exploreOpen ? 'rotate-180' : ''}`}
                />
              </button>

              {exploreOpen && (
                <div className="absolute left-0 mt-3 w-[680px] bg-white rounded-2xl border border-surface-border shadow-modal p-6 grid grid-cols-12 gap-6 z-50 animate-fade-in">
                  <div className="col-span-7 border-r border-surface-border pr-5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-dark-500 mb-3">
                      Explore by Subject
                    </p>
                    <div className="grid grid-cols-1 gap-1.5">
                      {EXPLORE_SUBJECTS.map((subj) => (
                        <Link
                          key={subj.name}
                          to={`/courses?category=${encodeURIComponent(subj.query)}`}
                          className="group flex items-center justify-between p-2.5 rounded-lg hover:bg-primary-50 transition"
                        >
                          <div>
                            <div className="text-sm font-semibold text-dark-900 group-hover:text-primary-700">
                              {subj.name}
                            </div>
                            <div className="text-xs text-dark-500">{subj.desc}</div>
                          </div>
                          <HiOutlineArrowRight className="w-4 h-4 text-dark-400 group-hover:text-primary-600 group-hover:translate-x-0.5 transition" />
                        </Link>
                      ))}
                    </div>
                  </div>

                  <div className="col-span-5 flex flex-col justify-between">
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-dark-500 mb-3">
                        Credentials & Formats
                      </p>
                      <div className="space-y-2.5">
                        {EXPLORE_CREDENTIALS.map((item) => (
                          <Link
                            key={item.title}
                            to={item.to}
                            className="block p-3 rounded-xl border border-surface-border hover:border-primary-400 hover:bg-surface-canvas transition"
                          >
                            <div className="flex items-center justify-between gap-2 mb-1">
                              <span className="text-xs font-bold text-dark-900">{item.title}</span>
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-gold-50 text-gold-700">
                                {item.badge}
                              </span>
                            </div>
                            <p className="text-[11px] text-dark-500 leading-snug">{item.desc}</p>
                          </Link>
                        ))}
                      </div>
                    </div>

                    <Link
                      to="/courses"
                      className="mt-4 w-full py-2.5 px-3 rounded-lg bg-primary-900 text-white text-xs font-semibold text-center hover:bg-primary-800 transition"
                    >
                      Browse Full Catalog →
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Center: Global Predictive Search Bar */}
          <div className="hidden sm:block flex-1 max-w-md relative" ref={searchRef}>
            <form onSubmit={handleSearchSubmit} className="relative">
              <HiOutlineSearch className="w-4 h-4 text-dark-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onFocus={() => searchResults.length > 0 && setSearchOpen(true)}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="What do you want to learn? (Press /)"
                className="w-full pl-9 pr-14 py-2 bg-surface-canvas border border-surface-border rounded-lg text-sm text-dark-900 placeholder:text-dark-500 focus:bg-white focus:border-primary-600 focus:ring-2 focus:ring-primary-100 outline-none transition"
              />
              <button
                type="submit"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-md bg-primary-600 hover:bg-primary-800 text-white text-[11px] font-semibold transition"
              >
                Search
              </button>
            </form>

            {searchOpen && (
              <div className="absolute left-0 right-0 mt-2 bg-white rounded-xl border border-surface-border shadow-modal overflow-hidden z-50">
                <div className="px-3.5 py-2 bg-surface-canvas border-b border-surface-border flex justify-between items-center">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-dark-500">
                    {searching ? 'Searching catalog...' : 'Matching Courses'}
                  </span>
                  <Link
                    to={`/courses?search=${encodeURIComponent(searchQuery.trim())}`}
                    className="text-[11px] font-semibold text-primary-600 hover:underline"
                  >
                    See all results
                  </Link>
                </div>

                {searchResults.length > 0 ? (
                  <div className="divide-y divide-surface-border">
                    {searchResults.map((c) => (
                      <Link
                        key={c._id}
                        to={`/courses/${c._id}`}
                        className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-primary-50/70 transition"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-dark-900 truncate">{c.title}</p>
                          <p className="text-xs text-dark-500 truncate">
                            {c.institutionName || 'SmartLearn Faculty'} • {c.category}
                          </p>
                        </div>
                        <span className="text-xs font-mono font-bold text-primary-700 flex-shrink-0">
                          {c.price > 0 ? `$${c.price}` : 'Free'}
                        </span>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 text-center text-xs text-dark-500">
                    No direct matches for "{searchQuery}". Press Enter to search full catalog.
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: Public Links + Role Nav + Auth */}
          <div className="flex items-center gap-1.5">
            <nav className="hidden xl:flex items-center gap-1 mr-1">
              <Link
                to="/programs"
                className={`px-3 py-2 rounded-lg text-xs font-semibold transition ${
                  location.pathname.startsWith('/programs')
                    ? 'bg-primary-50 text-primary-700'
                    : 'text-dark-700 hover:bg-surface-sand'
                }`}
              >
                Programs
              </Link>
              <Link
                to="/enterprise"
                className={`px-3 py-2 rounded-lg text-xs font-semibold transition ${
                  location.pathname === '/enterprise'
                    ? 'bg-primary-50 text-primary-700'
                    : 'text-dark-700 hover:bg-surface-sand'
                }`}
              >
                For Teams
              </Link>
              {!isAuthenticated && (
                <Link
                  to="/leaderboard"
                  className={`px-3 py-2 rounded-lg text-xs font-semibold transition ${
                    location.pathname === '/leaderboard'
                      ? 'bg-primary-50 text-primary-700'
                      : 'text-dark-700 hover:bg-surface-sand'
                  }`}
                >
                  Honor Roll
                </Link>
              )}

              {roleLinks.map((link) => {
                const IconComp = link.icon;
                const active = location.pathname === link.to;
                return (
                  <Link
                    key={link.to}
                    to={link.to}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition ${
                      active
                        ? link.isAI
                          ? 'bg-ai-50 text-ai-600'
                          : 'bg-primary-50 text-primary-700'
                        : link.isAI
                        ? 'text-ai-600 hover:bg-ai-50'
                        : 'text-dark-700 hover:bg-surface-sand'
                    }`}
                  >
                    <IconComp className="w-4 h-4" />
                    <span>{link.label}</span>
                  </Link>
                );
              })}
            </nav>

            {isAuthenticated ? (
              <div className="flex items-center gap-2">
                {/* Notification Bell */}
                <div className="relative" ref={notifRef}>
                  <button
                    onClick={() => setNotifOpen(!notifOpen)}
                    className="p-2 rounded-lg text-dark-600 hover:text-dark-900 hover:bg-surface-sand relative transition"
                    title="Notifications"
                  >
                    <HiOutlineBell className="w-5 h-5" />
                    {unreadCount > 0 && (
                      <span className="absolute top-1 right-1 w-4 h-4 bg-accent-600 text-white rounded-full text-[10px] font-bold flex items-center justify-center">
                        {unreadCount}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-modal border border-surface-border py-2 z-50">
                      <div className="px-4 py-2 border-b border-surface-border flex justify-between items-center">
                        <span className="text-xs font-bold text-dark-900">Notifications</span>
                        <button
                          onClick={handleMarkAllRead}
                          className="text-[11px] text-primary-600 hover:underline font-semibold"
                        >
                          Mark all read
                        </button>
                      </div>
                      <div className="divide-y divide-surface-border max-h-72 overflow-y-auto">
                        {notifications.length > 0 ? (
                          notifications.map((n) => (
                            <div
                              key={n._id}
                              className={`p-3 text-xs ${
                                n.isRead ? 'bg-white' : 'bg-primary-50/60'
                              }`}
                            >
                              <div className="font-bold text-dark-900">{n.title}</div>
                              <p className="text-dark-500 text-[11px] mt-0.5">{n.message}</p>
                            </div>
                          ))
                        ) : (
                          <div className="p-4 text-center text-xs text-dark-500">
                            You are all caught up.
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* User Account Dropdown */}
                <div className="relative" ref={dropdownRef}>
                  <button
                    onClick={() => setDropdownOpen(!dropdownOpen)}
                    className="flex items-center gap-2 p-1 pr-2 rounded-lg border border-surface-border hover:bg-surface-canvas transition"
                  >
                    <div className="w-7 h-7 rounded-md bg-primary-900 text-white flex items-center justify-center font-bold text-xs">
                      {getInitials(user?.firstName, user?.lastName)}
                    </div>
                    <span className="hidden sm:block text-xs font-semibold text-dark-900">
                      {user?.firstName}
                    </span>
                    <HiOutlineChevronDown className="w-3.5 h-3.5 text-dark-500" />
                  </button>

                  {dropdownOpen && (
                    <div className="absolute right-0 mt-2 w-60 bg-white rounded-xl shadow-modal border border-surface-border py-2 z-50">
                      <div className="px-4 py-2.5 border-b border-surface-border">
                        <p className="text-xs font-bold text-dark-900">
                          {user?.firstName} {user?.lastName}
                        </p>
                        <p className="text-[11px] text-dark-500 truncate">{user?.email}</p>
                        <span className="inline-block mt-1.5 px-2 py-0.5 rounded bg-primary-50 text-primary-700 font-bold text-[10px] uppercase tracking-wider">
                          {user?.role}
                        </span>
                      </div>

                      <div className="py-1">
                        <Link
                          to="/dashboard"
                          className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-dark-700 hover:bg-surface-canvas"
                        >
                          <HiOutlineChartBar className="w-4 h-4 text-primary-600" />
                          <span>Learning Dashboard</span>
                        </Link>
                        {isStudent && (
                          <>
                            <Link
                              to="/my-courses"
                              className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-dark-700 hover:bg-surface-canvas"
                            >
                              <HiOutlineBookmark className="w-4 h-4 text-primary-600" />
                              <span>Enrolled & Saved</span>
                            </Link>
                            <Link
                              to="/grades"
                              className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-dark-700 hover:bg-surface-canvas"
                            >
                              <HiOutlineBadgeCheck className="w-4 h-4 text-gold-500" />
                              <span>Grades & Credentials</span>
                            </Link>
                          </>
                        )}
                        <Link
                          to="/leaderboard"
                          className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-dark-700 hover:bg-surface-canvas"
                        >
                          <HiOutlineAcademicCap className="w-4 h-4 text-gold-500" />
                          <span>Academic Honor Roll</span>
                        </Link>
                        <Link
                          to="/profile"
                          className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-dark-700 hover:bg-surface-canvas"
                        >
                          <HiOutlineUser className="w-4 h-4 text-dark-500" />
                          <span>Profile & Security</span>
                        </Link>
                      </div>

                      <div className="border-t border-surface-border pt-1">
                        <button
                          onClick={handleLogout}
                          className="w-full flex items-center gap-2.5 px-4 py-2 text-xs text-rose-700 hover:bg-rose-50 text-left font-semibold"
                        >
                          <HiOutlineLogout className="w-4 h-4" />
                          <span>Sign Out</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="px-3.5 py-2 text-xs font-semibold text-dark-900 hover:bg-surface-sand rounded-lg transition"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 text-xs font-bold text-white bg-accent-600 hover:bg-accent-700 rounded-lg shadow-sm transition"
                >
                  Register Free
                </Link>
              </div>
            )}

            {/* Mobile Hamburger */}
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="xl:hidden p-2 rounded-lg text-dark-700 hover:bg-surface-sand"
              aria-label="Toggle Menu"
            >
              {mobileOpen ? <HiOutlineX className="w-6 h-6" /> : <HiOutlineMenu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="xl:hidden px-4 pt-3 pb-5 space-y-3 bg-white border-t border-surface-border">
          <form onSubmit={handleSearchSubmit} className="relative sm:hidden">
            <HiOutlineSearch className="w-4 h-4 text-dark-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search courses..."
              className="w-full pl-9 pr-3 py-2 bg-surface-canvas border border-surface-border rounded-lg text-sm outline-none"
            />
          </form>

          <div className="grid grid-cols-2 gap-2">
            <Link to="/courses" className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-dark-900 bg-surface-canvas rounded-lg">
              <HiOutlineBookOpen className="w-4 h-4 text-primary-600" />
              <span>Catalog</span>
            </Link>
            <Link to="/programs" className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-dark-900 bg-surface-canvas rounded-lg">
              <HiOutlineBadgeCheck className="w-4 h-4 text-gold-500" />
              <span>Programs</span>
            </Link>
            <Link to="/enterprise" className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-dark-900 bg-surface-canvas rounded-lg">
              <HiOutlineOfficeBuilding className="w-4 h-4 text-primary-600" />
              <span>For Teams</span>
            </Link>
            <Link to="/leaderboard" className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-dark-900 bg-surface-canvas rounded-lg">
              <HiOutlineAcademicCap className="w-4 h-4 text-gold-500" />
              <span>Honor Roll</span>
            </Link>
          </div>

          {roleLinks.length > 0 && (
            <div className="pt-2 border-t border-surface-border space-y-1">
              {roleLinks.map((link) => {
                const IconComp = link.icon;
                return (
                  <Link
                    key={link.to}
                    to={link.to}
                    className="flex items-center gap-2.5 px-3 py-2 text-sm font-semibold text-dark-800 hover:bg-surface-canvas rounded-lg"
                  >
                    <IconComp className="w-4 h-4 text-primary-600" />
                    <span>{link.label}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      )}
    </header>
  );
};

export default Navbar;
