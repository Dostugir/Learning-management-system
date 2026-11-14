/**
 * ============================================================
 * SmartLearn LMS - CourseList Page
 * ============================================================
 * 
 * Public course catalog with keyword search, category filters,
 * and sorting options.
 * 
 * @page
 */

import React, { useState, useEffect } from 'react';
import API from '../api/axios';
import CourseCard from '../components/CourseCard';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import { HiOutlineSearch, HiOutlineFilter } from 'react-icons/hi';

const categories = [
  'All',
  'Web Development',
  'Artificial Intelligence',
  'Computer Science',
  'Data Science',
  'Cyber Security',
];

const CourseList = () => {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState('newest');

  const fetchCourses = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (category && category !== 'All') params.append('category', category);
      if (sort) params.append('sort', sort);

      const { data } = await API.get(`/courses?${params.toString()}`);
      setCourses(data.courses || []);
    } catch (err) {
      console.error('Failed to retrieve course list:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCourses();
  }, [category, sort]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchCourses();
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-black text-gray-900 tracking-tight">Explore Course Catalog</h1>
        <p className="text-gray-500 text-sm mt-1">
          Browse comprehensive university courses with curriculum modules, quizzes, and integrated AI tutoring.
        </p>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm mb-8 flex flex-col md:flex-row gap-4 items-center justify-between">
        {/* Search */}
        <form onSubmit={handleSearchSubmit} className="relative w-full md:w-96">
          <HiOutlineSearch className="absolute left-3.5 top-3 w-5 h-5 text-gray-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by course title or topic..."
            className="w-full pl-10 pr-4 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none"
          />
        </form>

        <div className="flex items-center gap-3 w-full md:w-auto">
          {/* Category Dropdown */}
          <div className="flex items-center gap-2 w-full md:w-auto">
            <HiOutlineFilter className="w-5 h-5 text-gray-400 hidden sm:block" />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none bg-white w-full sm:w-auto"
            >
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Sort Dropdown */}
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="px-3 py-2 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none bg-white w-full sm:w-auto"
          >
            <option value="newest">Newest First</option>
            <option value="popular">Most Popular</option>
            <option value="rating">Highest Rated</option>
          </select>
        </div>
      </div>

      {/* Courses Display */}
      {loading ? (
        <LoadingSpinner text="Searching courses..." />
      ) : courses.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {courses.map((course) => (
            <CourseCard key={course._id} course={course} />
          ))}
        </div>
      ) : (
        <EmptyState
          title="No matching courses found"
          description="Try adjusting your keyword search or selected category filter."
          actionText="Reset Search"
          onAction={() => {
            setSearch('');
            setCategory('All');
            setSort('newest');
          }}
        />
      )}
    </div>
  );
};

export default CourseList;
