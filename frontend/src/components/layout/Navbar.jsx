/**
 * ============================================================
 * SmartLearn Academy - Adaptive Fluid Navigation Bar
 * ============================================================
 *
 * Features:
 * - Fluid typography & spacing using CSS clamp() across viewports
 * - Flex-aligned predictive search bar (zero button/text overlap)
 * - Hover-activated dropdown menus (auto-open on cursor hover with
 *   smooth hover-bridge & click/keyboard fallback):
 *   1. Explore Mega-Menu (Subjects & Credentials)
 *   2. Discover Dropdown (Programs, For Teams, Honor Roll, Catalog)
 *   3. Role Workspace Dropdown (Dashboard & role-specific tools)
 *   4. Notifications Popover & User Account Dropdown
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { useLiveEvent } from '../../utils/socket';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useNavigation } from '../../context/NavigationContext';
import API from '../../api/axios';
import { getInitials } from '../../utils/helpers';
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
  HiOutlineArrowLeft,
  HiOutlineArrowRight,
  HiOutlineBookmark,
  HiOutlinePlusCircle,
  HiOutlineCalendar,
  HiOutlineClipboardCheck,
  HiOutlineLockClosed,
  HiOutlineGift,
  HiOutlineCheckCircle,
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
    to: '/courses?credentialType=Executive',
  },
];

const DISCOVER_ITEMS = [
  {
    to: '/programs',
    title: 'Programs & Certificates',
    desc: 'Multi-course stackable career pathways',
    icon: HiOutlineBadgeCheck,
    iconColor: 'text-gold-600',
  },
  {
    to: '/enterprise',
    title: 'For Teams & Enterprise',
    desc: 'Cohort training for organizations & campuses',
    icon: HiOutlineOfficeBuilding,
    iconColor: 'text-primary-600',
  },
  {
    to: '/leaderboard',
    title: 'Academic Honor Roll',
    desc: 'Top learners & verified achievement standings',
    icon: HiOutlineAcademicCap,
    iconColor: 'text-gold-600',
  },
  {
    to: '/courses',
    title: 'Full Course Catalog',
    desc: 'Browse all subjects, levels & audit tracks',
    icon: HiOutlineBookOpen,
    iconColor: 'text-primary-600',
  },
];

const Navbar = () => {
  const { user, isAuthenticated, isAdmin, isInstructor, isStudent, logout, refreshUser } = useAuth();
  const {
    canGoBack,
    canGoForward,
    backTarget,
    forwardTarget,
    goBack,
    goForward,
    navigateSafely,
    strictGuard,
  } = useNavigation();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);
  // Single active hover/click dropdown: 'explore' | 'discover' | 'workspace' | 'notif' | 'account' | null
  const [openMenu, setOpenMenu] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  // Student reward points & daily check-in state (live animated)
  const rewardPoints = isStudent ? Math.max(0, Math.round(Number(user?.rewardPoints || 0))) : 0;
  const rewardCreditBalance = isStudent ? Math.max(0, Number(user?.rewardCreditBalance || 0)) : 0;
  const [displayPoints, setDisplayPoints] = useState(rewardPoints);
  const [pointsDelta, setPointsDelta] = useState(0);
  const [isPointsBumping, setIsPointsBumping] = useState(false);
  const [checkIn, setCheckIn] = useState({
    loaded: false,
    enabled: true,
    checkedInToday: false,
    points: 1,
    streak: 0,
  });
  const [claimingCheckIn, setClaimingCheckIn] = useState(false);
  const prevPointsRef = useRef(rewardPoints);
  const deltaTimerRef = useRef(null);
  const bumpTimerRef = useRef(null);

  // Global predictive search
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searching, setSearching] = useState(false);

  const navContainerRef = useRef(null);
  const searchRef = useRef(null);
  const searchInputRef = useRef(null);
  const closeTimerRef = useRef(null);

  const clearCloseTimer = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const handleMenuEnter = (menuName) => {
    clearCloseTimer();
    setOpenMenu(menuName);
  };

  const handleMenuLeave = () => {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      setOpenMenu(null);
    }, 150);
  };

  const handleMenuToggle = (menuName) => {
    clearCloseTimer();
    setOpenMenu((prev) => (prev === menuName ? null : menuName));
  };

  // Close menus on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (navContainerRef.current && !navContainerRef.current.contains(e.target)) {
        setOpenMenu(null);
      }
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      clearCloseTimer();
    };
  }, []);

  // '/' keyboard shortcut to focus search & Escape to close menus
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
        setOpenMenu(null);
        setSearchOpen(false);
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setOpenMenu(null);
    setSearchOpen(false);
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

  const fetchCheckInStatus = useCallback(async () => {
    if (!isAuthenticated || !isStudent) return;
    try {
      const { data } = await API.get('/rewards/me');
      if (data?.checkIn) {
        setCheckIn({
          loaded: true,
          enabled: Boolean(data.checkIn.enabled),
          checkedInToday: Boolean(data.checkIn.checkedInToday),
          points: Math.max(0, Math.round(Number(data.checkIn.points ?? 1))),
          streak: Math.max(0, Math.round(Number(data.checkIn.streak || 0))),
        });
      }
    } catch {
      // Non-blocking in navbar
    }
  }, [isAuthenticated, isStudent]);

  useEffect(() => {
    fetchCheckInStatus();
  }, [fetchCheckInStatus]);

  // Smooth count-up + bump + floating +N animation whenever reward points change
  useEffect(() => {
    const from = prevPointsRef.current;
    const to = rewardPoints;
    if (from === to) {
      setDisplayPoints(to);
      return;
    }

    prevPointsRef.current = to;
    const diff = to - from;
    if (diff > 0) {
      setPointsDelta(diff);
      setIsPointsBumping(true);
      if (deltaTimerRef.current) clearTimeout(deltaTimerRef.current);
      if (bumpTimerRef.current) clearTimeout(bumpTimerRef.current);
      deltaTimerRef.current = setTimeout(() => setPointsDelta(0), 1750);
      bumpTimerRef.current = setTimeout(() => setIsPointsBumping(false), 900);
    }

    const duration = Math.min(650, Math.max(220, Math.abs(diff) * 45));
    const startTime = performance.now();
    let rafId = null;

    const tick = (now) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayPoints(Math.round(from + diff * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setDisplayPoints(to);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [rewardPoints]);

  useEffect(() => {
    return () => {
      if (deltaTimerRef.current) clearTimeout(deltaTimerRef.current);
      if (bumpTimerRef.current) clearTimeout(bumpTimerRef.current);
    };
  }, []);

  // Sync rewards across Navbar, RewardsHub & LearningPage
  useEffect(() => {
    if (!isAuthenticated || !isStudent) return;
    const onRewardsUpdated = (evt) => {
      const detail = evt?.detail;
      if (detail && typeof detail.checkInStreak === 'number') {
        setCheckIn((prev) => ({
          ...prev,
          loaded: true,
          checkedInToday: true,
          streak: detail.checkInStreak,
        }));
      }
      fetchCheckInStatus();
    };
    window.addEventListener('smartlearn:rewards-updated', onRewardsUpdated);
    return () => window.removeEventListener('smartlearn:rewards-updated', onRewardsUpdated);
  }, [isAuthenticated, isStudent, fetchCheckInStatus]);

  const handleQuickCheckIn = async (e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (claimingCheckIn || !isStudent) return;
    try {
      setClaimingCheckIn(true);
      const { data } = await API.post('/rewards/check-in');
      const nextStreak = Math.max(0, Math.round(Number(data?.checkInStreak || 0)));
      setCheckIn((prev) => ({
        ...prev,
        loaded: true,
        checkedInToday: true,
        streak: nextStreak,
      }));
      await refreshUser?.();
      window.dispatchEvent(new CustomEvent('smartlearn:rewards-updated', { detail: data }));
      if (data?.alreadyCheckedIn) {
        toast.success(data?.message || "Today's daily check-in is already claimed.");
      } else {
        const pts = Math.max(1, Math.round(Number(data?.pointsAwarded || checkIn.points || 1)));
        toast.success(
          `Daily check-in claimed! +${pts} ${pts === 1 ? 'pt' : 'pts'} (${nextStreak}-day streak)`
        );
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not claim daily check-in.');
    } finally {
      setClaimingCheckIn(false);
    }
  };

  // Live push: new notifications arrive over Socket.io without a page refresh
  const onLiveNotification = useCallback(
    (n) => {
      setNotifications((prev) => [n, ...prev.filter((p) => p._id !== n._id)].slice(0, 5));
      setUnreadCount((c) => c + 1);
      const show = n.type === 'error' ? toast.error : n.type === 'success' ? toast.success : toast;
      show(`${n.title}: ${n.message}`, { duration: 5000, id: n._id });
      if (
        isStudent &&
        (n?.link === '/rewards' || /reward|check-in|milestone/i.test(String(n?.title || '')))
      ) {
        refreshUser?.();
        fetchCheckInStatus();
      }
    },
    [isStudent, refreshUser, fetchCheckInStatus]
  );
  useLiveEvent(isAuthenticated, 'notification:new', onLiveNotification);

  const handleMarkAllRead = async () => {
    try {
      await API.put('/notifications/read-all');
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {}
  };

  const handleNotificationClick = async (n) => {
    if (!n.isRead) {
      try {
        await API.put(`/notifications/${n._id}/read`);
        setUnreadCount((c) => Math.max(0, c - 1));
        setNotifications((prev) =>
          prev.map((item) => (item._id === n._id ? { ...item, isRead: true } : item))
        );
      } catch {}
    }
    setOpenMenu(null);
    if (n.link) {
      navigateSafely(n.link);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setSearchOpen(false);
    if (q) {
      navigateSafely(`/courses?search=${encodeURIComponent(q)}`);
    } else {
      navigateSafely('/courses');
    }
  };

  const handleLogout = () => {
    if (strictGuard?.active) {
      setOpenMenu(null);
      strictGuard.onAttemptExit?.({ type: 'logout' });
      return;
    }
    setOpenMenu(null);
    logout();
    navigateSafely('/');
  };

  const handleStrictHeaderClickCapture = (e) => {
    if (!strictGuard?.active) return;
    const anchor = e.target?.closest?.('a[href]');
    if (anchor) {
      e.preventDefault();
      e.stopPropagation();
      setOpenMenu(null);
      setMobileOpen(false);
      strictGuard.onAttemptExit?.({
        type: 'link',
        href: anchor.getAttribute('href'),
      });
    }
  };

  const getRoleLinks = () => {
    if (!isAuthenticated) return [];
    const links = [
      {
        to: '/dashboard',
        label: 'Dashboard',
        desc: 'Overview, progress & quick actions',
        icon: HiOutlineChartBar,
      },
    ];
    if (isStudent) {
      links.push(
        {
          to: '/my-courses',
          label: 'My Learning',
          desc: 'Active courses & saved library',
          icon: HiOutlineCollection,
        },
        {
          to: '/ai-chat',
          label: 'AI Course Tutor',
          desc: '24/7 context-aware study assistant',
          icon: HiOutlineSparkles,
          isAI: true,
        },
        {
          to: '/grades',
          label: 'Grades & Credentials',
          desc: 'Quiz results & earned certificates',
          icon: HiOutlineBadgeCheck,
        },
        {
          to: '/rewards',
          label: 'Rewards & Points',
          desc: 'Earn points & redeem course dollars',
          icon: HiOutlineGift,
        },
        {
          to: '/schedule',
          label: 'Lecture Schedule',
          desc: 'Live classes, premieres & releases',
          icon: HiOutlineCalendar,
        }
      );
    }
    if (isInstructor) {
      links.push(
        {
          to: '/manage-courses',
          label: 'Course Studio',
          desc: 'Manage & publish your curriculum',
          icon: HiOutlineCollection,
        },
        {
          to: '/create-course',
          label: 'Create New Course',
          desc: 'Build a syllabus & AI quizzes',
          icon: HiOutlinePlusCircle,
        },
        {
          to: '/ai-grader',
          label: 'AI Essay Grader',
          desc: 'Rubric grading & originality check',
          icon: HiOutlineSparkles,
          isAI: true,
        },
        {
          to: '/instructor/earnings',
          label: 'Earnings & Payouts',
          desc: '90% revenue split, account balance & payouts',
          icon: HiOutlineCurrencyDollar,
        },
        {
          to: '/instructor/grading',
          label: 'Grading Queue',
          desc: 'Review written answers & return feedback',
          icon: HiOutlineClipboardCheck,
        },
        {
          to: '/schedule',
          label: 'Lecture Scheduler',
          desc: 'Plan live classes & release dates',
          icon: HiOutlineCalendar,
        },
        {
          to: '/instructor/students',
          label: 'Students & Announcements',
          desc: 'Roster, progress, broadcasts & reviews',
          icon: HiOutlineUserGroup,
        },
        {
          to: '/instructor/analytics',
          label: 'Course Analytics',
          desc: 'Impressions, reach, CTR & funnel trends',
          icon: HiOutlineChartBar,
        }
      );
    }
    if (isAdmin) {
      links.push(
        {
          to: '/admin',
          label: 'Admin Control Center',
          desc: 'Approvals, payouts, security & audit',
          icon: HiOutlineCog,
        },
        {
          to: '/admin?tab=analytics',
          label: 'Platform Analytics',
          desc: 'Revenue, growth & reach trend graphs',
          icon: HiOutlineChartBar,
        },
        {
          to: '/schedule',
          label: 'Lecture Schedule',
          desc: 'All scheduled sessions & releases',
          icon: HiOutlineCalendar,
        },
        {
          to: '/instructor/students',
          label: 'Student Roster',
          desc: 'Enrollments, broadcasts & reviews',
          icon: HiOutlineUserGroup,
        },
        {
          to: '/admin/users',
          label: 'Manage Users',
          desc: 'Roles, account status & access',
          icon: HiOutlineUserGroup,
        },
        {
          to: '/manage-courses',
          label: 'Course Studio',
          desc: 'Manage & edit curriculum',
          icon: HiOutlineCollection,
        },
        {
          to: '/ai-grader',
          label: 'AI Grader Suite',
          desc: 'Automated essay & plagiarism tools',
          icon: HiOutlineSparkles,
          isAI: true,
        }
      );
    }
    return links;
  };

  const roleLinks = getRoleLinks();
  const workspaceLabel = isAdmin ? 'Admin' : isInstructor ? 'Studio' : 'My Learning';

  return (
    <header
      ref={navContainerRef}
      onClickCapture={handleStrictHeaderClickCapture}
      className="sticky top-0 z-40 bg-white border-b border-surface-border shadow-sm"
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-5 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-2 sm:gap-3 lg:gap-4">
          {/* Left: History Controls + Fluid Brand + Hover Explore Mega-Menu */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 lg:gap-3 flex-shrink-0">
            <Link to="/" className="flex items-center gap-2 flex-shrink-0">
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-primary-900 flex items-center justify-center text-white shadow-sm">
                <HiOutlineAcademicCap className="w-5 h-5 text-gold-300" />
              </div>
              <div className="leading-none">
                <span className="text-[clamp(0.92rem,1.3vw,1.125rem)] font-extrabold text-primary-900 tracking-tight block whitespace-nowrap">
                  SmartLearn
                </span>
                <span className="text-[clamp(0.55rem,0.68vw,0.625rem)] font-semibold uppercase tracking-[0.18em] text-primary-600 block whitespace-nowrap">
                  Academy
                </span>
              </div>
            </Link>

            {/* Persistent History Back & Forward Controls */}
            <div
              className={`inline-flex items-center rounded-lg border p-0.5 transition ${
                strictGuard?.active
                  ? 'border-amber-300 bg-amber-50/80'
                  : 'border-surface-border bg-surface-canvas'
              }`}
              role="group"
              aria-label="Page history navigation"
            >
              <button
                type="button"
                onClick={() => goBack()}
                disabled={!canGoBack && !strictGuard?.active}
                aria-label={backTarget ? `Back to ${backTarget.label}` : 'Back'}
                title={
                  strictGuard?.active
                    ? 'Locked in Exam Strict Mode (click for options)'
                    : canGoBack
                    ? `Back to ${backTarget?.label || 'previous page'}`
                    : 'No previous page'
                }
                className={`p-1.5 rounded-md transition flex items-center justify-center ${
                  strictGuard?.active
                    ? 'text-amber-700 hover:bg-amber-100 cursor-pointer'
                    : canGoBack
                    ? 'text-dark-700 hover:bg-white hover:text-primary-800 hover:shadow-xs'
                    : 'text-dark-300 cursor-not-allowed'
                }`}
              >
                <HiOutlineArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
              <span className="w-px h-3.5 bg-surface-border mx-0.5" aria-hidden="true" />
              <button
                type="button"
                onClick={() => goForward()}
                disabled={!canGoForward && !strictGuard?.active}
                aria-label={forwardTarget ? `Forward to ${forwardTarget.label}` : 'Forward'}
                title={
                  strictGuard?.active
                    ? 'Locked in Exam Strict Mode (click for options)'
                    : canGoForward
                    ? `Forward to ${forwardTarget?.label || 'next page'}`
                    : 'No forward page'
                }
                className={`p-1.5 rounded-md transition flex items-center justify-center ${
                  strictGuard?.active
                    ? 'text-amber-700 hover:bg-amber-100 cursor-pointer'
                    : canGoForward
                    ? 'text-dark-700 hover:bg-white hover:text-primary-800 hover:shadow-xs'
                    : 'text-dark-300 cursor-not-allowed'
                }`}
              >
                <HiOutlineArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
              {strictGuard?.active && (
                <button
                  type="button"
                  onClick={() => strictGuard.onAttemptExit?.({ type: 'badge' })}
                  title="Strict Exam Mode active — navigation locked"
                  className="ml-0.5 px-1.5 py-0.5 rounded-md bg-amber-200/80 hover:bg-amber-300/80 text-amber-900 inline-flex items-center gap-1 text-[10px] font-bold transition"
                >
                  <HiOutlineLockClosed className="w-3 h-3" />
                  <span className="hidden xl:inline">Strict</span>
                </button>
              )}
            </div>

            {/* Explore Mega Menu (Auto-opens on cursor hover + click) */}
            <div
              className="relative hidden md:block"
              onMouseEnter={() => handleMenuEnter('explore')}
              onMouseLeave={handleMenuLeave}
            >
              <button
                type="button"
                aria-expanded={openMenu === 'explore'}
                onClick={() => handleMenuToggle('explore')}
                className={`inline-flex items-center gap-1.5 px-2.5 lg:px-3.5 py-2 rounded-lg text-[clamp(0.76rem,0.9vw,0.875rem)] font-semibold border whitespace-nowrap transition ${
                  openMenu === 'explore'
                    ? 'bg-primary-900 text-white border-primary-900'
                    : 'bg-primary-50 text-primary-700 border-primary-200 hover:bg-primary-100'
                }`}
              >
                <span>Explore</span>
                <HiOutlineChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                    openMenu === 'explore' ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {openMenu === 'explore' && (
                <div className="absolute left-0 top-full pt-2.5 z-50">
                  <div className="w-[min(680px,90vw)] bg-white rounded-2xl border border-surface-border shadow-modal p-6 grid grid-cols-12 gap-6 animate-fade-in">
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
                          Credentials &amp; Formats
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
                </div>
              )}
            </div>
          </div>

          {/* Center: Fluid Flex Search Bar (Zero text/button overlap at any width) */}
          <div className="hidden sm:block flex-1 min-w-[160px] max-w-md relative" ref={searchRef}>
            <form
              onSubmit={handleSearchSubmit}
              className="flex items-center w-full bg-surface-canvas border border-surface-border rounded-lg p-1 pl-3 gap-1.5 focus-within:bg-white focus-within:border-primary-600 focus-within:ring-2 focus-within:ring-primary-100 transition"
            >
              <HiOutlineSearch className="w-4 h-4 text-dark-500 flex-shrink-0 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onFocus={() => searchResults.length > 0 && setSearchOpen(true)}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search courses... ( / )"
                className="flex-1 min-w-0 bg-transparent py-1 text-[clamp(0.75rem,0.9vw,0.875rem)] text-dark-900 placeholder:text-dark-500 outline-none truncate"
              />
              <button
                type="submit"
                className="flex-shrink-0 px-2.5 py-1 rounded-md bg-primary-600 hover:bg-primary-800 text-white text-[clamp(0.68rem,0.78vw,0.75rem)] font-semibold whitespace-nowrap transition"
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

          {/* Right: Compact Hover Dropdowns + Notifications + Account */}
          <div className="flex items-center gap-1 sm:gap-2 flex-shrink-0">
            <nav className="hidden lg:flex items-center gap-1">
              {/* Discover Hover Dropdown (Groups Programs, For Teams, Honor Roll, Catalog) */}
              <div
                className="relative"
                onMouseEnter={() => handleMenuEnter('discover')}
                onMouseLeave={handleMenuLeave}
              >
                <button
                  type="button"
                  aria-expanded={openMenu === 'discover'}
                  onClick={() => handleMenuToggle('discover')}
                  className={`inline-flex items-center gap-1 px-2.5 xl:px-3 py-2 rounded-lg text-[clamp(0.75rem,0.88vw,0.85rem)] font-semibold whitespace-nowrap transition ${
                    openMenu === 'discover' ||
                    location.pathname.startsWith('/programs') ||
                    location.pathname === '/enterprise' ||
                    location.pathname === '/leaderboard'
                      ? 'bg-primary-50 text-primary-700'
                      : 'text-dark-700 hover:bg-surface-sand'
                  }`}
                >
                  <span>Discover</span>
                  <HiOutlineChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      openMenu === 'discover' ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {openMenu === 'discover' && (
                  <div className="absolute right-0 top-full pt-2.5 z-50">
                    <div className="w-72 bg-white rounded-xl border border-surface-border shadow-modal p-2 animate-fade-in">
                      <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-dark-400">
                        Pathways &amp; Community
                      </p>
                      <div className="space-y-0.5">
                        {DISCOVER_ITEMS.map((item) => {
                          const IconComp = item.icon;
                          const isActive = location.pathname === item.to;
                          return (
                            <Link
                              key={item.to}
                              to={item.to}
                              className={`flex items-start gap-3 p-2.5 rounded-lg transition ${
                                isActive ? 'bg-primary-50 text-primary-800' : 'hover:bg-surface-canvas'
                              }`}
                            >
                              <IconComp className={`w-4 h-4 mt-0.5 flex-shrink-0 ${item.iconColor}`} />
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-dark-900">{item.title}</div>
                                <div className="text-[11px] text-dark-500 leading-snug">{item.desc}</div>
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Authenticated Role Workspace Hover Dropdown */}
              {isAuthenticated && roleLinks.length > 0 && (
                <div
                  className="relative"
                  onMouseEnter={() => handleMenuEnter('workspace')}
                  onMouseLeave={handleMenuLeave}
                >
                  <Link
                    to="/dashboard"
                    aria-expanded={openMenu === 'workspace'}
                    onClick={() => setOpenMenu(null)}
                    className={`inline-flex items-center gap-1.5 px-2.5 xl:px-3 py-2 rounded-lg text-[clamp(0.75rem,0.88vw,0.85rem)] font-semibold whitespace-nowrap transition ${
                      openMenu === 'workspace' ||
                      location.pathname === '/dashboard' ||
                      location.pathname.startsWith('/admin') ||
                      location.pathname.startsWith('/manage-courses') ||
                      location.pathname === '/my-courses'
                        ? 'bg-primary-50 text-primary-700'
                        : 'text-dark-700 hover:bg-surface-sand'
                    }`}
                  >
                    <HiOutlineChartBar className="w-4 h-4 text-primary-600 flex-shrink-0" />
                    <span>{workspaceLabel}</span>
                    <HiOutlineChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-200 ${
                        openMenu === 'workspace' ? 'rotate-180' : ''
                      }`}
                    />
                  </Link>

                  {openMenu === 'workspace' && (
                    <div className="absolute right-0 top-full pt-2.5 z-50">
                      <div className="w-72 bg-white rounded-xl border border-surface-border shadow-modal p-2 animate-fade-in">
                        <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-dark-400">
                          {user?.role} Workspace
                        </p>
                        <div className="space-y-0.5">
                          {roleLinks.map((link) => {
                            const IconComp = link.icon;
                            const active = location.pathname === link.to;
                            return (
                              <Link
                                key={link.to}
                                to={link.to}
                                className={`flex items-start gap-3 p-2.5 rounded-lg transition ${
                                  active
                                    ? link.isAI
                                      ? 'bg-ai-50 text-ai-700'
                                      : 'bg-primary-50 text-primary-800'
                                    : 'hover:bg-surface-canvas'
                                }`}
                              >
                                <IconComp
                                  className={`w-4 h-4 mt-0.5 flex-shrink-0 ${
                                    link.isAI ? 'text-ai-600' : 'text-primary-600'
                                  }`}
                                />
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-dark-900">{link.label}</div>
                                  <div className="text-[11px] text-dark-500 leading-snug">
                                    {link.desc}
                                  </div>
                                </div>
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </nav>

            {isAuthenticated ? (
              <div className="flex items-center gap-1.5 sm:gap-2">
                {/* Dynamic Animated Reward Points Pill — ONLY shown when student has >= 1 pt */}
                {isStudent && rewardPoints >= 1 && (
                  <Link
                    to="/rewards"
                    title={`Reward Points: ${rewardPoints.toLocaleString()} pts${
                      rewardCreditBalance > 0 ? ` • $${rewardCreditBalance.toFixed(2)} course credit` : ''
                    } — Click to open Rewards Hub`}
                    aria-label={`${rewardPoints.toLocaleString()} reward points`}
                    className={`relative inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border border-gold-300 bg-gradient-to-r from-gold-50 via-amber-50 to-gold-100 text-gold-800 hover:from-gold-100 hover:to-amber-100 shadow-sm transition-colors animate-reward-pop-in ${
                      isPointsBumping ? 'animate-reward-bump ring-2 ring-gold-300/60' : ''
                    }`}
                  >
                    <HiOutlineSparkles
                      className={`w-3.5 h-3.5 text-gold-600 flex-shrink-0 ${
                        isPointsBumping ? 'animate-spin' : ''
                      }`}
                    />
                    <span className="font-mono tabular-nums text-[clamp(0.7rem,0.82vw,0.78rem)] font-extrabold leading-none">
                      {displayPoints.toLocaleString()}
                    </span>
                    <span className="hidden xl:inline text-[10px] font-bold uppercase tracking-wide text-gold-700 leading-none">
                      pts
                    </span>
                    {pointsDelta > 0 && (
                      <span
                        key={`${rewardPoints}-${pointsDelta}`}
                        className="pointer-events-none absolute -top-2 left-1/2 px-1.5 py-0.5 rounded-full bg-gold-600 text-white font-mono text-[10px] font-extrabold shadow-md animate-reward-float whitespace-nowrap z-50"
                      >
                        +{pointsDelta.toLocaleString()}
                      </span>
                    )}
                  </Link>
                )}

                {/* Notification Bell (Hover + Click) */}
                <div
                  className="relative"
                  onMouseEnter={() => handleMenuEnter('notif')}
                  onMouseLeave={handleMenuLeave}
                >
                  <button
                    type="button"
                    onClick={() => handleMenuToggle('notif')}
                    className={`p-2 rounded-lg relative transition ${
                      openMenu === 'notif'
                        ? 'bg-surface-sand text-dark-900'
                        : 'text-dark-600 hover:text-dark-900 hover:bg-surface-sand'
                    }`}
                    title="Notifications"
                    aria-label="Notifications"
                  >
                    <HiOutlineBell className="w-5 h-5" />
                    {unreadCount > 0 && (
                      <span className="absolute top-1 right-1 w-4 h-4 bg-accent-600 text-white rounded-full text-[10px] font-bold flex items-center justify-center">
                        {unreadCount}
                      </span>
                    )}
                  </button>

                  {openMenu === 'notif' && (
                    <div className="absolute right-0 top-full pt-2.5 z-50">
                      <div className="w-80 bg-white rounded-xl shadow-modal border border-surface-border py-2 animate-fade-in">
                        <div className="px-4 py-2 border-b border-surface-border flex justify-between items-center">
                          <span className="text-xs font-bold text-dark-900">Notifications</span>
                          <button
                            type="button"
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
                                onClick={() => handleNotificationClick(n)}
                                className={`p-3 text-xs cursor-pointer hover:bg-surface-canvas ${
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
                    </div>
                  )}
                </div>

                {/* User Account Dropdown (Auto-opens on cursor hover + click) */}
                <div
                  className="relative"
                  onMouseEnter={() => handleMenuEnter('account')}
                  onMouseLeave={handleMenuLeave}
                >
                  <button
                    type="button"
                    aria-expanded={openMenu === 'account'}
                    onClick={() => handleMenuToggle('account')}
                    className={`flex items-center gap-1.5 sm:gap-2 p-1 pr-2 rounded-lg border transition whitespace-nowrap ${
                      openMenu === 'account'
                        ? 'bg-surface-canvas border-primary-300'
                        : 'border-surface-border hover:bg-surface-canvas'
                    }`}
                  >
                    <div className="w-7 h-7 rounded-md bg-primary-900 text-white flex items-center justify-center font-bold text-xs flex-shrink-0">
                      {getInitials(user?.firstName, user?.lastName)}
                    </div>
                    <span className="hidden sm:block text-[clamp(0.74rem,0.85vw,0.82rem)] font-semibold text-dark-900 max-w-[90px] truncate">
                      {user?.firstName}
                    </span>
                    <HiOutlineChevronDown
                      className={`w-3.5 h-3.5 text-dark-500 transition-transform duration-200 ${
                        openMenu === 'account' ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {openMenu === 'account' && (
                    <div className="absolute right-0 top-full pt-2.5 z-50">
                      <div className="w-64 bg-white rounded-xl shadow-modal border border-surface-border py-2 animate-fade-in">
                        <div className="px-4 py-2.5 border-b border-surface-border">
                          <p className="text-xs font-bold text-dark-900">
                            {user?.firstName} {user?.lastName}
                          </p>
                          <p className="text-[11px] text-dark-500 truncate">{user?.email}</p>
                          <span className="inline-block mt-1.5 px-2 py-0.5 rounded bg-primary-50 text-primary-700 font-bold text-[10px] uppercase tracking-wider">
                            {user?.role}
                          </span>
                        </div>

                        {isStudent && (
                          <div className="px-3 py-2.5 border-b border-surface-border bg-gradient-to-br from-gold-50/70 via-white to-amber-50/50 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-gold-700">
                                <HiOutlineGift className="w-3.5 h-3.5 text-gold-600" />
                                Rewards
                              </span>
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`font-mono tabular-nums text-xs font-extrabold transition-transform ${
                                    isPointsBumping ? 'scale-110 text-gold-700' : 'text-dark-900'
                                  }`}
                                >
                                  {displayPoints.toLocaleString()} pts
                                </span>
                                {rewardCreditBalance > 0 && (
                                  <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-secondary-50 text-secondary-700 border border-secondary-200">
                                    ${rewardCreditBalance.toFixed(2)}
                                  </span>
                                )}
                              </div>
                            </div>

                            {checkIn.enabled &&
                              (!checkIn.checkedInToday ? (
                                <button
                                  type="button"
                                  onClick={handleQuickCheckIn}
                                  disabled={claimingCheckIn}
                                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-gold-500 to-amber-500 hover:from-gold-600 hover:to-amber-600 text-white text-[11px] font-bold shadow-sm transition disabled:opacity-60"
                                >
                                  <HiOutlineSparkles className="w-3.5 h-3.5 flex-shrink-0" />
                                  <span>
                                    {claimingCheckIn
                                      ? 'Claiming...'
                                      : `Daily Check-In (+${checkIn.points} ${
                                          checkIn.points === 1 ? 'pt' : 'pts'
                                        })`}
                                  </span>
                                </button>
                              ) : (
                                <div className="w-full inline-flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg bg-secondary-50 border border-secondary-200 text-secondary-800 text-[11px] font-semibold">
                                  <span className="inline-flex items-center gap-1">
                                    <HiOutlineCheckCircle className="w-3.5 h-3.5 text-secondary-600" />
                                    Checked in today
                                  </span>
                                  {checkIn.streak > 0 && (
                                    <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-white text-secondary-700 border border-secondary-200">
                                      {checkIn.streak}d streak
                                    </span>
                                  )}
                                </div>
                              ))}
                          </div>
                        )}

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
                                <span>Enrolled &amp; Saved</span>
                              </Link>
                              <Link
                                to="/grades"
                                className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-dark-700 hover:bg-surface-canvas"
                              >
                                <HiOutlineBadgeCheck className="w-4 h-4 text-gold-500" />
                                <span>Grades &amp; Credentials</span>
                              </Link>
                              <Link
                                to="/rewards"
                                className="flex items-center justify-between gap-2.5 px-4 py-2 text-xs font-medium text-dark-700 hover:bg-surface-canvas"
                              >
                                <span className="flex items-center gap-2.5">
                                  <HiOutlineGift className="w-4 h-4 text-gold-600" />
                                  <span>Rewards &amp; Points</span>
                                </span>
                                <span
                                  className={`font-mono tabular-nums text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                                    rewardPoints >= 1
                                      ? 'bg-gold-50 text-gold-700 border-gold-200'
                                      : 'bg-surface-canvas text-dark-500 border-surface-border'
                                  }`}
                                >
                                  {displayPoints.toLocaleString()} pts
                                </span>
                              </Link>
                            </>
                          )}
                          {isInstructor && (
                            <>
                              <Link
                                to="/manage-courses"
                                className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-dark-700 hover:bg-surface-canvas"
                              >
                                <HiOutlineCollection className="w-4 h-4 text-primary-600" />
                                <span>Course Studio</span>
                              </Link>
                              <Link
                                to="/schedule"
                                className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-dark-700 hover:bg-surface-canvas"
                              >
                                <HiOutlineCalendar className="w-4 h-4 text-primary-600" />
                                <span>Lecture Schedule</span>
                              </Link>
                              <Link
                                to="/instructor/students"
                                className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-dark-700 hover:bg-surface-canvas"
                              >
                                <HiOutlineUserGroup className="w-4 h-4 text-primary-600" />
                                <span>Students &amp; Announcements</span>
                              </Link>
                              <Link
                                to="/instructor/analytics"
                                className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-dark-700 hover:bg-surface-canvas"
                              >
                                <HiOutlineChartBar className="w-4 h-4 text-indigo-600" />
                                <span>Course Analytics</span>
                              </Link>
                              <Link
                                to="/instructor/grading"
                                className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-dark-700 hover:bg-surface-canvas"
                              >
                                <HiOutlineClipboardCheck className="w-4 h-4 text-primary-600" />
                                <span>Grading Queue</span>
                              </Link>
                              <Link
                                to="/instructor/earnings"
                                className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-dark-700 hover:bg-surface-canvas"
                              >
                                <HiOutlineCurrencyDollar className="w-4 h-4 text-emerald-600" />
                                <span>Earnings &amp; Payouts</span>
                              </Link>
                              <Link
                                to="/ai-grader"
                                className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-dark-700 hover:bg-surface-canvas"
                              >
                                <HiOutlineSparkles className="w-4 h-4 text-ai-600" />
                                <span>AI Essay Grader</span>
                              </Link>
                            </>
                          )}
                          {isAdmin && (
                            <>
                              <Link
                                to="/admin"
                                className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-dark-700 hover:bg-surface-canvas"
                              >
                                <HiOutlineCog className="w-4 h-4 text-primary-600" />
                                <span>Admin Control Center</span>
                              </Link>
                              <Link
                                to="/admin?tab=analytics"
                                className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-dark-700 hover:bg-surface-canvas"
                              >
                                <HiOutlineChartBar className="w-4 h-4 text-indigo-600" />
                                <span>Platform Analytics</span>
                              </Link>
                              <Link
                                to="/schedule"
                                className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-dark-700 hover:bg-surface-canvas"
                              >
                                <HiOutlineCalendar className="w-4 h-4 text-primary-600" />
                                <span>Lecture Schedule</span>
                              </Link>
                              <Link
                                to="/admin/users"
                                className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-dark-700 hover:bg-surface-canvas"
                              >
                                <HiOutlineUserGroup className="w-4 h-4 text-primary-600" />
                                <span>Manage Users</span>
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
                            <span>Profile &amp; Security</span>
                          </Link>
                        </div>

                        <div className="border-t border-surface-border pt-1">
                          <button
                            type="button"
                            onClick={handleLogout}
                            className="w-full flex items-center gap-2.5 px-4 py-2 text-xs text-rose-700 hover:bg-rose-50 text-left font-semibold"
                          >
                            <HiOutlineLogout className="w-4 h-4" />
                            <span>Sign Out</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <Link
                  to="/login"
                  className="px-3 py-2 text-[clamp(0.74rem,0.85vw,0.82rem)] font-semibold text-dark-900 hover:bg-surface-sand rounded-lg whitespace-nowrap transition"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="px-3.5 py-2 text-[clamp(0.74rem,0.85vw,0.82rem)] font-bold text-white bg-accent-600 hover:bg-accent-700 rounded-lg shadow-sm whitespace-nowrap transition"
                >
                  Register Free
                </Link>
              </div>
            )}

            {/* Mobile Hamburger */}
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden p-2 rounded-lg text-dark-700 hover:bg-surface-sand"
              aria-label="Toggle Menu"
            >
              {mobileOpen ? <HiOutlineX className="w-6 h-6" /> : <HiOutlineMenu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden px-4 pt-3 pb-5 space-y-3 bg-white border-t border-surface-border">
          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 sm:hidden bg-surface-canvas border border-surface-border rounded-lg p-1 pl-3">
            <HiOutlineSearch className="w-4 h-4 text-dark-500 flex-shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search courses..."
              className="flex-1 min-w-0 bg-transparent py-1.5 text-sm outline-none"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-md bg-primary-600 text-white text-xs font-semibold flex-shrink-0"
            >
              Go
            </button>
          </form>

          <div className="grid grid-cols-2 gap-2">
            {DISCOVER_ITEMS.map((item) => {
              const IconComp = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-dark-900 bg-surface-canvas rounded-lg"
                >
                  <IconComp className={`w-4 h-4 flex-shrink-0 ${item.iconColor}`} />
                  <span className="truncate">{item.title}</span>
                </Link>
              );
            })}
          </div>

          {isAuthenticated && isStudent && (
            <div className="p-3 rounded-xl bg-gradient-to-r from-gold-50 to-amber-50 border border-gold-200 flex items-center justify-between gap-3">
              <Link to="/rewards" className="flex items-center gap-2 min-w-0">
                <HiOutlineGift className="w-4 h-4 text-gold-600 flex-shrink-0" />
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-dark-900 truncate">Rewards &amp; Points</p>
                  <p className="font-mono text-[10px] font-bold text-gold-700">
                    {displayPoints.toLocaleString()} pts
                    {rewardCreditBalance > 0 ? ` • $${rewardCreditBalance.toFixed(2)}` : ''}
                  </p>
                </div>
              </Link>
              {checkIn.enabled &&
                (!checkIn.checkedInToday ? (
                  <button
                    type="button"
                    onClick={handleQuickCheckIn}
                    disabled={claimingCheckIn}
                    className="px-2.5 py-1.5 rounded-lg bg-gold-600 hover:bg-gold-700 text-white text-[11px] font-bold whitespace-nowrap disabled:opacity-60"
                  >
                    {claimingCheckIn ? '...' : `Check In +${checkIn.points}`}
                  </button>
                ) : (
                  <span className="px-2.5 py-1 rounded-lg bg-secondary-50 border border-secondary-200 text-secondary-700 text-[10px] font-bold whitespace-nowrap">
                    Checked in ✓
                  </span>
                ))}
            </div>
          )}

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
                    <IconComp className={`w-4 h-4 ${link.isAI ? 'text-ai-600' : 'text-primary-600'}`} />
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
