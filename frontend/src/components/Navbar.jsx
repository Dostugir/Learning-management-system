/**
 * ============================================================
 * SmartLearn LMS - Top Navigation Bar
 * ============================================================
 * 
 * Sticky header with role-aware links, active state highlighting,
 * real-time notification bell dropdown, and user profile menu.
 * 
 * @component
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
  HiOutlineChat,
  HiOutlineChartBar,
  HiOutlineCog,
  HiOutlineLogout,
  HiOutlineUser,
  HiOutlinePlus,
  HiOutlineCollection,
  HiOutlineHome,
  HiOutlineUserGroup,
  HiOutlineBell,
  HiOutlineFire,
  HiOutlineCurrencyDollar,
  HiOutlineSparkles,
} from 'react-icons/hi';

const Navbar = () => {
  const { user, isAuthenticated, isAdmin, isInstructor, isStudent, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const dropdownRef = useRef(null);
  const notifRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setDropdownOpen(false);
    setNotifOpen(false);
  }, [location.pathname]);

  // Fetch unread notifications
  useEffect(() => {
    if (isAuthenticated) {
      const fetchNotifs = async () => {
        try {
          const { data } = await API.get('/notifications');
          setNotifications(data.notifications?.slice(0, 5) || []);
          setUnreadCount(data.unreadCount || 0);
        } catch (e) {}
      };
      fetchNotifs();
    }
  }, [isAuthenticated, location.pathname]);

  const handleMarkAllRead = async () => {
    try {
      await API.put('/notifications/read-all');
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch (e) {}
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const getNavLinks = () => {
    const links = [
      { to: '/', label: 'Home', icon: <HiOutlineHome className="w-4 h-4" /> },
      { to: '/courses', label: 'Courses', icon: <HiOutlineBookOpen className="w-4 h-4" /> },
      { to: '/leaderboard', label: 'Leaderboard', icon: <HiOutlineFire className="w-4 h-4" /> },
    ];

    if (isAuthenticated) {
      links.push({ to: '/dashboard', label: 'Dashboard', icon: <HiOutlineChartBar className="w-4 h-4" /> });

      if (isStudent) {
        links.push({ to: '/my-courses', label: 'My Courses', icon: <HiOutlineCollection className="w-4 h-4" /> });
        links.push({ to: '/ai-chat', label: 'AI Tutor', icon: <HiOutlineSparkles className="w-4 h-4" /> });
      }

      if (isInstructor) {
        links.push({ to: '/manage-courses', label: 'Courses', icon: <HiOutlineCollection className="w-4 h-4" /> });
        links.push({ to: '/ai-grader', label: 'AI Grader', icon: <HiOutlineSparkles className="w-4 h-4" /> });
        links.push({ to: '/instructor/earnings', label: 'Earnings', icon: <HiOutlineCurrencyDollar className="w-4 h-4" /> });
      }

      if (isAdmin) {
        links.push({ to: '/admin', label: 'Admin', icon: <HiOutlineCog className="w-4 h-4" /> });
        links.push({ to: '/admin/users', label: 'Users', icon: <HiOutlineUserGroup className="w-4 h-4" /> });
      }
    }

    return links;
  };

  const navLinks = getNavLinks();

  return (
    <nav className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-gray-100 shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-md">
              <HiOutlineAcademicCap className="w-6 h-6" />
            </div>
            <span className="text-xl font-black text-gray-900 tracking-tight">
              SmartLearn<span className="text-blue-600">.</span>
            </span>
          </Link>

          {/* Desktop Nav Links */}
          <div className="hidden lg:flex items-center gap-1">
            {navLinks.map((link) => {
              const isActive = location.pathname === link.to;
              return (
                <Link
                  key={link.to}
                  to={link.to}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition ${
                    isActive
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
                  }`}
                >
                  {link.icon}
                  <span>{link.label}</span>
                </Link>
              );
            })}
          </div>

          {/* Right Action Menu */}
          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <>
                {/* Notification Bell */}
                <div className="relative" ref={notifRef}>
                  <button
                    onClick={() => setNotifOpen(!notifOpen)}
                    className="p-2 rounded-xl text-gray-500 hover:text-gray-800 hover:bg-gray-100 relative transition"
                    title="Notifications"
                  >
                    <HiOutlineBell className="w-6 h-6" />
                    {unreadCount > 0 && (
                      <span className="absolute top-1 right-1 w-4 h-4 bg-rose-500 text-white rounded-full text-[10px] font-black flex items-center justify-center animate-pulse">
                        {unreadCount}
                      </span>
                    )}
                  </button>

                  {/* Notification Dropdown */}
                  {notifOpen && (
                    <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-2xl border border-gray-100 py-2 z-50">
                      <div className="px-4 py-2 border-b border-gray-100 flex justify-between items-center">
                        <span className="text-xs font-bold text-gray-900">Notifications</span>
                        <button
                          onClick={handleMarkAllRead}
                          className="text-[10px] text-blue-600 hover:underline font-semibold"
                        >
                          Mark all as read
                        </button>
                      </div>

                      <div className="divide-y divide-gray-50 max-h-72 overflow-y-auto">
                        {notifications.length > 0 ? (
                          notifications.map((n) => (
                            <div
                              key={n._id}
                              className={`p-3 text-xs ${
                                n.isRead ? 'bg-white' : 'bg-blue-50/50 font-medium'
                              }`}
                            >
                              <div className="font-bold text-gray-800">{n.title}</div>
                              <p className="text-gray-500 text-[11px] mt-0.5">{n.message}</p>
                            </div>
                          ))
                        ) : (
                          <div className="p-4 text-center text-xs text-gray-400">
                            No notifications right now.
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* User Dropdown */}
                <div className="relative" ref={dropdownRef}>
                  <button
                    onClick={() => setDropdownOpen(!dropdownOpen)}
                    className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-gray-100 transition"
                  >
                    <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center font-bold text-xs shadow-sm">
                      {getInitials(user?.firstName, user?.lastName)}
                    </div>
                    <span className="hidden sm:block text-xs font-bold text-gray-800">
                      {user?.firstName}
                    </span>
                  </button>

                  {dropdownOpen && (
                    <div className="absolute right-0 mt-2 w-52 bg-white rounded-2xl shadow-xl border border-gray-100 py-2 z-50">
                      <div className="px-4 py-2 border-b border-gray-100">
                        <p className="text-xs font-bold text-gray-900">{user?.firstName} {user?.lastName}</p>
                        <p className="text-[10px] text-gray-400 truncate">{user?.email}</p>
                        <span className="inline-block mt-1 px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-bold text-[9px] uppercase">
                          {user?.role}
                        </span>
                      </div>

                      <Link
                        to="/profile"
                        className="flex items-center gap-2 px-4 py-2 text-xs text-gray-700 hover:bg-gray-50"
                      >
                        <HiOutlineUser className="w-4 h-4 text-gray-400" />
                        <span>Profile & Security</span>
                      </Link>

                      <button
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2 px-4 py-2 text-xs text-rose-600 hover:bg-rose-50 text-left font-bold"
                      >
                        <HiOutlineLogout className="w-4 h-4" />
                        <span>Log Out</span>
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="px-4 py-2 text-xs font-bold text-gray-700 hover:bg-gray-100 rounded-xl transition"
                >
                  Log In
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm transition"
                >
                  Sign Up
                </Link>
              </div>
            )}

            {/* Mobile Hamburger */}
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden p-2 rounded-xl text-gray-600 hover:bg-gray-100"
            >
              {mobileOpen ? <HiOutlineX className="w-6 h-6" /> : <HiOutlineMenu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileOpen && (
        <div className="lg:hidden px-4 pt-2 pb-4 space-y-1 bg-white border-t border-gray-100">
          {navLinks.map((link) => (
            <Link
              key={link.to}
              to={link.to}
              className="flex items-center gap-2 px-3 py-2 text-sm font-bold text-gray-700 hover:bg-gray-50 rounded-xl"
            >
              {link.icon}
              <span>{link.label}</span>
            </Link>
          ))}
        </div>
      )}
    </nav>
  );
};

export default Navbar;
