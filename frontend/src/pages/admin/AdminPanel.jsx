/**
 * ============================================================
 * SmartLearn Academy - Administration Oversight & Dynamic Governance Panel
 * ============================================================
 */

import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import API from '../../api/axios';
import AIWriterButton from '../../components/common/AIWriterButton';
import StatCard from '../../components/common/StatCard';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import Modal from '../../components/common/Modal';
import AdminAIManager from '../../components/admin/AdminAIManager';
import AdminCouponManager from '../../components/admin/AdminCouponManager';
import AdminRewardsManager from '../../components/admin/AdminRewardsManager';
import AdminAnalyticsCharts from '../../components/admin/AdminAnalyticsCharts';
import {
  OperationsTab,
  PayoutsTab,
  AuditTab,
  AIUsageTab,
  SecurityTab,
  AnnouncementsTab,
  ReportsTab,
  AdvancedSettings,
  InquiryStatusSelect,
} from '../../components/admin/AdminControlTabs';
import EmailCenter from '../../components/admin/EmailCenter';
import { useAuth } from '../../context/AuthContext';
import toast from 'react-hot-toast';
import {
  HiOutlineUserGroup,
  HiOutlineBookOpen,
  HiOutlineAcademicCap,
  HiOutlineBadgeCheck,
  HiOutlineUsers,
  HiOutlineOfficeBuilding,
  HiOutlineCheckCircle,
  HiOutlineXCircle,
  HiOutlineCog,
  HiOutlineCreditCard,
  HiOutlineRefresh,
  HiOutlineShieldCheck,
  HiOutlineSparkles,
  HiOutlineCash,
  HiOutlineClipboardList,
  HiOutlineChartBar,
  HiOutlineLockClosed,
  HiOutlineSpeakerphone,
  HiOutlineDocumentDownload,
  HiOutlineViewGrid,
  HiOutlineMail,
  HiOutlineChatAlt2,
  HiOutlinePaperAirplane,
  HiOutlineTag,
  HiOutlineGift,
} from 'react-icons/hi';

const SWITCH_DEFINITIONS = [
  {
    key: 'allowCourseCreation',
    title: 'Allow Course Creation',
    desc: 'Master ON/OFF switch for instructors creating new courses.',
  },
  {
    key: 'requireAdminCourseApproval',
    title: 'Require Admin Course Acceptance',
    desc: 'Instructors must get Admin acceptance on a new course before uploading modules or publishing.',
  },
  {
    key: 'allowModuleUpload',
    title: 'Allow Module & Lesson Upload',
    desc: 'Master ON/OFF switch controlling whether instructors can upload modules/lessons to approved courses.',
  },
  {
    key: 'allowPaymentReceive',
    title: 'Allow Receiving Payments',
    desc: 'Master ON/OFF switch enabling paid Verified Track checkouts.',
  },
  {
    key: 'allowInstructorCoupons',
    title: 'Allow Instructor Course Coupons',
    desc: 'Master ON/OFF switch letting instructors create promotional coupons for their own courses.',
  },
  {
    key: 'shurjopayEnabled',
    title: 'Allow shurjoPay Online Gateway',
    desc: 'Enables real hosted shurjoPay v2 checkout (Cards, bKash, Nagad, NetBanking). Configure credentials in Payments tab.',
  },
  {
    key: 'requireAdminPaymentApproval',
    title: 'Require Manual Admin Payment Acceptance',
    desc: 'OFF by default (student payments accept automatically into Admin account, transferring 90% to Instructor and retaining 10% earning). Turn ON to hold payments pending manual acceptance.',
  },
  {
    key: 'allowStudentWithdrawals',
    title: 'Allow Student Course Withdrawals',
    desc: 'Master ON/OFF switch allowing enrolled students to request course withdrawals & refunds.',
  },
  {
    key: 'requireTwoStepWithdrawalApproval',
    title: 'Two-Step Withdrawal (Instructor -> Admin)',
    desc: 'Notifies both Instructor and Admin; requires Instructor acceptance first before Admin can allow refund back to student.',
  },
  {
    key: 'allowRegistration',
    title: 'Allow New Registrations',
    desc: 'Turn OFF to close sign-ups (existing users can still sign in).',
  },
  {
    key: 'requireEmailVerification',
    title: 'Verify Email at Sign-up',
    desc: 'New users must enter a 6-digit code emailed to them before their account is created.',
  },
  {
    key: 'allowLectureScheduling',
    title: 'Allow Lecture Scheduling',
    desc: 'Instructors can schedule live classes, premieres and office hours with reminders.',
  },
  {
    key: 'enableVideoProtection',
    title: 'Protect Lecture Videos & Restrict Recording',
    desc: 'Uses short-lived IP-bound stream links, blocks in-tab screen recorders / PiP / DevTools inspection, and refuses direct downloads.',
  },
  {
    key: 'enableVideoWatermark',
    title: 'Viewer Watermark & Anti-Tamper Guard',
    desc: 'Overlays a moving dual-contrast watermark (instructor name and website name) with tamper detection to deter screen recording.',
  },
  {
    key: 'pauseVideoOnTabSwitch',
    title: 'Blackout & Pause on Tab Switch / Capture',
    desc: 'Blacks out and pauses playback whenever focus leaves the player or a screen-capture shortcut is pressed.',
  },
  {
    key: 'maintenanceMode',
    title: 'Maintenance Mode',
    desc: 'Blocks sign-in and API use for everyone except admins; shows the maintenance message.',
    danger: true,
  },
];

const AdminPanel = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [settings, setSettings] = useState(null);
  const [courses, setCourses] = useState([]);
  const [orderSummary, setOrderSummary] = useState(null);
  const [withdrawals, setWithdrawals] = useState([]);
  const [popularCourses, setPopularCourses] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTabState] = useState(searchParams.get('tab') || 'operations');
  useEffect(() => {
    setActiveTabState(searchParams.get('tab') || 'operations');
  }, [searchParams]);
  const setActiveTab = (tab) => {
    setActiveTabState(tab);
    setSearchParams(tab === 'operations' ? {} : { tab });
  };
  const [savingSwitch, setSavingSwitch] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [spForm, setSpForm] = useState({
    shurjopayEnabled: true,
    shurjopayMode: 'sandbox',
    shurjopayCurrency: 'BDT',
    shurjopayExchangeRate: 120,
    shurjopayUsername: '',
    shurjopayPassword: '',
    shurjopayPrefix: 'SP',
    shurjopayEndpoint: '',
  });
  const [savingSp, setSavingSp] = useState(false);
  const [testingSp, setTestingSp] = useState(false);
  const [spTestResult, setSpTestResult] = useState(null);

  useEffect(() => {
    if (!settings) return;
    setSpForm({
      shurjopayEnabled: settings.shurjopayEnabled !== false,
      shurjopayMode: settings.shurjopayMode || 'sandbox',
      shurjopayCurrency: settings.shurjopayCurrency || 'BDT',
      shurjopayExchangeRate: Number(settings.shurjopayExchangeRate || 120),
      shurjopayUsername: settings.shurjopayUsername || '',
      shurjopayPassword: settings.shurjopayPassword || '',
      shurjopayPrefix: settings.shurjopayPrefix || 'SP',
      shurjopayEndpoint: settings.shurjopayEndpoint || '',
    });
  }, [settings]);

  const handleSaveShurjoPay = async (e) => {
    e.preventDefault();
    try {
      setSavingSp(true);
      const { data } = await API.put('/admin/settings', {
        shurjopayEnabled: spForm.shurjopayEnabled,
        shurjopayMode: spForm.shurjopayMode,
        shurjopayCurrency: spForm.shurjopayCurrency,
        shurjopayExchangeRate: Number(spForm.shurjopayExchangeRate || 120),
        shurjopayUsername: spForm.shurjopayUsername,
        shurjopayPassword: spForm.shurjopayPassword,
        shurjopayPrefix: spForm.shurjopayPrefix,
        shurjopayEndpoint: spForm.shurjopayEndpoint,
      });
      setSettings(data.settings);
      toast.success('shurjoPay gateway settings saved!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save shurjoPay settings.');
    } finally {
      setSavingSp(false);
    }
  };

  const handleTestShurjoPay = async () => {
    try {
      setTestingSp(true);
      setSpTestResult(null);
      const { data } = await API.post('/admin/shurjopay/test', spForm);
      setSpTestResult(data);
      toast.success(data.message || 'shurjoPay token connection verified!');
    } catch (err) {
      const errMsg = err.response?.data?.message || 'shurjoPay connection test failed.';
      setSpTestResult({ success: false, message: errMsg });
      toast.error(errMsg);
    } finally {
      setTestingSp(false);
    }
  };

  const fetchAdminData = async () => {
    try {
      setLoading(true);
      const [dashRes, setRes, crsRes, ordRes, wdRes, inqRes] = await Promise.all([
        API.get('/admin/dashboard'),
        API.get('/admin/settings'),
        API.get('/admin/courses'),
        API.get('/orders/admin/all'),
        API.get('/withdrawals/admin'),
        API.get('/enterprise/inquiries'),
      ]);
      setStats(dashRes.data.stats);
      setPopularCourses(dashRes.data.popularCourses || []);
      setSettings(setRes.data.settings || null);
      setCourses(crsRes.data.courses || []);
      setOrderSummary(ordRes.data || null);
      setWithdrawals(wdRes.data.withdrawals || []);
      setInquiries(inqRes.data.inquiries || []);
    } catch (err) {
      console.error('Failed to load admin data:', err);
      toast.error('Failed to load admin oversight data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAdminData();
  }, []);

  const handleToggleSetting = async (key) => {
    if (!settings) return;
    const nextValue = !settings[key];
    try {
      setSavingSwitch(key);
      const { data } = await API.put('/admin/settings', { [key]: nextValue });
      setSettings(data.settings);
      toast.success(`Setting updated: ${key} is now ${nextValue ? 'ON' : 'OFF'}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update setting.');
    } finally {
      setSavingSwitch(null);
    }
  };

  const handleCourseDecision = async (courseId, decision, publishImmediately = false) => {
    const note =
      decision === 'reject'
        ? window.prompt('Reason for rejecting course creation (shown to instructor):', '') || ''
        : '';
    try {
      setBusyId(courseId);
      const { data } = await API.put(`/admin/courses/${courseId}/approval`, {
        decision,
        note,
        publishImmediately,
      });
      toast.success(data.message);
      await fetchAdminData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update course approval.');
    } finally {
      setBusyId(null);
    }
  };

  const handlePaymentDecision = async (orderId, decision) => {
    const note =
      decision === 'reject'
        ? window.prompt('Optional reason for declining payment:', '') || ''
        : '';
    try {
      setBusyId(orderId);
      const { data } = await API.put(`/orders/admin/${orderId}/decision`, { decision, note });
      toast.success(data.message);
      await fetchAdminData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to decide payment.');
    } finally {
      setBusyId(null);
    }
  };

  const handleWithdrawalDecision = async (withdrawalId, decision) => {
    const note =
      decision === 'reject'
        ? window.prompt('Optional reason for declining withdrawal:', '') || ''
        : '';
    try {
      setBusyId(withdrawalId);
      const { data } = await API.put(`/withdrawals/${withdrawalId}/admin-decision`, {
        decision,
        note,
      });
      toast.success(data.message);
      await fetchAdminData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to finalize withdrawal.');
    } finally {
      setBusyId(null);
    }
  };

  const [contactModal, setContactModal] = useState({
    open: false,
    withdrawal: null,
    recipientRole: 'instructor',
    subject: '',
    message: '',
    sendEmail: true,
    sendNotification: true,
    sending: false,
  });

  const buildWithdrawalMailDraft = (w, role) => {
    const courseTitle = w.course?.title || 'Course';
    const refundAmt = Number(w.refundAmount || 0).toFixed(2);
    const instShare = (Number(w.refundAmount || 0) * 0.9).toFixed(2);
    const studentName = `${w.student?.firstName || ''} ${w.student?.lastName || ''}`.trim() || 'Student';
    const instName = `${w.instructor?.firstName || ''} ${w.instructor?.lastName || ''}`.trim() || 'Instructor';

    if (role === 'instructor') {
      return {
        subject:
          w.status === 'pending_instructor'
            ? `Action Required: Withdrawal & 90% Refund Return for "${courseTitle}"`
            : `Regarding Withdrawal Request for "${courseTitle}"`,
        message:
          w.status === 'pending_instructor'
            ? `Hello ${instName},\n\nStudent ${studentName} (${w.student?.email || ''}) requested a course withdrawal for "${courseTitle}" ($${refundAmt}).\nReason: "${w.reason}"\n\nPlease review and accept this withdrawal in your Instructor Earnings panel to return the 90% share ($${instShare}) to Admin so we can process the student refund.`
            : `Hello ${instName},\n\nFollowing up regarding the withdrawal request from ${studentName} for "${courseTitle}" ($${refundAmt}). Please let Admin know if you have any feedback.`,
      };
    }

    if (role === 'student') {
      return {
        subject: `Update on Your Withdrawal Request for "${courseTitle}"`,
        message: `Hello ${studentName},\n\nWe are reviewing your withdrawal request for "${courseTitle}" ($${refundAmt}). If you have any additional details to share, please reply to this message.`,
      };
    }

    return {
      subject: `Course Withdrawal Communication: "${courseTitle}"`,
      message: `Hello ${instName} and ${studentName},\n\nWriting from SmartLearn Administration regarding the withdrawal request for "${courseTitle}" ($${refundAmt}).`,
    };
  };

  const openWithdrawalContactModal = (w, role = 'instructor') => {
    const draft = buildWithdrawalMailDraft(w, role);
    setContactModal({
      open: true,
      withdrawal: w,
      recipientRole: role,
      subject: draft.subject,
      message: draft.message,
      sendEmail: true,
      sendNotification: true,
      sending: false,
    });
  };

  const handleSendWithdrawalContact = async (e) => {
    e.preventDefault();
    const w = contactModal.withdrawal;
    if (!w || !contactModal.message.trim()) return;
    try {
      setContactModal((p) => ({ ...p, sending: true }));
      const { data } = await API.post(`/withdrawals/${w._id}/contact`, {
        recipientRole: contactModal.recipientRole,
        subject: contactModal.subject,
        message: contactModal.message,
        sendEmail: contactModal.sendEmail,
        sendNotification: contactModal.sendNotification,
      });
      toast.success(data.message || 'Message sent!');
      setContactModal((p) => ({ ...p, open: false, sending: false }));
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send message.');
      setContactModal((p) => ({ ...p, sending: false }));
    }
  };

  if (loading) return <LoadingSpinner text="Compiling platform governance controls..." />;

  const pendingCourses = courses.filter((c) => c.approvalStatus === 'pending');
  const pendingOrders = (orderSummary?.orders || []).filter((o) => o.status === 'pending');
  const pendingAdminWithdrawals = withdrawals.filter((w) => w.status === 'pending_admin');
  const waitingInstructorWithdrawals = withdrawals.filter((w) => w.status === 'pending_instructor');
  const actionableWithdrawalCount = pendingAdminWithdrawals.length + waitingInstructorWithdrawals.length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-6 border-b border-surface-border gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-primary-700 bg-primary-50 px-2.5 py-1 rounded">
            Platform Governance &amp; Approvals
          </span>
          <h1 className="font-display text-3xl font-semibold text-dark-900 mt-2">
            Admin Control Center
          </h1>
          <p className="text-xs text-dark-500 mt-1">
            Dynamically toggle permissions ON/OFF and accept course creations, payments, and two-step student refunds.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={fetchAdminData}
            className="btn-outline text-xs py-2"
          >
            <HiOutlineRefresh className="w-4 h-4" />
            <span>Refresh</span>
          </button>
          <Link to="/admin/users" className="btn-primary text-xs">
            <HiOutlineUsers className="w-4 h-4" />
            <span>Users &amp; Instructor Permissions</span>
          </Link>
        </div>
      </div>

      {/* KPI Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard title="Total Users" value={stats?.totalUsers || 0} icon={HiOutlineUserGroup} color="teal" />
        <StatCard
          title="Pending Course Approvals"
          value={pendingCourses.length}
          icon={HiOutlineBookOpen}
          color="gold"
        />
        <StatCard
          title="Pending Payment Accepts"
          value={pendingOrders.length}
          icon={HiOutlineCreditCard}
          color="ai"
        />
        <StatCard
          title="Open Withdrawals"
          value={actionableWithdrawalCount}
          icon={HiOutlineBadgeCheck}
          color="emerald"
        />
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-surface-border pb-3">
        {[
          { id: 'operations', label: 'Operations', icon: HiOutlineViewGrid },
          { id: 'analytics', label: 'Analytics & Trends', icon: HiOutlineChartBar },
          { id: 'switches', label: 'Settings & Switches', icon: HiOutlineCog },
          {
            id: 'courses',
            label: `Course Creation Approvals (${pendingCourses.length})`,
            icon: HiOutlineBookOpen,
            badge: pendingCourses.length,
          },
          {
            id: 'payments',
            label: `Payment Acceptance (${pendingOrders.length})`,
            icon: HiOutlineCreditCard,
            badge: pendingOrders.length,
          },
          {
            id: 'withdrawals',
            label: `Withdrawals & Refunds (${actionableWithdrawalCount})`,
            icon: HiOutlineShieldCheck,
            badge: pendingAdminWithdrawals.length,
          },
          { id: 'payouts', label: 'Payouts', icon: HiOutlineCash },
          { id: 'coupons', label: 'Coupons & Discounts', icon: HiOutlineTag },
          { id: 'rewards', label: 'Reward Points', icon: HiOutlineGift },
          { id: 'ai', label: 'AI Models, Keys & Agents', icon: HiOutlineSparkles },
          { id: 'ai-usage', label: 'AI Usage', icon: HiOutlineChartBar },
          { id: 'security', label: 'Security & Video', icon: HiOutlineLockClosed },
          { id: 'audit', label: 'Audit Trail', icon: HiOutlineClipboardList },
          { id: 'announcements', label: 'Announcements', icon: HiOutlineSpeakerphone },
          { id: 'email', label: 'Email Center', icon: HiOutlineMail },
          { id: 'reports', label: 'Reports', icon: HiOutlineDocumentDownload },
          { id: 'overview', label: 'Analytics & Inquiries', icon: HiOutlineAcademicCap },
        ].map((t) => {
          const Icon = t.icon;
          const isActive = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition border ${
                isActive
                  ? 'bg-primary-900 text-white border-primary-900 shadow-sm'
                  : 'bg-white text-dark-700 border-surface-border hover:bg-surface-canvas'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
              {t.badge > 0 && !isActive && (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-bold">
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: DYNAMIC ON/OFF SYSTEM SWITCHES */}
      {activeTab === 'switches' && settings && (
        <div className="bg-white rounded-2xl border border-surface-border shadow-card p-6 space-y-5">
          <div className="flex flex-wrap justify-between items-center gap-3 pb-4 border-b border-surface-border">
            <div>
              <h2 className="text-lg font-bold text-dark-900">
                Dynamic Permission &amp; Acceptance ON/OFF System
              </h2>
              <p className="text-xs text-dark-500 mt-0.5">
                Changes take effect immediately across all Instructor, Student, and Checkout workflows. Per-instructor overrides are in{' '}
                <Link to="/admin/users" className="text-primary-700 font-bold underline">
                  Manage User Accounts
                </Link>
                .
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {SWITCH_DEFINITIONS.map((sw) => {
              const isOn = Boolean(settings[sw.key]);
              return (
                <div
                  key={sw.key}
                  className={`p-4 rounded-xl border flex items-center justify-between gap-4 transition ${
                    sw.danger
                      ? isOn
                        ? 'border-rose-300 bg-rose-50'
                        : 'border-surface-border bg-surface-canvas/50'
                      : isOn
                      ? 'border-emerald-200 bg-emerald-50/30'
                      : 'border-rose-200 bg-rose-50/30'
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-dark-900">{sw.title}</h3>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          isOn ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {isOn ? 'ON' : 'OFF'}
                      </span>
                    </div>
                    <p className="text-xs text-dark-500 mt-1">{sw.desc}</p>
                  </div>

                  <button
                    type="button"
                    disabled={savingSwitch === sw.key}
                    onClick={() => handleToggleSetting(sw.key)}
                    aria-pressed={isOn}
                    className={`relative inline-flex h-7 w-14 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none ${
                      isOn ? 'bg-emerald-600' : 'bg-gray-300'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow ring-0 transition duration-200 ${
                        isOn ? 'translate-x-7' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>

          <div className="pt-5 border-t border-surface-border">
            <h3 className="text-sm font-bold text-dark-900 mb-3">Limits & messages</h3>
            <AdvancedSettings settings={settings} onSaved={setSettings} />
          </div>
        </div>
      )}

      {activeTab === 'operations' && <OperationsTab onJump={setActiveTab} />}
      {activeTab === 'analytics' && <AdminAnalyticsCharts />}
      {activeTab === 'payouts' && <PayoutsTab />}
      {activeTab === 'coupons' && <AdminCouponManager courses={courses} />}
      {activeTab === 'rewards' && <AdminRewardsManager />}
      {activeTab === 'ai-usage' && <AIUsageTab />}
      {activeTab === 'security' && <SecurityTab />}
      {activeTab === 'audit' && <AuditTab />}
      {activeTab === 'announcements' && <AnnouncementsTab courses={courses} />}
      {activeTab === 'email' && <EmailCenter adminEmail={user?.email} />}
      {activeTab === 'reports' && <ReportsTab />}

      {/* TAB 2: COURSE CREATION APPROVAL QUEUE */}
      {activeTab === 'courses' && (
        <div className="bg-white rounded-2xl border border-surface-border shadow-card overflow-hidden">
          <div className="px-6 py-4 border-b border-surface-border">
            <h2 className="text-lg font-bold text-dark-900">
              Course Creation Approvals ({courses.length})
            </h2>
            <p className="text-xs text-dark-500">
              Instructors cannot upload modules or publish a course until Admin accepts it here (when Course Acceptance is ON).
            </p>
          </div>

          <div className="divide-y divide-surface-border">
            {courses.map((c) => (
              <div
                key={c._id}
                className="p-5 flex flex-col lg:flex-row justify-between gap-4 items-start lg:items-center"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-dark-900">{c.title}</h3>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                        c.approvalStatus === 'approved'
                          ? 'bg-emerald-100 text-emerald-800'
                          : c.approvalStatus === 'rejected'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {c.approvalStatus || 'approved'}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-surface-sand text-dark-700 text-[11px] font-semibold uppercase">
                      {c.status}
                    </span>
                  </div>
                  <p className="text-xs text-dark-600">
                    Instructor:{' '}
                    <strong>
                      {c.instructor?.firstName} {c.instructor?.lastName}
                    </strong>{' '}
                    ({c.instructor?.email}) • {c.category} •{' '}
                    <span className="font-mono font-bold">${c.price || 0}</span>
                  </p>
                  {c.approvalNote && (
                    <p className="text-xs text-rose-600 italic">Note: {c.approvalNote}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {c.approvalStatus !== 'approved' && (
                    <>
                      <button
                        type="button"
                        disabled={busyId === c._id}
                        onClick={() => handleCourseDecision(c._id, 'approve', false)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition disabled:opacity-50"
                      >
                        <HiOutlineCheckCircle className="w-4 h-4" />
                        <span>Accept (Unlock Modules)</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === c._id}
                        onClick={() => handleCourseDecision(c._id, 'approve', true)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary-700 hover:bg-primary-900 text-white text-xs font-bold transition disabled:opacity-50"
                      >
                        <span>Accept &amp; Publish</span>
                      </button>
                    </>
                  )}
                  {c.approvalStatus !== 'rejected' && (
                    <button
                      type="button"
                      disabled={busyId === c._id}
                      onClick={() => handleCourseDecision(c._id, 'reject', false)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition disabled:opacity-50"
                    >
                      <HiOutlineXCircle className="w-4 h-4" />
                      <span>Reject</span>
                    </button>
                  )}
                  <Link
                    to={`/course/${c._id}/learn`}
                    className="px-3 py-2 rounded-lg bg-primary-50 border border-primary-200 text-xs font-bold text-primary-700 hover:bg-primary-100"
                  >
                    Watch Videos
                  </Link>
                  <Link
                    to={`/edit-course/${c._id}`}
                    className="px-3 py-2 rounded-lg border border-surface-border text-xs font-bold text-dark-800 hover:bg-surface-canvas"
                  >
                    Edit All
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: PAYMENT RECEIVE & ACCEPTANCE */}
      {activeTab === 'payments' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-white rounded-xl p-4 border border-surface-border shadow-card">
              <span className="text-[11px] font-bold uppercase text-dark-500">
                Total Revenue (100%)
              </span>
              <p className="text-2xl font-mono font-extrabold text-dark-900 mt-1">
                ${Number(orderSummary?.totalRevenue ?? orderSummary?.totalVolume ?? 0).toFixed(2)}
              </p>
              <span className="text-[11px] text-dark-500">
                {orderSummary?.completedCount || 0} completed orders
              </span>
            </div>
            <div className="bg-white rounded-xl p-4 border border-emerald-200 bg-emerald-50/30 shadow-card">
              <span className="text-[11px] font-bold uppercase text-emerald-700">
                To Instructors (90%)
              </span>
              <p className="text-2xl font-mono font-extrabold text-emerald-700 mt-1">
                ${Number(orderSummary?.instructorTransferredTotal || 0).toFixed(2)}
              </p>
              <span className="text-[11px] text-emerald-700/80">Settled to instructor accounts</span>
            </div>
            <div className="bg-white rounded-xl p-4 border border-primary-200 bg-primary-50/30 shadow-card">
              <span className="text-[11px] font-bold uppercase text-primary-700">
                Admin Earning (10%)
              </span>
              <p className="text-2xl font-mono font-extrabold text-primary-700 mt-1">
                ${Number(orderSummary?.adminEarnings ?? orderSummary?.platformRevenue ?? 0).toFixed(2)}
              </p>
              <span className="text-[11px] text-primary-700/80">Net platform commission</span>
            </div>
            <div className="bg-white rounded-xl p-4 border border-surface-border shadow-card">
              <span className="text-[11px] font-bold uppercase text-dark-500">
                Admin Account Balance
              </span>
              <p className="text-2xl font-mono font-extrabold text-indigo-700 mt-1">
                ${Number(orderSummary?.adminAccount?.walletBalance || 0).toFixed(2)}
              </p>
              <span className="text-[11px] text-dark-500 truncate block">
                {orderSummary?.adminAccount?.email || 'Primary Treasury'}
              </span>
            </div>
            <div className="bg-white rounded-xl p-4 border border-surface-border shadow-card">
              <span className="text-[11px] font-bold uppercase text-dark-500">
                Pending / Refunded
              </span>
              <p className="text-lg font-mono font-extrabold text-amber-600 mt-1">
                {orderSummary?.pendingCount || 0} pending ($
                {Number(orderSummary?.pendingEscrowTotal || 0).toFixed(2)})
              </p>
              <span className="text-xs font-mono text-rose-600 font-semibold">
                Refunded: ${Number(orderSummary?.refundedVolume || 0).toFixed(2)}
              </span>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-surface-border shadow-card p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-surface-border mb-4">
              <div>
                <h2 className="text-base font-bold text-dark-900 flex items-center gap-2">
                  <HiOutlineCreditCard className="w-5 h-5 text-emerald-600" />
                  <span>shurjoPay v2 Gateway Configuration</span>
                </h2>
                <p className="text-xs text-dark-500 mt-0.5">
                  Configure Sandbox or Production merchant credentials (empty credentials use sandbox defaults <code className="font-mono">sp_sandbox</code> / prefix <code className="font-mono">SP</code> when in Sandbox mode).
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-bold text-dark-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={spForm.shurjopayEnabled}
                  onChange={(e) =>
                    setSpForm((p) => ({ ...p, shurjopayEnabled: e.target.checked }))
                  }
                  className="rounded border-surface-border text-emerald-600"
                />
                <span>Enable shurjoPay</span>
              </label>
            </div>

            <form onSubmit={handleSaveShurjoPay} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="block font-bold text-dark-600 uppercase mb-1">Mode</label>
                  <select
                    value={spForm.shurjopayMode}
                    onChange={(e) => setSpForm((p) => ({ ...p, shurjopayMode: e.target.value }))}
                    className="w-full px-3 py-2 border border-surface-border rounded-lg bg-white"
                  >
                    <option value="sandbox">Sandbox (Testing)</option>
                    <option value="production">Production (Live)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-dark-600 uppercase mb-1">Currency</label>
                  <select
                    value={spForm.shurjopayCurrency}
                    onChange={(e) =>
                      setSpForm((p) => ({ ...p, shurjopayCurrency: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-surface-border rounded-lg bg-white"
                  >
                    <option value="BDT">BDT (৳)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-dark-600 uppercase mb-1">
                    USD → BDT Rate
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="500"
                    step="0.5"
                    value={spForm.shurjopayExchangeRate}
                    onChange={(e) =>
                      setSpForm((p) => ({ ...p, shurjopayExchangeRate: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-surface-border rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-dark-600 uppercase mb-1">
                    Order Prefix
                  </label>
                  <input
                    type="text"
                    value={spForm.shurjopayPrefix}
                    onChange={(e) => setSpForm((p) => ({ ...p, shurjopayPrefix: e.target.value }))}
                    placeholder="SP"
                    className="w-full px-3 py-2 border border-surface-border rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-dark-600 uppercase mb-1">
                    Merchant Username
                  </label>
                  <input
                    type="text"
                    value={spForm.shurjopayUsername}
                    onChange={(e) =>
                      setSpForm((p) => ({ ...p, shurjopayUsername: e.target.value }))
                    }
                    placeholder={
                      spForm.shurjopayMode === 'sandbox' ? 'sp_sandbox (default)' : 'Merchant username'
                    }
                    className="w-full px-3 py-2 border border-surface-border rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-dark-600 uppercase mb-1">
                    Merchant Password
                  </label>
                  <input
                    type="password"
                    value={spForm.shurjopayPassword}
                    onChange={(e) =>
                      setSpForm((p) => ({ ...p, shurjopayPassword: e.target.value }))
                    }
                    placeholder={
                      settings?.shurjopayHasSavedPassword
                        ? 'Saved (type new value to replace)'
                        : spForm.shurjopayMode === 'sandbox'
                        ? 'Sandbox default used'
                        : 'Merchant password'
                    }
                    className="w-full px-3 py-2 border border-surface-border rounded-lg font-mono"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-bold text-dark-600 uppercase mb-1">
                    Gateway Endpoint Override (Optional)
                  </label>
                  <input
                    type="url"
                    value={spForm.shurjopayEndpoint}
                    onChange={(e) =>
                      setSpForm((p) => ({ ...p, shurjopayEndpoint: e.target.value }))
                    }
                    placeholder={
                      spForm.shurjopayMode === 'production'
                        ? 'https://engine.shurjopayment.com'
                        : 'https://sandbox.shurjopayment.com'
                    }
                    className="w-full px-3 py-2 border border-surface-border rounded-lg font-mono"
                  />
                </div>
              </div>

              {spTestResult && (
                <div
                  className={`p-3 rounded-xl border text-xs ${
                    spTestResult.success
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-rose-50 border-rose-200 text-rose-900'
                  }`}
                >
                  <strong>{spTestResult.success ? 'Token OK:' : 'Connection Error:'}</strong>{' '}
                  {spTestResult.message}
                  {spTestResult.storeId ? ` (Store ID: ${spTestResult.storeId})` : ''}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={testingSp}
                  onClick={handleTestShurjoPay}
                  className="px-4 py-2 rounded-lg border border-surface-border text-xs font-bold text-dark-800 hover:bg-surface-canvas transition disabled:opacity-50"
                >
                  {testingSp ? 'Testing Token...' : 'Test shurjoPay Connection'}
                </button>
                <button
                  type="submit"
                  disabled={savingSp}
                  className="px-5 py-2 rounded-lg bg-primary-800 hover:bg-primary-900 text-white text-xs font-bold transition disabled:opacity-50"
                >
                  {savingSp ? 'Saving...' : 'Save shurjoPay Settings'}
                </button>
              </div>
            </form>
          </div>

          <div className="bg-white rounded-2xl border border-surface-border shadow-card overflow-hidden">
            <div className="px-6 py-4 border-b border-surface-border">
              <h2 className="text-lg font-bold text-dark-900">
                Course Payment Receive Ledger &amp; Admin Acceptance
              </h2>
            </div>

            {orderSummary?.orders && orderSummary.orders.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-surface-border text-left text-xs">
                  <thead className="bg-surface-canvas text-dark-500 uppercase font-bold">
                    <tr>
                      <th className="px-5 py-3">TxID</th>
                      <th className="px-5 py-3">Student</th>
                      <th className="px-5 py-3">Course</th>
                      <th className="px-5 py-3">Instructor</th>
                      <th className="px-5 py-3">Method</th>
                      <th className="px-5 py-3">Gross / Split (90% • 10%)</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Admin Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-border">
                    {orderSummary.orders.map((ord) => (
                      <tr key={ord._id} className="hover:bg-surface-canvas/60">
                        <td className="px-5 py-3.5 font-mono text-dark-500">{ord.transactionId}</td>
                        <td className="px-5 py-3.5 font-semibold text-dark-900">
                          {ord.user?.firstName} {ord.user?.lastName}
                        </td>
                        <td className="px-5 py-3.5 font-semibold text-dark-800">{ord.course?.title}</td>
                        <td className="px-5 py-3.5 text-dark-600">
                          {ord.instructor?.firstName} {ord.instructor?.lastName}
                        </td>
                        <td className="px-5 py-3.5 uppercase font-bold text-primary-700">
                          <div>{ord.paymentMethod}</div>
                          {ord.gatewayStatus && (
                            <span className="text-[10px] font-mono text-dark-500 lowercase">
                              {ord.gatewayStatus}
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 font-mono">
                          <div className="font-bold text-dark-900">
                            ${Number(ord.amount || 0).toFixed(2)}
                          </div>
                          <div className="text-[10px] text-dark-500">
                            Inst: ${Number(ord.instructorEarnings || 0).toFixed(2)} • Admin: $
                            {Number(ord.platformFee || 0).toFixed(2)}
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              ord.status === 'completed'
                                ? 'bg-emerald-100 text-emerald-800'
                                : ord.status === 'pending'
                                ? 'bg-amber-100 text-amber-800'
                                : ord.status === 'refunded'
                                ? 'bg-indigo-100 text-indigo-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {ord.status}
                          </span>
                          {ord.settledToInstructor ? (
                            <span className="block text-[10px] text-emerald-700 font-semibold mt-0.5">
                              90% transferred
                            </span>
                          ) : ord.collectedToAdmin && ord.status === 'pending' ? (
                            <span className="block text-[10px] text-amber-700 font-semibold mt-0.5">
                              Held in Admin acct
                            </span>
                          ) : null}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          {ord.status === 'pending' &&
                          !(ord.paymentMethod === 'shurjopay' && ord.gatewayStatus === 'initiated') ? (
                            <div className="inline-flex gap-1.5">
                              <button
                                type="button"
                                disabled={busyId === ord._id}
                                onClick={() => handlePaymentDecision(ord._id, 'approve')}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition disabled:opacity-50"
                              >
                                Accept Payment
                              </button>
                              <button
                                type="button"
                                disabled={busyId === ord._id}
                                onClick={() => handlePaymentDecision(ord._id, 'reject')}
                                className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold transition disabled:opacity-50"
                              >
                                Reject
                              </button>
                            </div>
                          ) : ord.status === 'pending' ? (
                            <span className="text-amber-700 font-semibold">Awaiting Gateway</span>
                          ) : (
                            <span className="text-dark-400">Finalized</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="p-10 text-center text-xs text-dark-500">
                No payment transactions recorded yet.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: TWO-STEP STUDENT WITHDRAWAL & REFUND QUEUE */}
      {activeTab === 'withdrawals' && (
        <div className="bg-white rounded-2xl border border-surface-border shadow-card overflow-hidden">
          <div className="px-6 py-4 border-b border-surface-border">
            <h2 className="text-lg font-bold text-dark-900">
              Student Course Withdrawals &amp; Two-Stage Refund Flow ({withdrawals.length})
            </h2>
            <p className="text-xs text-dark-500">
              Flow: 1. Student requests withdrawal → 2. Instructor returns 90% share to Admin Account → 3. Admin refunds 100% back to Student Account.
            </p>
          </div>

          {withdrawals.length > 0 ? (
            <div className="divide-y divide-surface-border">
              {withdrawals.map((w) => {
                const blockedByInstructorStep =
                  settings?.requireTwoStepWithdrawalApproval && w.status === 'pending_instructor';
                const canAdminAllow =
                  w.status === 'pending_admin' ||
                  (!settings?.requireTwoStepWithdrawalApproval && w.status === 'pending_instructor');

                return (
                  <div
                    key={w._id}
                    className="p-5 flex flex-col lg:flex-row justify-between gap-4 items-start lg:items-center"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-sm text-dark-900">
                          {w.student?.firstName} {w.student?.lastName}
                        </span>
                        <span className="text-xs text-dark-400">({w.student?.email})</span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                            w.status === 'pending_instructor'
                              ? 'bg-amber-100 text-amber-800'
                              : w.status === 'pending_admin'
                              ? 'bg-blue-100 text-blue-800'
                              : w.status === 'approved'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {w.status === 'pending_instructor'
                            ? 'Step 1: Waiting Instructor 90% Return to Admin'
                            : w.status === 'pending_admin'
                            ? w.instructorReturnedToAdmin
                              ? `Step 2: $${Number(w.instructorReturnedAmount || 0).toFixed(2)} Returned to Admin — Ready to Refund Student`
                              : 'Step 2: Instructor Accepted — Ready for Admin Refund'
                            : w.status === 'approved'
                            ? 'Refunded to Student Account'
                            : w.status.replace(/_/g, ' ')}
                        </span>
                      </div>

                      <p className="text-xs text-dark-700">
                        Course: <strong>{w.course?.title}</strong> • Instructor:{' '}
                        <strong>
                          {w.instructor?.firstName} {w.instructor?.lastName}
                        </strong>
                        {w.instructor?.email && (
                          <span className="text-dark-400"> ({w.instructor.email})</span>
                        )}{' '}
                        • Student Refund:{' '}
                        <span className="font-mono font-bold text-emerald-700">
                          ${Number(w.refundAmount || 0).toFixed(2)}
                        </span>
                        {w.instructorReturnedToAdmin && (
                          <span className="ml-2 text-xs font-mono text-primary-700 font-semibold">
                            (Instructor 90% returned: ${Number(w.instructorReturnedAmount || 0).toFixed(2)})
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-dark-500">Reason: "{w.reason}"</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openWithdrawalContactModal(w, 'instructor')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary-50 hover:bg-primary-100 text-primary-800 border border-primary-200 text-xs font-bold transition"
                        title={`Message & notify ${w.instructor?.firstName || 'Instructor'}`}
                      >
                        <HiOutlineChatAlt2 className="w-4 h-4" />
                        <span>Contact Instructor</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openWithdrawalContactModal(w, 'student')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-surface-canvas text-dark-800 border border-surface-border text-xs font-bold transition"
                        title="Send an email / notification to student or instructor"
                      >
                        <HiOutlineMail className="w-4 h-4" />
                        <span>Send Mail</span>
                      </button>

                      {canAdminAllow && (
                        <button
                          type="button"
                          disabled={busyId === w._id}
                          onClick={() => handleWithdrawalDecision(w._id, 'approve')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition disabled:opacity-50"
                        >
                          <HiOutlineCheckCircle className="w-4 h-4" />
                          <span>
                            Refund ${Number(w.refundAmount || 0).toFixed(2)} to Student
                          </span>
                        </button>
                      )}
                      {blockedByInstructorStep && (
                        <span className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
                          Locked until Instructor returns 90% to Admin
                        </span>
                      )}
                      {(w.status === 'pending_instructor' || w.status === 'pending_admin') && (
                        <button
                          type="button"
                          disabled={busyId === w._id}
                          onClick={() => handleWithdrawalDecision(w._id, 'reject')}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition disabled:opacity-50"
                        >
                          <HiOutlineXCircle className="w-4 h-4" />
                          <span>Decline</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-10 text-center text-xs text-dark-500">
              No student withdrawal requests submitted yet.
            </div>
          )}
        </div>
      )}

      {/* TAB 5: AI SYSTEM, API KEYS, SKILLS & AGENTS */}
      {activeTab === 'ai' && <AdminAIManager />}

      {/* TAB 6: ANALYTICS & ENTERPRISE INQUIRIES */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-white rounded-xl p-5 border border-surface-border shadow-card text-center">
              <span className="text-xs font-bold uppercase text-dark-500">Total Revenue (100%)</span>
              <p className="text-3xl font-mono font-extrabold text-dark-900 mt-1.5">
                ${Number(orderSummary?.totalRevenue ?? orderSummary?.totalVolume ?? 0).toFixed(2)}
              </p>
            </div>
            <div className="bg-white rounded-xl p-5 border border-emerald-200 shadow-card text-center">
              <span className="text-xs font-bold uppercase text-emerald-700">Instructor Transfers (90%)</span>
              <p className="text-3xl font-mono font-extrabold text-emerald-700 mt-1.5">
                ${Number(orderSummary?.instructorTransferredTotal || 0).toFixed(2)}
              </p>
            </div>
            <div className="bg-white rounded-xl p-5 border border-primary-200 shadow-card text-center">
              <span className="text-xs font-bold uppercase text-primary-700">Admin Earning (10%)</span>
              <p className="text-3xl font-mono font-extrabold text-primary-700 mt-1.5">
                ${Number(orderSummary?.adminEarnings ?? orderSummary?.platformRevenue ?? 0).toFixed(2)}
              </p>
            </div>
            <div className="bg-white rounded-xl p-5 border border-surface-border shadow-card text-center">
              <span className="text-xs font-bold uppercase text-indigo-600">Admin Account Balance</span>
              <p className="text-3xl font-mono font-extrabold text-indigo-700 mt-1.5">
                ${Number(orderSummary?.adminAccount?.walletBalance || 0).toFixed(2)}
              </p>
            </div>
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
                      <InquiryStatusSelect inquiry={inq} onChanged={fetchAdminData} />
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
      )}

      {/* Contact Instructor / Send Mail Modal for Withdrawal Requests */}
      <Modal
        isOpen={contactModal.open}
        onClose={() => setContactModal((p) => ({ ...p, open: false }))}
        title="Send Mail & Contact Withdrawal Participant"
      >
        {contactModal.withdrawal && (
          <form onSubmit={handleSendWithdrawalContact} className="space-y-4">
            <div className="p-3 rounded-xl bg-surface-canvas border border-surface-border text-xs space-y-1">
              <div className="font-bold text-dark-900">
                {contactModal.withdrawal.course?.title}
              </div>
              <div className="text-dark-600">
                Student: {contactModal.withdrawal.student?.firstName}{' '}
                {contactModal.withdrawal.student?.lastName} (
                <span className="font-mono">{contactModal.withdrawal.student?.email}</span>)
              </div>
              <div className="text-dark-600">
                Instructor: {contactModal.withdrawal.instructor?.firstName}{' '}
                {contactModal.withdrawal.instructor?.lastName} (
                <span className="font-mono">{contactModal.withdrawal.instructor?.email}</span>)
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-dark-700 uppercase mb-1.5">
                Recipient
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'instructor', label: 'Instructor' },
                  { id: 'student', label: 'Student' },
                  { id: 'both', label: 'Both' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      const draft = buildWithdrawalMailDraft(contactModal.withdrawal, opt.id);
                      setContactModal((p) => ({
                        ...p,
                        recipientRole: opt.id,
                        subject: draft.subject,
                        message: draft.message,
                      }));
                    }}
                    className={`py-2 px-3 rounded-lg border text-xs font-bold transition ${
                      contactModal.recipientRole === opt.id
                        ? 'border-primary-600 bg-primary-50 text-primary-800'
                        : 'border-surface-border bg-white text-dark-700 hover:bg-surface-canvas'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-dark-700 uppercase mb-1">
                Subject
              </label>
              <input
                type="text"
                required
                value={contactModal.subject}
                onChange={(e) => setContactModal((p) => ({ ...p, subject: e.target.value }))}
                className="w-full px-3 py-2 border border-surface-border rounded-lg text-sm outline-none focus:border-primary-600"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="block text-xs font-bold text-dark-700 uppercase">
                  Message
                </label>
                <AIWriterButton
                  size="xs"
                  value={contactModal.message}
                  onChange={(text) => setContactModal((p) => ({ ...p, message: text }))}
                  fieldType="admin_contact_message"
                  fieldLabel="Contact Message"
                  context={{
                    subject: contactModal.subject,
                    recipientRole: contactModal.recipientRole,
                    courseTitle: contactModal.withdrawal?.course?.title,
                  }}
                />
              </div>
              <textarea
                rows={5}
                required
                value={contactModal.message}
                onChange={(e) => setContactModal((p) => ({ ...p, message: e.target.value }))}
                className="w-full px-3 py-2 border border-surface-border rounded-xl text-xs leading-relaxed outline-none focus:border-primary-600"
              />
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-dark-700">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={contactModal.sendEmail}
                  onChange={(e) => setContactModal((p) => ({ ...p, sendEmail: e.target.checked }))}
                  className="rounded border-surface-border text-primary-700"
                />
                <span>Send Email (SMTP)</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={contactModal.sendNotification}
                  onChange={(e) =>
                    setContactModal((p) => ({ ...p, sendNotification: e.target.checked }))
                  }
                  className="rounded border-surface-border text-primary-700"
                />
                <span>Send In-App Notification</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-surface-border">
              <a
                href={`mailto:${
                  contactModal.recipientRole === 'instructor'
                    ? contactModal.withdrawal.instructor?.email || ''
                    : contactModal.recipientRole === 'student'
                    ? contactModal.withdrawal.student?.email || ''
                    : [
                        contactModal.withdrawal.instructor?.email,
                        contactModal.withdrawal.student?.email,
                      ]
                        .filter(Boolean)
                        .join(',')
                }?subject=${encodeURIComponent(contactModal.subject)}&body=${encodeURIComponent(
                  contactModal.message
                )}`}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-surface-border text-xs font-bold text-dark-700 hover:bg-surface-canvas transition"
              >
                <HiOutlineMail className="w-4 h-4" />
                <span>Open Mail App</span>
              </a>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setContactModal((p) => ({ ...p, open: false }))}
                  className="btn-outline text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    contactModal.sending ||
                    (!contactModal.sendEmail && !contactModal.sendNotification)
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary-800 hover:bg-primary-900 text-white text-xs font-bold transition disabled:opacity-50"
                >
                  <HiOutlinePaperAirplane className="w-4 h-4 rotate-90" />
                  <span>{contactModal.sending ? 'Sending...' : 'Send Now'}</span>
                </button>
              </div>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};

export default AdminPanel;
