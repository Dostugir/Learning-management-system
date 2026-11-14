/**
 * ============================================================
 * SmartLearn LMS - AdminPanel Page
 * ============================================================
 * 
 * System-wide administrator cockpit with KPI cards, popular course
 * lists, and direct links to user management.
 * 
 * @page
 */

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import API from '../api/axios';
import StatCard from '../components/StatCard';
import LoadingSpinner from '../components/LoadingSpinner';
import {
  HiOutlineUserGroup,
  HiOutlineBookOpen,
  HiOutlineAcademicCap,
  HiOutlineBadgeCheck,
  HiOutlineDocumentText,
  HiOutlineUsers,
} from 'react-icons/hi';

const AdminPanel = () => {
  const [stats, setStats] = useState(null);
  const [popularCourses, setPopularCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAdminStats = async () => {
      try {
        setLoading(true);
        const { data } = await API.get('/admin/dashboard');
        setStats(data.stats);
        setPopularCourses(data.popularCourses || []);
      } catch (err) {
        console.error('Failed to load admin stats:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchAdminStats();
  }, []);

  if (loading) {
    return <LoadingSpinner text="Compiling administrative analytics..." />;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-6 border-b border-gray-200 gap-4 mb-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-purple-600 bg-purple-50 px-2.5 py-1 rounded-md">
            Administration
          </span>
          <h1 className="text-3xl font-black text-gray-900 mt-2">Platform Overview & Metrics</h1>
        </div>

        <Link
          to="/admin/users"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow transition"
        >
          <HiOutlineUsers className="w-4 h-4" />
          <span>Manage User Accounts</span>
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
        <StatCard
          title="Total Users"
          value={stats?.totalUsers || 0}
          icon={HiOutlineUserGroup}
          color="blue"
        />
        <StatCard
          title="Total Courses"
          value={stats?.totalCourses || 0}
          icon={HiOutlineBookOpen}
          color="indigo"
        />
        <StatCard
          title="Total Enrollments"
          value={stats?.totalEnrollments || 0}
          icon={HiOutlineAcademicCap}
          color="emerald"
        />
        <StatCard
          title="Quizzes & Exams"
          value={stats?.totalAssessments || 0}
          icon={HiOutlineBadgeCheck}
          color="amber"
        />
      </div>

      {/* Users Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
        <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm text-center">
          <span className="text-xs font-bold uppercase text-blue-600">Students</span>
          <p className="text-3xl font-black text-gray-900 mt-2">{stats?.studentCount || 0}</p>
        </div>
        <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm text-center">
          <span className="text-xs font-bold uppercase text-emerald-600">Instructors</span>
          <p className="text-3xl font-black text-gray-900 mt-2">{stats?.instructorCount || 0}</p>
        </div>
        <div className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm text-center">
          <span className="text-xs font-bold uppercase text-purple-600">Administrators</span>
          <p className="text-3xl font-black text-gray-900 mt-2">{stats?.adminCount || 0}</p>
        </div>
      </div>

      {/* Popular Courses */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
        <h3 className="text-lg font-bold text-gray-900 mb-4">Top Performing Courses</h3>
        <div className="divide-y divide-gray-100">
          {popularCourses.map((c) => (
            <div key={c._id} className="py-3 flex justify-between items-center text-sm">
              <div>
                <h4 className="font-bold text-gray-800">{c.title}</h4>
                <span className="text-xs text-gray-400">{c.category}</span>
              </div>
              <div className="text-right">
                <span className="font-bold text-blue-600">{c.enrollmentCount || 0} enrolled</span>
                <span className="text-xs text-gray-400 block">⭐ {c.rating || 5.0}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default AdminPanel;
