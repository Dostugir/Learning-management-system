/**
 * ============================================================
 * SmartLearn LMS - CourseDetail Page
 * ============================================================
 * 
 * Displays complete course syllabus, instructor bio, modules,
 * quizzes, and commercial checkout flow for free/paid courses.
 * 
 * @page
 */

import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import API from '../api/axios';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';
import Modal from '../components/Modal';
import toast from 'react-hot-toast';
import {
  HiOutlineAcademicCap,
  HiOutlineUser,
  HiOutlineBookOpen,
  HiOutlineBadgeCheck,
  HiOutlineDocumentText,
  HiOutlineChatAlt2,
  HiOutlineSparkles,
  HiOutlineCreditCard,
  HiOutlineCheckCircle,
} from 'react-icons/hi';

const CourseDetail = () => {
  const { id } = useParams();
  const { user, isAuthenticated, isStudent } = useAuth();
  const navigate = useNavigate();

  const [course, setCourse] = useState(null);
  const [assessments, setAssessments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [activeTab, setActiveTab] = useState('curriculum');

  // Commercial Checkout Modal State
  const [checkoutModalOpen, setCheckoutModalOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('card');
  const [cardNumber, setCardNumber] = useState('4242 •••• •••• 4242');
  const [mobileNumber, setMobileNumber] = useState('01700-000000');
  const [processingPayment, setProcessingPayment] = useState(false);

  useEffect(() => {
    const fetchCourseData = async () => {
      try {
        setLoading(true);
        const { data } = await API.get(`/courses/${id}`);
        setCourse(data.course);

        // Check if student is enrolled
        if (isAuthenticated && isStudent) {
          const enrRes = await API.get('/enrollments/my-enrollments');
          const enrolled = (enrRes.data.enrollments || []).some(
            (e) => e.course?._id === data.course._id
          );
          setIsEnrolled(enrolled);
        }

        if (isAuthenticated) {
          try {
            const assessRes = await API.get(`/assessments/course/${data.course._id}`);
            setAssessments(assessRes.data.assessments || []);
          } catch (e) {
            // Unauthenticated or restricted
          }
        }
      } catch (err) {
        console.error('Error fetching course:', err);
        toast.error('Failed to load course details.');
      } finally {
        setLoading(false);
      }
    };

    fetchCourseData();
  }, [id, isAuthenticated, isStudent]);

  const handleEnrollClick = () => {
    if (!isAuthenticated) {
      navigate('/login');
      return;
    }

    if (course.price > 0) {
      setCheckoutModalOpen(true);
    } else {
      handleFreeEnrollment();
    }
  };

  const handleFreeEnrollment = async () => {
    try {
      setEnrolling(true);
      await API.post('/enrollments/enroll', { courseId: course._id });
      setIsEnrolled(true);
      toast.success('Successfully enrolled! Happy learning.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to enroll.');
    } finally {
      setEnrolling(false);
    }
  };

  const handleCompletePayment = async (e) => {
    e.preventDefault();
    try {
      setProcessingPayment(true);
      const { data } = await API.post('/orders/checkout', {
        courseId: course._id,
        paymentMethod,
      });

      setIsEnrolled(true);
      setCheckoutModalOpen(false);
      toast.success(`🎉 Payment verified! Enrolled in ${course.title}.`);
      navigate(`/course/${course._id}/learn`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Payment failed.');
    } finally {
      setProcessingPayment(false);
    }
  };

  if (loading) {
    return <LoadingSpinner text="Loading course details..." />;
  }

  if (!course) {
    return (
      <div className="text-center py-20">
        <h2 className="text-xl font-bold text-gray-800">Course not found.</h2>
        <Link to="/courses" className="text-blue-600 mt-2 inline-block">Return to Catalog</Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      {/* Course Banner */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-950 text-white py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-10 items-center">
          <div className="lg:col-span-2">
            <span className="inline-block px-3 py-1 bg-blue-500/20 text-blue-300 rounded-full text-xs font-bold uppercase tracking-wider mb-4 border border-blue-400/30">
              {course.category}
            </span>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight mb-4 leading-tight">
              {course.title}
            </h1>
            <p className="text-gray-300 text-base mb-6 leading-relaxed">
              {course.description}
            </p>

            <div className="flex flex-wrap items-center gap-6 text-sm text-gray-300">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center font-bold text-white text-xs">
                  {course.instructor?.firstName?.[0] || 'I'}
                </div>
                <span>Instructor: <strong>{course.instructor?.firstName} {course.instructor?.lastName}</strong></span>
              </div>
              <div>⭐ {course.rating || 5.0} Rating</div>
              <div>👥 {course.enrollmentCount || 0} Students</div>
            </div>
          </div>

          {/* Action Card */}
          <div className="bg-white rounded-2xl p-6 text-gray-900 shadow-2xl border border-gray-100">
            {course.thumbnail && (
              <img
                src={course.thumbnail}
                alt={course.title}
                className="w-full h-44 object-cover rounded-xl mb-6 shadow-sm"
              />
            )}

            <div className="flex items-baseline justify-between mb-4">
              <div className="text-3xl font-black text-gray-900">
                {course.price > 0 ? `$${course.price}` : 'Free'}
              </div>
              {course.price > 0 && (
                <span className="text-xs text-emerald-600 font-bold bg-emerald-50 px-2.5 py-1 rounded-md">
                  Lifetime Access + Certificate
                </span>
              )}
            </div>

            {isEnrolled ? (
              <Link
                to={`/course/${course._id}/learn`}
                className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-center block shadow-md transition"
              >
                Go to Learning Classroom →
              </Link>
            ) : (
              <button
                onClick={handleEnrollClick}
                disabled={enrolling}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold text-center shadow-md transition disabled:opacity-50"
              >
                {enrolling
                  ? 'Enrolling...'
                  : course.price > 0
                  ? `Enroll Now for $${course.price}`
                  : 'Enroll Free'}
              </button>
            )}

            {isEnrolled && (
              <Link
                to="/ai-chat"
                className="w-full mt-3 py-2.5 rounded-xl border border-blue-200 text-blue-700 font-semibold text-xs text-center flex items-center justify-center gap-2 hover:bg-blue-50 transition"
              >
                <HiOutlineSparkles className="w-4 h-4 text-amber-500" />
                Ask AI Tutor about this course
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Tabs & Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-10">
        <div className="flex border-b border-gray-200 mb-8 gap-8">
          <button
            onClick={() => setActiveTab('curriculum')}
            className={`pb-4 text-sm font-bold border-b-2 transition ${
              activeTab === 'curriculum'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            Curriculum ({course.modules?.length || 0} Modules)
          </button>
          <button
            onClick={() => setActiveTab('assessments')}
            className={`pb-4 text-sm font-bold border-b-2 transition ${
              activeTab === 'assessments'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            Assessments & Quizzes ({assessments.length})
          </button>
          <button
            onClick={() => setActiveTab('instructor')}
            className={`pb-4 text-sm font-bold border-b-2 transition ${
              activeTab === 'instructor'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            Instructor Information
          </button>
        </div>

        {/* Tab 1: Curriculum */}
        {activeTab === 'curriculum' && (
          <div className="space-y-6">
            {course.modules && course.modules.length > 0 ? (
              course.modules.map((mod, modIdx) => (
                <div key={mod._id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="text-lg font-bold text-gray-900">
                      Module {modIdx + 1}: {mod.title}
                    </h3>
                    <span className="text-xs font-semibold px-2.5 py-1 bg-gray-100 text-gray-600 rounded-lg">
                      {mod.lessons?.length || 0} Lessons
                    </span>
                  </div>
                  {mod.description && <p className="text-sm text-gray-500 mb-4">{mod.description}</p>}

                  <div className="divide-y divide-gray-100 border-t border-gray-100 pt-2">
                    {mod.lessons?.map((les, lesIdx) => (
                      <div key={les._id} className="py-3 flex items-center justify-between text-sm">
                        <div className="flex items-center gap-3">
                          <span className="w-6 h-6 rounded-full bg-blue-50 text-blue-600 text-xs flex items-center justify-center font-bold">
                            {lesIdx + 1}
                          </span>
                          <span className="font-medium text-gray-800">{les.title}</span>
                          <span className="text-xs uppercase px-2 py-0.5 rounded bg-gray-100 text-gray-500">
                            {les.contentType}
                          </span>
                        </div>
                        <span className="text-xs text-gray-400">{les.duration || 10} mins</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            ) : (
              <div className="bg-white rounded-2xl p-8 text-center text-gray-500 border border-gray-100">
                No syllabus modules published for this course yet.
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Assessments */}
        {activeTab === 'assessments' && (
          <div className="space-y-4">
            {assessments.length > 0 ? (
              assessments.map((a) => (
                <div key={a._id} className="bg-white rounded-2xl border border-gray-100 p-6 flex justify-between items-center shadow-sm">
                  <div>
                    <span className="text-xs font-bold uppercase px-2.5 py-1 rounded-md bg-purple-100 text-purple-700 mr-2">
                      {a.type}
                    </span>
                    <h4 className="text-base font-bold text-gray-800 mt-2">{a.title}</h4>
                    <p className="text-xs text-gray-500 mt-1">
                      Marks: {a.totalMarks} | Duration: {a.duration} mins | Passing: {a.passingMarks}
                    </p>
                  </div>
                  {isEnrolled ? (
                    <Link
                      to={`/course/${course._id}/quiz/${a._id}`}
                      className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs transition"
                    >
                      Attempt Quiz →
                    </Link>
                  ) : (
                    <span className="text-xs text-gray-400 font-medium">Enroll to attempt</span>
                  )}
                </div>
              ))
            ) : (
              <div className="bg-white rounded-2xl p-8 text-center text-gray-500 border border-gray-100">
                No quizzes or assessments created for this course yet.
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Instructor */}
        {activeTab === 'instructor' && (
          <div className="bg-white rounded-2xl border border-gray-100 p-8 shadow-sm">
            <div className="flex items-center gap-4 mb-4">
              <div className="w-16 h-16 rounded-2xl bg-blue-600 text-white flex items-center justify-center font-black text-2xl">
                {course.instructor?.firstName?.[0]}
              </div>
              <div>
                <h3 className="text-xl font-bold text-gray-900">
                  {course.instructor?.firstName} {course.instructor?.lastName}
                </h3>
                <p className="text-xs text-blue-600 font-semibold">{course.instructor?.email}</p>
              </div>
            </div>
            <p className="text-sm text-gray-600 leading-relaxed">
              {course.instructor?.bio || 'Certified course educator on SmartLearn platform.'}
            </p>
          </div>
        )}
      </div>

      {/* Commercial Checkout Modal */}
      <Modal
        isOpen={checkoutModalOpen}
        onClose={() => setCheckoutModalOpen(false)}
        title="🛒 Course Checkout & Enrollment"
      >
        <form onSubmit={handleCompletePayment} className="space-y-4">
          <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100">
            <div className="flex justify-between items-center text-sm font-bold text-gray-900">
              <span>{course.title}</span>
              <span className="text-lg text-blue-600 font-black">${course.price}</span>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              Includes full curriculum access, interactive quizzes, and verifiable certification.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase mb-2">
              Select Payment Gateway
            </label>
            <div className="grid grid-cols-4 gap-2">
              {[
                { id: 'card', name: 'Card' },
                { id: 'bkash', name: 'bKash' },
                { id: 'nagad', name: 'Nagad' },
                { id: 'stripe', name: 'Stripe' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPaymentMethod(m.id)}
                  className={`py-2 text-xs font-bold rounded-xl border transition ${
                    paymentMethod === m.id
                      ? 'border-blue-600 bg-blue-50 text-blue-700 shadow-sm'
                      : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {m.name}
                </button>
              ))}
            </div>
          </div>

          {paymentMethod === 'card' || paymentMethod === 'stripe' ? (
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Card Details (Simulation)
              </label>
              <input
                type="text"
                value={cardNumber}
                onChange={(e) => setCardNumber(e.target.value)}
                className="w-full px-3 py-2 border rounded-xl text-sm outline-none font-mono"
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                {paymentMethod.toUpperCase()} Wallet Number
              </label>
              <input
                type="text"
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
                className="w-full px-3 py-2 border rounded-xl text-sm outline-none font-mono"
              />
            </div>
          )}

          <div className="pt-2">
            <button
              type="submit"
              disabled={processingPayment}
              className="w-full py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold rounded-xl text-xs shadow-md transition disabled:opacity-50"
            >
              {processingPayment ? 'Processing Transaction...' : `Pay $${course.price} & Unlock Course →`}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default CourseDetail;
