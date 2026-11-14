/**
 * Sidebar.jsx — Collapsible Dashboard Sidebar
 * 
 * Purpose:
 *   Provides a vertical navigation panel used on dashboard-style pages.
 *   The sidebar collapses to icon-only mode when the user clicks the
 *   toggle button, and is hidden behind a drawer on mobile.
 * 
 * Props:
 *   None — reads the user role from AuthContext to decide which links
 *   to render.
 * 
 * Usage:
 *   <Sidebar /> — typically placed in a layout wrapper alongside the
 *   main content area.
 */

import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  HiOutlineChartBar,
  HiOutlineBookOpen,
  HiOutlineChat,
  HiOutlineAcademicCap,
  HiOutlineCollection,
  HiOutlinePlus,
  HiOutlineCog,
  HiOutlineUserGroup,
  HiOutlineClipboardList,
  HiOutlineChevronLeft,
  HiOutlineChevronRight,
  HiOutlineUser,
  HiOutlineStar,
} from 'react-icons/hi';

const Sidebar = () => {
  const { isStudent, isInstructor, isAdmin } = useAuth();
  const location = useLocation();

  /* Whether the sidebar is expanded or collapsed (icon-only) */
  const [collapsed, setCollapsed] = useState(false);

  /* ── Build menu items based on role ──────────────────────── */
  const getMenuItems = () => {
    const items = [
      { to: '/dashboard', label: 'Dashboard', icon: <HiOutlineChartBar className="w-5 h-5" /> },
    ];

    if (isStudent) {
      items.push(
        { to: '/my-courses',  label: 'My Courses',   icon: <HiOutlineCollection className="w-5 h-5" /> },
        { to: '/grades',      label: 'Grades',        icon: <HiOutlineAcademicCap className="w-5 h-5" /> },
        { to: '/ai-chat',     label: 'AI Assistant',   icon: <HiOutlineChat className="w-5 h-5" /> },
      );
    }

    if (isInstructor) {
      items.push(
        { to: '/manage-courses', label: 'Manage Courses', icon: <HiOutlineCollection className="w-5 h-5" /> },
        { to: '/create-course',  label: 'Create Course',  icon: <HiOutlinePlus className="w-5 h-5" /> },
      );
    }

    if (isAdmin) {
      items.push(
        { to: '/admin',        label: 'Admin Panel',   icon: <HiOutlineCog className="w-5 h-5" /> },
        { to: '/admin/users',  label: 'Manage Users',  icon: <HiOutlineUserGroup className="w-5 h-5" /> },
      );
    }

    // Common items at the bottom
    items.push(
      { to: '/courses',  label: 'Browse Courses', icon: <HiOutlineBookOpen className="w-5 h-5" /> },
      { to: '/profile',  label: 'Profile',        icon: <HiOutlineUser className="w-5 h-5" /> },
    );

    return items;
  };

  const menuItems = getMenuItems();

  /* ── Active link check ─────────────────────────────────── */
  const isActive = (path) => location.pathname === path;

  return (
    <aside
      className={`hidden lg:flex flex-col bg-white border-r border-gray-200 transition-all duration-300 ${
        collapsed ? 'w-20' : 'w-64'
      }`}
    >
      {/* ── Toggle button ────────────────────────────────── */}
      <div className="flex items-center justify-end px-4 py-3 border-b border-gray-100">
        <button
          onClick={() => setCollapsed(!collapsed)}
          className="p-2 rounded-lg hover:bg-gray-100 text-dark-400 transition-colors"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? (
            <HiOutlineChevronRight className="w-5 h-5" />
          ) : (
            <HiOutlineChevronLeft className="w-5 h-5" />
          )}
        </button>
      </div>

      {/* ── Menu items ───────────────────────────────────── */}
      <nav className="flex-1 py-4 space-y-1 px-3 overflow-y-auto">
        {menuItems.map((item) => (
          <Link
            key={item.to}
            to={item.to}
            title={collapsed ? item.label : undefined}
            className={`flex items-center space-x-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200
              ${isActive(item.to)
                ? 'bg-primary-50 text-primary-700 shadow-sm'
                : 'text-dark-500 hover:bg-gray-50 hover:text-dark-700'
              }
              ${collapsed ? 'justify-center' : ''}`}
          >
            <span className={`flex-shrink-0 ${isActive(item.to) ? 'text-primary-600' : ''}`}>
              {item.icon}
            </span>
            {!collapsed && <span>{item.label}</span>}
          </Link>
        ))}
      </nav>
    </aside>
  );
};

export default Sidebar;
