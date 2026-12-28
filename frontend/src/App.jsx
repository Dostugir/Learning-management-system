/**
 * ============================================================
 * SmartLearn Academy - Root Application Router & Shell
 * ============================================================
 *
 * Organizes public discovery, legal policies, authentication,
 * course catalog, classroom learning, AI tools, instructor studio,
 * and admin oversight routes wrapped by layout chrome and RBAC guards.
 */

import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';

/* ── Shared Layout & Route Guards ────────────────────────────── */
import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';
import ProtectedRoute from './components/layout/ProtectedRoute';
import GuestRoute from './components/layout/GuestRoute';

/* ── Public & Legal Pages ────────────────────────────────────── */
import Home from './pages/public/Home';
import Enterprise from './pages/public/Enterprise';
import Leaderboard from './pages/public/Leaderboard';
import CertificateView from './pages/public/CertificateView';
import LegalPage from './pages/legal/LegalPage';
import LegalHub from './pages/legal/LegalHub';

/* ── Authentication & Profile Pages ──────────────────────────── */
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import ForgotPassword from './pages/auth/ForgotPassword';
import Profile from './pages/auth/Profile';

/* ── Course Catalog & Credential Programs ────────────────────── */
import CourseList from './pages/courses/CourseList';
import CourseDetail from './pages/courses/CourseDetail';
import Programs from './pages/courses/Programs';
import ProgramDetail from './pages/courses/ProgramDetail';

/* ── Student Classroom, Assessments & Payments ───────────────── */
import Dashboard from './pages/learning/Dashboard';
import MyEnrollments from './pages/learning/MyEnrollments';
import LearningPage from './pages/learning/LearningPage';
import TakeQuiz from './pages/learning/TakeQuiz';
import ShurjoPayCallback from './pages/learning/ShurjoPayCallback';
import Grades from './pages/learning/Grades';
import RewardsHub from './pages/learning/RewardsHub';
import Discussions from './pages/learning/Discussions';
import Schedule from './pages/learning/Schedule';

/* ── AI Tutor & Evaluation Workspace ─────────────────────────── */
import AIChatbot from './pages/ai/AIChatbot';
import AIAssignmentGrader from './pages/ai/AIAssignmentGrader';

/* ── Instructor Course Studio, Grading & Payouts ─────────────── */
import CreateCourse from './pages/instructor/CreateCourse';
import EditCourse from './pages/instructor/EditCourse';
import ManageCourses from './pages/instructor/ManageCourses';
import InstructorEarnings from './pages/instructor/InstructorEarnings';
import InstructorGrading from './pages/instructor/InstructorGrading';
import InstructorStudentsHub from './pages/instructor/InstructorStudentsHub';
import InstructorAnalytics from './pages/instructor/InstructorAnalytics';

/* ── Admin Oversight & User Management ───────────────────────── */
import AdminPanel from './pages/admin/AdminPanel';
import AdminUsers from './pages/admin/AdminUsers';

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
          <Route
            path="/login"
            element={
              <GuestRoute>
                <Login />
              </GuestRoute>
            }
          />
          <Route
            path="/register"
            element={
              <GuestRoute>
                <Register />
              </GuestRoute>
            }
          />
          <Route path="/reset-password/*" element={<Navigate to="/forgot-password" replace />} />
          <Route
            path="/forgot-password"
            element={
              <GuestRoute>
                <ForgotPassword />
              </GuestRoute>
            }
          />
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
            path="/instructor/students"
            element={
              <ProtectedRoute allowedRoles={['instructor', 'admin']}>
                <InstructorStudentsHub />
              </ProtectedRoute>
            }
          />
          <Route
            path="/instructor/analytics"
            element={
              <ProtectedRoute allowedRoles={['instructor', 'admin']}>
                <InstructorAnalytics />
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
            path="/course/:courseId/assignment/:assessmentId"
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
          <Route
            path="/rewards"
            element={
              <ProtectedRoute allowedRoles={['student']}>
                <RewardsHub />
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
