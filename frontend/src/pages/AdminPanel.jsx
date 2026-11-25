/**
 * ============================================================
 * SmartLearn Academy - Administration Oversight Panel
 * ============================================================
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
  HiOutlineUsers,
  HiOutlineOfficeBuilding,
} from 'react-icons/hi';

const AdminPanel = () => {
  const [stats, setStats] = useState(null);
  const [popularCourses, setPopularCourses] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAdminStats = async () => {
      try {
        setLoading(true);
        const [dashRes, inqRes] = await Promise.all([
          API.get('/admin/dashboard'),
          API.get('/enterprise/inquiries'),
        ]);
        setStats(dashRes.data.stats);
        setPopularCourses(dashRes.data.popularCourses || []);
        setInquiries(inqRes.data.inquiries || []);
      } catch (err) {
        console.error('Failed to load admin stats:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchAdminStats();
  }, []);

  if (loading) return <LoadingSpinner text="Compiling platform analytics..." />;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-6 border-b border-surface-border gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-primary-700 bg-primary-50 px-2.5 py-1 rounded">
            Platform Governance
          </span>
          <h1 className="font-display text-3xl font-semibold text-dark-900 mt-2">
            Academy Overview &amp; Metrics
          </h1>
        </div>

        <Link to="/admin/users" className="btn-primary text-xs">
          <HiOutlineUsers className="w-4 h-4" />
          <span>Manage User Accounts</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard title="Total Users" value={stats?.totalUsers || 0} icon={HiOutlineUserGroup} color="teal" />
        <StatCard title="Total Courses" value={stats?.totalCourses || 0} icon={HiOutlineBookOpen} color="ai" />
        <StatCard title="Enrollments" value={stats?.totalEnrollments || 0} icon={HiOutlineAcademicCap} color="emerald" />
        <StatCard title="Assessments" value={stats?.totalAssessments || 0} icon={HiOutlineBadgeCheck} color="gold" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl p-6 border border-surface-border shadow-card text-center">
          <span className="text-xs font-bold uppercase text-primary-600">Learners</span>
          <p className="text-3xl font-mono font-extrabold text-dark-900 mt-2">
            {stats?.studentCount || 0}
          </p>
        </div>
        <div className="bg-white rounded-xl p-6 border border-surface-border shadow-card text-center">
          <span className="text-xs font-bold uppercase text-secondary-600">Faculty</span>
          <p className="text-3xl font-mono font-extrabold text-dark-900 mt-2">
            {stats?.instructorCount || 0}
          </p>
        </div>
        <div className="bg-white rounded-xl p-6 border border-surface-border shadow-card text-center">
          <span className="text-xs font-bold uppercase text-gold-600">Administrators</span>
          <p className="text-3xl font-mono font-extrabold text-dark-900 mt-2">
            {stats?.adminCount || 0}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-surface-border shadow-card p-6">
          <h3 className="text-base font-bold text-dark-900 mb-4">Top Performing Courses</h3>
          <div className="divide-y divide-surface-border">
            {popularCourses.map((c) => (
              <div key={c._id} className="py-3 flex justify-between items-center text-sm">
                <div>
                  <h4 className="font-bold text-dark-900">{c.title}</h4>
                  <span className="text-xs text-dark-500">{c.category}</span>
                </div>
                <div className="text-right font-mono">
                  <span className="font-bold text-primary-700">{c.enrollmentCount || 0} enrolled</span>
                  <span className="text-xs text-dark-500 block">★ {c.rating || 4.8}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-surface-border shadow-card p-6">
          <h3 className="text-base font-bold text-dark-900 mb-4 flex items-center gap-2">
            <HiOutlineOfficeBuilding className="w-5 h-5 text-primary-600" />
            <span>Enterprise Cohort Inquiries ({inquiries.length})</span>
          </h3>
          {inquiries.length > 0 ? (
            <div className="divide-y divide-surface-border">
              {inquiries.map((inq) => (
                <div key={inq._id} className="py-3 text-xs space-y-1">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-dark-900 text-sm">{inq.organization}</span>
                    <span className="px-2 py-0.5 rounded bg-primary-50 text-primary-700 font-bold uppercase text-[10px]">
                      {inq.teamSize}
                    </span>
                  </div>
                  <p className="text-dark-600">
                    {inq.fullName} — <span className="font-mono">{inq.workEmail}</span>
                  </p>
                  {inq.message && <p className="text-dark-500 italic">"{inq.message}"</p>}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-dark-500">No enterprise inquiries received yet.</p>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminPanel;
