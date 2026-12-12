/**
 * ============================================================
 * SmartLearn LMS - ManageCourses Page (Lecturer & Admin)
 * ============================================================
 */

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import API from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import EmptyState from '../../components/common/EmptyState';
import toast from 'react-hot-toast';
import {
  HiOutlinePlus,
  HiOutlinePencilAlt,
  HiOutlineTrash,
  HiOutlineBookOpen,
  HiOutlinePlay,
} from 'react-icons/hi';

const ManageCourses = () => {
  const { isAdmin } = useAuth();
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchCourses = async () => {
    try {
      setLoading(true);
      const endpoint = isAdmin ? '/admin/courses' : '/courses/instructor/my-courses';
      const { data } = await API.get(endpoint);
      setCourses(data.courses || []);
    } catch (err) {
      toast.error('Failed to load courses.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCourses();
  }, [isAdmin]);

  const handleDelete = async (courseId) => {
    if (!window.confirm('Are you sure you want to delete this course and all its contents?')) return;
    try {
      await API.delete(`/courses/${courseId}`);
      toast.success('Course deleted.');
      fetchCourses();
    } catch (err) {
      toast.error('Failed to delete course.');
    }
  };

  if (loading) {
    return <LoadingSpinner text="Loading courses..." />;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-wrap justify-between items-center gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-black text-gray-900">
            {isAdmin ? 'All Platform Courses (Admin Oversight)' : 'Manage Your Courses'}
          </h1>
          <p className="text-gray-500 text-sm mt-1">
            Watch raw course videos &amp; transcripts, or edit courses, modules, lessons, and quizzes
          </p>
        </div>
        <Link
          to="/create-course"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow transition"
        >
          <HiOutlinePlus className="w-4 h-4" />
          <span>New Course</span>
        </Link>
      </div>

      {courses.length > 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-left text-sm">
            <thead className="bg-gray-50/50 text-xs font-bold text-gray-500 uppercase">
              <tr>
                <th className="px-6 py-4">Course</th>
                {isAdmin && <th className="px-6 py-4">Lecturer</th>}
                <th className="px-6 py-4">Category</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Students</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {courses.map((c) => (
                <tr key={c._id} className="hover:bg-gray-50/50 transition">
                  <td className="px-6 py-4 font-bold text-gray-900 flex items-center gap-3">
                    {c.thumbnail ? (
                      <img src={c.thumbnail} alt="" className="w-10 h-10 rounded-lg object-cover" />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center font-bold">
                        {c.title[0]}
                      </div>
                    )}
                    <span className="line-clamp-1">{c.title}</span>
                  </td>
                  {isAdmin && (
                    <td className="px-6 py-4 text-xs text-gray-600">
                      {c.instructor?.firstName} {c.instructor?.lastName}
                    </td>
                  )}
                  <td className="px-6 py-4 text-gray-600">{c.category}</td>
                  <td className="px-6 py-4">
                    <div className="flex flex-wrap gap-1.5 items-center">
                      <span
                        className={`px-2.5 py-1 text-xs font-bold rounded-lg uppercase ${
                          c.status === 'published'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {c.status}
                      </span>
                      <span
                        className={`px-2.5 py-1 text-[11px] font-bold rounded-lg uppercase ${
                          c.approvalStatus === 'rejected'
                            ? 'bg-rose-100 text-rose-800'
                            : c.approvalStatus === 'pending'
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : 'bg-teal-50 text-teal-800'
                        }`}
                      >
                        {c.approvalStatus === 'pending'
                          ? 'Pending Admin'
                          : c.approvalStatus === 'rejected'
                          ? 'Rejected'
                          : 'Admin Approved'}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-gray-600 font-semibold">{c.enrollmentCount || 0}</td>
                  <td className="px-6 py-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <Link
                        to={`/course/${c._id}/learn`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-lg text-xs font-bold transition"
                        title="Watch Video & Modules"
                      >
                        <HiOutlinePlay className="w-4 h-4" />
                        <span>Watch</span>
                      </Link>
                      <Link
                        to={`/edit-course/${c._id}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg text-xs font-bold transition"
                        title="Edit Course, Modules & Videos"
                      >
                        <HiOutlinePencilAlt className="w-4 h-4" />
                        <span>Edit All</span>
                      </Link>
                      <button
                        onClick={() => handleDelete(c._id)}
                        className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg inline-block transition"
                        title="Delete Course"
                      >
                        <HiOutlineTrash className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState
          icon={HiOutlineBookOpen}
          title="No courses created yet"
          description="Create your first educational course to start teaching."
          actionText="Create Course"
          actionLink="/create-course"
        />
      )}
    </div>
  );
};

export default ManageCourses;
