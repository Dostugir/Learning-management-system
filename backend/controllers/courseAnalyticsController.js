/**
 * ============================================================
 * SmartLearn Academy - Course Impressions, Reach & Analytics Controller
 * ============================================================
 *
 * Tracks privacy-safe course card impressions, unique audience reach,
 * course detail views, free preview plays, and checkout opens.
 * Powers the Instructor Analytics Studio (`/api/courses/instructor/analytics`).
 */

const crypto = require('crypto');
const { getPool } = require('../config/mysql');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const Order = require('../models/Order');
const Bookmark = require('../models/Bookmark');
const Review = require('../models/Review');
const CourseAnalyticsEvent = require('../models/CourseAnalyticsEvent');

const DAY_MS = 24 * 60 * 60 * 1000;
const DEDUP_MINUTES = 5;
const ALLOWED_EVENT_TYPES = new Set(['view', 'preview_play', 'checkout_open']);
const ALLOWED_SOURCES = new Set(['catalog', 'homepage', 'search', 'detail', 'program', 'other']);
const SOURCE_LABELS = {
  catalog: 'Course Catalog',
  homepage: 'Homepage',
  search: 'Search Results',
  detail: 'Direct / Detail Page',
  program: 'Programs',
  other: 'Other',
};

const round1 = (v) => Math.round((Number(v) || 0) * 10) / 10;
const round2 = (v) => Math.round((Number(v) || 0) * 100) / 100;
const utcDateKey = (date = new Date()) => new Date(date).toISOString().slice(0, 10);
const shortLabel = (isoDate) =>
  new Date(`${isoDate}T00:00:00.000Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });

const pctDelta = (current, previous) => {
  const c = Number(current || 0);
  const p = Number(previous || 0);
  if (p <= 0) return c > 0 ? 100 : 0;
  return round1(((c - p) / p) * 100);
};

const normalizeSource = (raw) => {
  const s = String(raw || 'catalog').toLowerCase().trim();
  return ALLOWED_SOURCES.has(s) ? s : 'other';
};

const resolveVisitorKey = (req, bodyVisitorId = '') => {
  if (req.user?._id) return `u:${String(req.user._id)}`;
  const cleanId = String(bodyVisitorId || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 64);
  if (cleanId.length >= 8) return `v:${cleanId}`;
  const ip = String(req.headers['x-forwarded-for'] || req.ip || 'unknown').split(',')[0].trim();
  const ua = String(req.headers['user-agent'] || '').slice(0, 120);
  return `ip:${crypto.createHash('sha256').update(`${ip}|${ua}`).digest('hex').slice(0, 24)}`;
};

const generateId = () => crypto.randomBytes(12).toString('hex');

const recordSingleCourseEvent = async ({
  pool,
  courseId,
  eventType,
  visitorKey,
  userId,
  source,
  ensureImpressionOnView = false,
}) => {
  const now = new Date();
  const eventDate = utcDateKey(now);
  const dedupSince = new Date(now.getTime() - DEDUP_MINUTES * 60 * 1000);

  // Deduplicate same visitor + course + eventType within 5 minutes
  const [recentRows] = await pool.query(
    `SELECT _id FROM course_analytics_events
     WHERE course = ? AND visitorKey = ? AND eventType = ? AND createdAt >= ?
     LIMIT 1`,
    [courseId, visitorKey, eventType, dedupSince]
  );
  if (recentRows.length > 0) return { recorded: false, newReach: false };

  // Check if this visitor ever touched this course before (Unique Reach)
  const [priorAnyRows] = await pool.query(
    `SELECT _id FROM course_analytics_events
     WHERE course = ? AND visitorKey = ?
     LIMIT 1`,
    [courseId, visitorKey]
  );
  const isNewReach = priorAnyRows.length === 0;

  let addedImpressionForDirectView = false;
  if (ensureImpressionOnView && isNewReach) {
    // Direct visit to course detail without a prior catalog impression:
    // record an impression too so CTR stays bounded at <= 100%.
    await pool.query(
      `INSERT INTO course_analytics_events (_id, course, eventType, visitorKey, \`user\`, source, eventDate)
       VALUES (?, ?, 'impression', ?, ?, ?, ?)`,
      [generateId(), courseId, visitorKey, userId || null, source, eventDate]
    );
    addedImpressionForDirectView = true;
  }

  await pool.query(
    `INSERT INTO course_analytics_events (_id, course, eventType, visitorKey, \`user\`, source, eventDate)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [generateId(), courseId, eventType, visitorKey, userId || null, source, eventDate]
  );

  // Atomic counter updates on courses table
  const sets = [];
  if (eventType === 'impression' || addedImpressionForDirectView) {
    sets.push('impressionsCount = COALESCE(impressionsCount, 0) + 1');
  }
  if (eventType === 'view') {
    sets.push('viewsCount = COALESCE(viewsCount, 0) + 1');
  }
  if (isNewReach) {
    sets.push('reachCount = COALESCE(reachCount, 0) + 1');
  }
  if (sets.length > 0) {
    await pool.query(`UPDATE courses SET ${sets.join(', ')} WHERE _id = ?`, [courseId]);
  }

  return { recorded: true, newReach: isNewReach };
};

/**
 * Batch record course card impressions (viewport-visible cards)
 * @route POST /api/courses/analytics/impressions
 * @access Public (optionalProtect)
 */
const recordImpressions = async (req, res) => {
  try {
    const rawIds = Array.isArray(req.body?.courseIds) ? req.body.courseIds : [];
    const uniqueIds = Array.from(
      new Set(rawIds.map((id) => String(id || '').trim()).filter(Boolean))
    ).slice(0, 40);

    if (uniqueIds.length === 0) {
      return res.status(200).json({ success: true, recorded: 0 });
    }

    const source = normalizeSource(req.body?.source || 'catalog');
    const visitorKey = resolveVisitorKey(req, req.body?.visitorId);
    const userId = req.user?._id ? String(req.user._id) : null;
    const isAdmin = req.user?.role === 'admin';

    if (isAdmin) {
      return res.status(200).json({ success: true, recorded: 0, skipped: 'admin' });
    }

    const pool = getPool();
    const placeholders = uniqueIds.map(() => '?').join(',');
    const [courseRows] = await pool.query(
      `SELECT _id, instructor FROM courses WHERE _id IN (${placeholders})`,
      uniqueIds
    );

    let recorded = 0;
    for (const row of courseRows) {
      // Do not inflate impressions when the course's own instructor views it
      if (userId && String(row.instructor) === userId) continue;
      // eslint-disable-next-line no-await-in-loop
      const result = await recordSingleCourseEvent({
        pool,
        courseId: row._id,
        eventType: 'impression',
        visitorKey,
        userId,
        source,
      });
      if (result.recorded) recorded += 1;
    }

    res.status(200).json({ success: true, recorded });
  } catch (error) {
    console.error('Error in recordImpressions:', error);
    res.status(500).json({ success: false, message: 'Failed to record impressions.' });
  }
};

/**
 * Record a single course interaction event (view, preview_play, checkout_open)
 * @route POST /api/courses/:id/analytics/event
 * @access Public (optionalProtect)
 */
const recordCourseEvent = async (req, res) => {
  try {
    const courseId = String(req.params.id || '').trim();
    const eventType = String(req.body?.eventType || 'view').toLowerCase().trim();
    if (!ALLOWED_EVENT_TYPES.has(eventType)) {
      return res.status(400).json({ success: false, message: 'Invalid analytics event type.' });
    }

    const userId = req.user?._id ? String(req.user._id) : null;
    if (req.user?.role === 'admin') {
      return res.status(200).json({ success: true, recorded: false, skipped: 'admin' });
    }

    const pool = getPool();
    const [courseRows] = await pool.query(
      'SELECT _id, instructor FROM courses WHERE _id = ? LIMIT 1',
      [courseId]
    );
    if (courseRows.length === 0) {
      return res.status(404).json({ success: false, message: 'Course not found.' });
    }
    if (userId && String(courseRows[0].instructor) === userId) {
      return res.status(200).json({ success: true, recorded: false, skipped: 'owner' });
    }

    const source = normalizeSource(req.body?.source || 'detail');
    const visitorKey = resolveVisitorKey(req, req.body?.visitorId);

    const result = await recordSingleCourseEvent({
      pool,
      courseId,
      eventType,
      visitorKey,
      userId,
      source,
      ensureImpressionOnView: eventType === 'view',
    });

    res.status(200).json({ success: true, recorded: result.recorded });
  } catch (error) {
    console.error('Error in recordCourseEvent:', error);
    res.status(500).json({ success: false, message: 'Failed to record course event.' });
  }
};

/**
 * Comprehensive Impressions, Reach, Funnel & Revenue analytics for Instructors
 * @route GET /api/courses/instructor/analytics?days=30&courseId=
 * @access Private (Instructor / Admin)
 */
const getInstructorCourseAnalytics = async (req, res) => {
  try {
    const rawDays = Number(req.query.days) || 30;
    const days = [7, 14, 30, 90].includes(rawDays) ? rawDays : 30;

    const courseFilter = req.user.role === 'admin' ? {} : { instructor: req.user._id };
    const allOwnedCourses = await Course.find(courseFilter).sort({ createdAt: -1 });

    const requestedCourseId = req.query.courseId ? String(req.query.courseId).trim() : '';
    let targetCourses = allOwnedCourses;
    if (requestedCourseId) {
      const match = allOwnedCourses.find((c) => String(c._id) === requestedCourseId);
      if (!match) {
        return res.status(403).json({
          success: false,
          message: 'Course not found or you do not have access to its analytics.',
        });
      }
      targetCourses = [match];
    }

    const coursesMeta = allOwnedCourses.map((c) => ({
      _id: c._id,
      title: c.title,
      category: c.category,
      status: c.status,
      price: Number(c.price || 0),
    }));

    // Build UTC day spine
    const todayUtc = new Date();
    todayUtc.setUTCHours(0, 0, 0, 0);
    const currentStart = new Date(todayUtc.getTime() - (days - 1) * DAY_MS);
    const prevStart = new Date(currentStart.getTime() - days * DAY_MS);

    const dayBuckets = new Map();
    const dailyKeys = [];
    for (let i = 0; i < days; i += 1) {
      const d = new Date(currentStart.getTime() + i * DAY_MS);
      const key = utcDateKey(d);
      dailyKeys.push(key);
      dayBuckets.set(key, {
        date: key,
        label: shortLabel(key),
        impressions: 0,
        reachSet: new Set(),
        views: 0,
        enrollments: 0,
        revenue: 0,
      });
    }

    if (targetCourses.length === 0) {
      return res.status(200).json({
        success: true,
        days,
        courses: coursesMeta,
        summary: {
          totalImpressions: 0,
          totalReach: 0,
          totalViews: 0,
          ctrPercent: 0,
          totalBookmarks: 0,
          totalPreviewPlays: 0,
          totalCheckoutOpens: 0,
          totalEnrollments: 0,
          completedEnrollments: 0,
          conversionPercent: 0,
          averageProgress: 0,
          completionRate: 0,
          grossRevenue: 0,
          netEarnings: 0,
          averageRating: 0,
          totalReviews: 0,
          periodImpressions: 0,
          periodReach: 0,
          periodViews: 0,
          periodEnrollments: 0,
          periodRevenue: 0,
          deltas: {
            impressionsDeltaPct: 0,
            reachDeltaPct: 0,
            viewsDeltaPct: 0,
            enrollmentsDeltaPct: 0,
            revenueDeltaPct: 0,
          },
        },
        dailyTrend: dailyKeys.map((k) => {
          const b = dayBuckets.get(k);
          return { date: b.date, label: b.label, impressions: 0, reach: 0, views: 0, enrollments: 0, revenue: 0 };
        }),
        sourceBreakdown: [],
        funnel: [
          { stage: 'Impressions', count: 0, percent: 0 },
          { stage: 'Unique Reach', count: 0, percent: 0 },
          { stage: 'Course Page Views', count: 0, percent: 0 },
          { stage: 'Saved / Checkout', count: 0, percent: 0 },
          { stage: 'Enrolled', count: 0, percent: 0 },
          { stage: 'Completed', count: 0, percent: 0 },
        ],
        perCourse: [],
      });
    }

    const courseIds = targetCourses.map((c) => c._id);

    const [events, enrollments, orders, bookmarks, reviews] = await Promise.all([
      CourseAnalyticsEvent.find({ course: { $in: courseIds } }),
      Enrollment.find({ course: { $in: courseIds } }),
      Order.find({ course: { $in: courseIds }, status: 'completed' }),
      Bookmark.find({ course: { $in: courseIds } }),
      Review.find({ course: { $in: courseIds } }),
    ]);

    const globalReachSet = new Set();
    const curReachSet = new Set();
    const prevReachSet = new Set();
    const sourceMap = new Map();
    const courseStatsMap = new Map();

    targetCourses.forEach((c) => {
      courseStatsMap.set(String(c._id), {
        _id: c._id,
        title: c.title,
        category: c.category,
        status: c.status,
        price: Number(c.price || 0),
        impressions: 0,
        reachSet: new Set(),
        views: 0,
        previewPlays: 0,
        checkoutOpens: 0,
        bookmarks: 0,
        enrollments: 0,
        completed: 0,
        progressSum: 0,
        activeEnrollments: 0,
        grossRevenue: 0,
        netEarnings: 0,
        reviewSum: 0,
        reviewCount: 0,
        fallbackRating: Number(c.rating || 0),
      });
    });

    let totalImpressions = 0;
    let totalViews = 0;
    let totalPreviewPlays = 0;
    let totalCheckoutOpens = 0;

    let periodImpressions = 0;
    let periodViews = 0;
    let prevImpressions = 0;
    let prevViews = 0;

    events.forEach((ev) => {
      const cid = String(ev.course);
      const cs = courseStatsMap.get(cid);
      const vKey = String(ev.visitorKey || '');
      const evDate = ev.createdAt ? new Date(ev.createdAt) : null;
      const dayKey = ev.eventDate || (evDate ? utcDateKey(evDate) : '');
      const inCurrent = evDate ? evDate >= currentStart : false;
      const inPrev = evDate ? evDate >= prevStart && evDate < currentStart : false;

      if (vKey) {
        globalReachSet.add(vKey);
        if (cs) cs.reachSet.add(vKey);
        if (inCurrent) curReachSet.add(vKey);
        if (inPrev) prevReachSet.add(vKey);
      }

      const src = normalizeSource(ev.source || 'catalog');
      if (!sourceMap.has(src)) sourceMap.set(src, { source: src, label: SOURCE_LABELS[src] || src, impressions: 0, views: 0 });
      const sb = sourceMap.get(src);

      const bucket = dayBuckets.get(dayKey);
      if (bucket && vKey) bucket.reachSet.add(vKey);

      if (ev.eventType === 'impression') {
        totalImpressions += 1;
        if (cs) cs.impressions += 1;
        sb.impressions += 1;
        if (bucket) bucket.impressions += 1;
        if (inCurrent) periodImpressions += 1;
        if (inPrev) prevImpressions += 1;
      } else if (ev.eventType === 'view') {
        totalViews += 1;
        if (cs) cs.views += 1;
        sb.views += 1;
        if (bucket) bucket.views += 1;
        if (inCurrent) periodViews += 1;
        if (inPrev) prevViews += 1;
      } else if (ev.eventType === 'preview_play') {
        totalPreviewPlays += 1;
        if (cs) cs.previewPlays += 1;
      } else if (ev.eventType === 'checkout_open') {
        totalCheckoutOpens += 1;
        if (cs) cs.checkoutOpens += 1;
      }
    });

    bookmarks.forEach((b) => {
      const cs = courseStatsMap.get(String(b.course));
      if (cs) cs.bookmarks += 1;
    });

    let totalEnrollments = 0;
    let completedEnrollments = 0;
    let progressSum = 0;
    let periodEnrollments = 0;
    let prevEnrollments = 0;

    enrollments.forEach((e) => {
      if (e.status === 'dropped') return;
      totalEnrollments += 1;
      const prog = Math.min(100, Math.max(0, Number(e.progress || 0)));
      progressSum += prog;
      if (e.status === 'completed') completedEnrollments += 1;

      const cs = courseStatsMap.get(String(e.course));
      if (cs) {
        cs.enrollments += 1;
        cs.activeEnrollments += 1;
        cs.progressSum += prog;
        if (e.status === 'completed') cs.completed += 1;
      }

      const d = e.createdAt ? new Date(e.createdAt) : null;
      if (d) {
        const key = utcDateKey(d);
        const bucket = dayBuckets.get(key);
        if (bucket) bucket.enrollments += 1;
        if (d >= currentStart) periodEnrollments += 1;
        else if (d >= prevStart && d < currentStart) prevEnrollments += 1;
      }
    });

    let grossRevenue = 0;
    let netEarnings = 0;
    let periodRevenue = 0;
    let prevRevenue = 0;

    orders.forEach((o) => {
      const gross = Number(o.amount || 0);
      const net = Number(o.instructorEarnings || 0);
      grossRevenue += gross;
      netEarnings += net;

      const cs = courseStatsMap.get(String(o.course));
      if (cs) {
        cs.grossRevenue += gross;
        cs.netEarnings += net;
      }

      const d = o.createdAt ? new Date(o.createdAt) : null;
      if (d) {
        const key = utcDateKey(d);
        const bucket = dayBuckets.get(key);
        if (bucket) bucket.revenue = round2(bucket.revenue + net);
        if (d >= currentStart) periodRevenue += net;
        else if (d >= prevStart && d < currentStart) prevRevenue += net;
      }
    });

    let totalReviewSum = 0;
    reviews.forEach((r) => {
      const rating = Number(r.rating || 0);
      totalReviewSum += rating;
      const cs = courseStatsMap.get(String(r.course));
      if (cs) {
        cs.reviewSum += rating;
        cs.reviewCount += 1;
      }
    });

    const totalReach = globalReachSet.size;
    const totalBookmarks = bookmarks.length;
    const ctrPercent = totalImpressions > 0 ? Math.min(100, round1((totalViews / totalImpressions) * 100)) : 0;
    const conversionPercent =
      totalViews > 0 ? Math.min(100, round1((totalEnrollments / totalViews) * 100)) : 0;
    const averageProgress = totalEnrollments > 0 ? Math.round(progressSum / totalEnrollments) : 0;
    const completionRate =
      totalEnrollments > 0 ? round1((completedEnrollments / totalEnrollments) * 100) : 0;
    const averageRating =
      reviews.length > 0 ? round1(totalReviewSum / reviews.length) : 0;

    const funnelBase = Math.max(1, totalImpressions, totalReach, totalViews, totalEnrollments);
    const savedOrCheckout = totalBookmarks + totalCheckoutOpens;
    const funnel = [
      { stage: 'Impressions', count: totalImpressions, percent: totalImpressions > 0 ? 100 : 0 },
      { stage: 'Unique Reach', count: totalReach, percent: totalReach > 0 ? Math.min(100, round1((totalReach / funnelBase) * 100)) : 0 },
      { stage: 'Course Page Views', count: totalViews, percent: totalViews > 0 ? Math.min(100, round1((totalViews / funnelBase) * 100)) : 0 },
      { stage: 'Saved / Checkout', count: savedOrCheckout, percent: savedOrCheckout > 0 ? Math.min(100, round1((savedOrCheckout / funnelBase) * 100)) : 0 },
      { stage: 'Enrolled', count: totalEnrollments, percent: totalEnrollments > 0 ? Math.min(100, round1((totalEnrollments / funnelBase) * 100)) : 0 },
      { stage: 'Completed', count: completedEnrollments, percent: completedEnrollments > 0 ? Math.min(100, round1((completedEnrollments / funnelBase) * 100)) : 0 },
    ];

    const perCourse = Array.from(courseStatsMap.values())
      .map((cs) => {
        const reach = cs.reachSet.size;
        return {
          _id: cs._id,
          title: cs.title,
          category: cs.category,
          status: cs.status,
          price: cs.price,
          impressions: cs.impressions,
          reach,
          views: cs.views,
          ctrPercent: cs.impressions > 0 ? Math.min(100, round1((cs.views / cs.impressions) * 100)) : 0,
          previewPlays: cs.previewPlays,
          checkoutOpens: cs.checkoutOpens,
          bookmarks: cs.bookmarks,
          enrollments: cs.enrollments,
          conversionPercent: cs.views > 0 ? Math.min(100, round1((cs.enrollments / cs.views) * 100)) : 0,
          avgProgress: cs.activeEnrollments > 0 ? Math.round(cs.progressSum / cs.activeEnrollments) : 0,
          completionRate: cs.enrollments > 0 ? round1((cs.completed / cs.enrollments) * 100) : 0,
          grossRevenue: round2(cs.grossRevenue),
          netEarnings: round2(cs.netEarnings),
          rating: cs.reviewCount > 0 ? round1(cs.reviewSum / cs.reviewCount) : round1(cs.fallbackRating),
          reviewCount: cs.reviewCount,
        };
      })
      .sort((a, b) => b.impressions + b.enrollments * 10 - (a.impressions + a.enrollments * 10));

    const dailyTrend = dailyKeys.map((k) => {
      const b = dayBuckets.get(k);
      return {
        date: b.date,
        label: b.label,
        impressions: b.impressions,
        reach: b.reachSet.size,
        views: b.views,
        enrollments: b.enrollments,
        revenue: round2(b.revenue),
      };
    });

    const sourceBreakdown = Array.from(sourceMap.values())
      .filter((s) => s.impressions > 0 || s.views > 0)
      .sort((a, b) => b.impressions + b.views - (a.impressions + a.views));

    res.status(200).json({
      success: true,
      days,
      courses: coursesMeta,
      summary: {
        totalImpressions,
        totalReach,
        totalViews,
        ctrPercent,
        totalBookmarks,
        totalPreviewPlays,
        totalCheckoutOpens,
        totalEnrollments,
        completedEnrollments,
        conversionPercent,
        averageProgress,
        completionRate,
        grossRevenue: round2(grossRevenue),
        netEarnings: round2(netEarnings),
        averageRating,
        totalReviews: reviews.length,
        periodImpressions,
        periodReach: curReachSet.size,
        periodViews,
        periodEnrollments,
        periodRevenue: round2(periodRevenue),
        deltas: {
          impressionsDeltaPct: pctDelta(periodImpressions, prevImpressions),
          reachDeltaPct: pctDelta(curReachSet.size, prevReachSet.size),
          viewsDeltaPct: pctDelta(periodViews, prevViews),
          enrollmentsDeltaPct: pctDelta(periodEnrollments, prevEnrollments),
          revenueDeltaPct: pctDelta(periodRevenue, prevRevenue),
        },
      },
      dailyTrend,
      sourceBreakdown,
      funnel,
      perCourse,
    });
  } catch (error) {
    console.error('Error in getInstructorCourseAnalytics:', error);
    res.status(500).json({ success: false, message: 'Failed to load instructor course analytics.' });
  }
};

module.exports = {
  recordImpressions,
  recordCourseEvent,
  getInstructorCourseAnalytics,
};
