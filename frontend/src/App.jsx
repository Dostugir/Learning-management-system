/**
 * ============================================================
 * SmartLearn LMS - Root Application Component
 * ============================================================
 * 
 * Defines all client-side routing, protected route guards,
 * authentication providers, and global toast notifications.
 * 
 * @module App
 */

import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';

// Layout Components
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ProtectedRoute from './components/ProtectedRoute';

// Public Pages
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import CourseList from './pages/CourseList';
import CourseDetail from './pages/CourseDetail';
import Leaderboard from './pages/Leaderboard';
import CertificateView from './pages/CertificateView';

// Protected Student / Shared Pages
import Dashboard from './pages/Dashboard';
import Profile from './pages/Profile';
import MyEnrollments from './pages/MyEnrollments';
import LearningPage from './pages/LearningPage';
import TakeQuiz from './pages/TakeQuiz';
import Grades from './pages/Grades';
import Discussions from './pages/Discussions';
import AIChatbot from './pages/AIChatbot';

// Protected Instructor Commercial & Authoring Pages
import CreateCourse from './pages/CreateCourse';
import EditCourse from './pages/EditCourse';
import ManageCourses from './pages/ManageCourses';
import InstructorEarnings from './pages/InstructorEarnings';
import AIAssignmentGrader from './pages/AIAssignmentGrader';

// Protected Admin Pages
import AdminPanel from './pages/AdminPanel';
import AdminUsers from './pages/AdminUsers';

const App = () => {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-800">
      {/* Toast Notification Container */}
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3500,
          style: {
            background: '#1e293b',
            color: '#fff',
            borderRadius: '12px',
            fontSize: '14px',
          },
        }}
      />

      {/* Top Navigation Bar */}
      <Navbar />

      {/* Main Content Router */}
      <main className="flex-1">
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/courses" element={<CourseList />} />
          <Route path="/courses/:id" element={<CourseDetail />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="/certificate/:certNumber" element={<CertificateView />} />

          {/* Authenticated Shared Routes */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            }
          />
          <Route
            path="/ai-chat"
            element={
              <ProtectedRoute>
                <AIChatbot />
              </ProtectedRoute>
            }
          />

          {/* Student Learning Routes */}
          <Route
            path="/my-courses"
            element={
              <ProtectedRoute allowedRoles={['student']}>
                <MyEnrollments />
              </ProtectedRoute>
            }
          />
          <Route
            path="/course/:courseId/learn"
            element={
              <ProtectedRoute>
                <LearningPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/course/:courseId/quiz/:assessmentId"
            element={
              <ProtectedRoute>
                <TakeQuiz />
              </ProtectedRoute>
            }
          />
          <Route
            path="/course/:courseId/discussions"
            element={
              <ProtectedRoute>
                <Discussions />
              </ProtectedRoute>
            }
          />
          <Route
            path="/grades"
            element={
              <ProtectedRoute allowedRoles={['student']}>
                <Grades />
              </ProtectedRoute>
            }
          />

          {/* Instructor Authoring & Commercial Routes */}
          <Route
            path="/create-course"
            element={
              <ProtectedRoute allowedRoles={['instructor', 'admin']}>
                <CreateCourse />
              </ProtectedRoute>
            }
          />
          <Route
            path="/edit-course/:id"
            element={
              <ProtectedRoute allowedRoles={['instructor', 'admin']}>
                <EditCourse />
              </ProtectedRoute>
            }
          />
          <Route
            path="/manage-courses"
            element={
              <ProtectedRoute allowedRoles={['instructor', 'admin']}>
                <ManageCourses />
              </ProtectedRoute>
            }
          />
          <Route
            path="/instructor/earnings"
            element={
              <ProtectedRoute allowedRoles={['instructor', 'admin']}>
                <InstructorEarnings />
              </ProtectedRoute>
            }
          />
          <Route
            path="/ai-grader"
            element={
              <ProtectedRoute allowedRoles={['instructor', 'admin']}>
                <AIAssignmentGrader />
              </ProtectedRoute>
            }
          />

          {/* Admin Oversight Routes */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminPanel />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminUsers />
              </ProtectedRoute>
            }
          />

          {/* Catch-all route */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      {/* Footer */}
      <Footer />
    </div>
  );
};

export default App;
