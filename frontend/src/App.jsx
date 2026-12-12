/**
 * ============================================================
 * SmartLearn Academy - Root Application Component
 * ============================================================
 */

import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';

import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ProtectedRoute from './components/ProtectedRoute';

import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import CourseList from './pages/CourseList';
import CourseDetail from './pages/CourseDetail';
import Programs from './pages/Programs';
import ProgramDetail from './pages/ProgramDetail';
import Enterprise from './pages/Enterprise';
import Leaderboard from './pages/Leaderboard';
import CertificateView from './pages/CertificateView';

import Dashboard from './pages/Dashboard';
import Profile from './pages/Profile';
import MyEnrollments from './pages/MyEnrollments';
import LearningPage from './pages/LearningPage';
import TakeQuiz from './pages/TakeQuiz';
import ShurjoPayCallback from './pages/ShurjoPayCallback';
import Grades from './pages/Grades';
import Discussions from './pages/Discussions';
import AIChatbot from './pages/AIChatbot';

import CreateCourse from './pages/CreateCourse';
import EditCourse from './pages/EditCourse';
import ManageCourses from './pages/ManageCourses';
import InstructorEarnings from './pages/InstructorEarnings';
import AIAssignmentGrader from './pages/AIAssignmentGrader';

import AdminPanel from './pages/AdminPanel';
import AdminUsers from './pages/AdminUsers';
import ForgotPassword from './pages/ForgotPassword';
import Schedule from './pages/Schedule';
import InstructorGrading from './pages/InstructorGrading';
import LegalPage from './pages/legal/LegalPage';
import LegalHub from './pages/legal/LegalHub';

const App = () => {
  return (
    <div className="min-h-screen flex flex-col bg-surface-canvas text-dark-900">
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3500,
          style: {
            background: '#0B2B34',
            color: '#fff',
            borderRadius: '10px',
            fontSize: '13px',
          },
        }}
      />

      <Navbar />

      <main className="flex-1">
        <Routes>
          {/* Public Discovery Routes */}
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/reset-password/*" element={<Navigate to="/forgot-password" replace />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/courses" element={<CourseList />} />
          <Route path="/courses/:id" element={<CourseDetail />} />
          <Route path="/programs" element={<Programs />} />
          <Route path="/programs/:id" element={<ProgramDetail />} />
          <Route path="/enterprise" element={<Enterprise />} />
          <Route path="/leaderboard" element={<Leaderboard />} />
          <Route path="/certificate/:certNumber" element={<CertificateView />} />

          {/* Legal & policy pages (public) */}
          <Route path="/legal" element={<LegalHub />} />
          <Route path="/terms" element={<LegalPage slug="terms" />} />
          <Route path="/privacy" element={<LegalPage slug="privacy" />} />
          <Route path="/refund-policy" element={<LegalPage slug="refund-policy" />} />
          <Route path="/instructor-agreement" element={<LegalPage slug="instructor-agreement" />} />
          <Route path="/academic-integrity" element={<LegalPage slug="academic-integrity" />} />
          <Route path="/cookies" element={<Navigate to="/privacy#cookies" replace />} />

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
            path="/schedule"
            element={
              <ProtectedRoute>
                <Schedule />
              </ProtectedRoute>
            }
          />
          <Route
            path="/instructor/grading"
            element={
              <ProtectedRoute allowedRoles={['instructor', 'admin']}>
                <InstructorGrading />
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
            path="/payment/shurjopay/callback"
            element={
              <ProtectedRoute>
                <ShurjoPayCallback mode="callback" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/payment/shurjopay/cancel"
            element={
              <ProtectedRoute>
                <ShurjoPayCallback mode="cancel" />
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

          {/* Instructor Studio & Revenue Routes */}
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

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      <Footer />
    </div>
  );
};

export default App;
