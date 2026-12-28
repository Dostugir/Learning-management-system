/**
 * ============================================================
 * SmartLearn LMS - Assignment-Gated Module Unlock Helper
 * ============================================================
 *
 * Computes sequential module lock states for students:
 *  - Only published `assignment` assessments with `unlocksNextModule = true`
 *    and a valid `afterModule` act as unlock gates.
 *  - A gate is satisfied when the student has submitted it (`submitted` or `graded`).
 *    If an instructor returns it (`returned`), it becomes unsatisfied until resubmitted.
 *  - Managers (course instructor / admin) always see every module unlocked.
 */

const Module = require('../models/Module');
const Assessment = require('../models/Assessment');
const Submission = require('../models/Submission');
const Course = require('../models/Course');

const rawId = (val) => {
  if (!val) return '';
  if (typeof val === 'object' && val._id) return String(val._id);
  return String(val);
};

/**
 * Pure helper computing per-module lock state for a course.
 * Returns a Map keyed by moduleId string -> { isLocked, lockedByAssignment, gateAssignments }.
 */
const computeModuleUnlockState = ({
  modules = [],
  assessments = [],
  submissions = [],
  isManager = false,
}) => {
  const sortedModules = [...modules].sort(
    (a, b) => Number(a.order ?? 0) - Number(b.order ?? 0)
  );

  // Build lookup of satisfied assignment IDs (submitted or graded; not returned)
  const satisfiedIds = new Set();
  for (const sub of submissions || []) {
    if (sub && sub.status !== 'returned') {
      satisfiedIds.add(rawId(sub.assessment));
    }
  }

  // Group gate assignments by their `afterModule` ID
  const gatesByModule = new Map();
  for (const a of assessments || []) {
    const modId = rawId(a.afterModule);
    if (a.isPublished && a.type === 'assignment' && Boolean(a.unlocksNextModule) && modId) {
      if (!gatesByModule.has(modId)) gatesByModule.set(modId, []);
      gatesByModule.get(modId).push(a);
    }
  }

  const stateMap = new Map();
  let blockingGate = null;

  for (const mod of sortedModules) {
    const modId = rawId(mod._id);
    const gatesHere = gatesByModule.get(modId) || [];

    if (isManager || !blockingGate) {
      stateMap.set(modId, {
        isLocked: false,
        lockedByAssignment: null,
        gateAssignments: gatesHere,
      });
    } else {
      stateMap.set(modId, {
        isLocked: true,
        lockedByAssignment: blockingGate,
        gateAssignments: gatesHere,
      });
    }

    // If any gate assignment attached after THIS module is unsatisfied, lock all subsequent modules
    if (!isManager && !blockingGate) {
      const pending = gatesHere.find((g) => !satisfiedIds.has(rawId(g._id)));
      if (pending) {
        blockingGate = {
          _id: rawId(pending._id),
          title: pending.title,
          afterModuleId: modId,
          afterModuleTitle: mod.title || '',
          dueDate: pending.dueDate || null,
        };
      }
    }
  }

  return stateMap;
};

/**
 * Convenience DB check for a single (user, courseId, moduleId).
 */
const isModuleLockedForUser = async ({ user, courseId, moduleId }) => {
  if (!user || !courseId || !moduleId) {
    return { isLocked: false, lockedByAssignment: null };
  }
  if (user.role === 'admin') {
    return { isLocked: false, lockedByAssignment: null };
  }

  const course = await Course.findById(courseId);
  if (course && String(course.instructor) === String(user._id)) {
    return { isLocked: false, lockedByAssignment: null };
  }

  const [modules, assessments] = await Promise.all([
    Module.find({ course: courseId }).sort({ order: 1 }),
    Assessment.find({ course: courseId, isPublished: true }),
  ]);

  const gateIds = assessments
    .filter((a) => a.type === 'assignment' && Boolean(a.unlocksNextModule) && Boolean(a.afterModule))
    .map((a) => a._id);

  if (gateIds.length === 0) {
    return { isLocked: false, lockedByAssignment: null };
  }

  const submissions = await Submission.find({
    user: user._id,
    assessment: { $in: gateIds },
  });

  const stateMap = computeModuleUnlockState({
    modules,
    assessments,
    submissions,
    isManager: false,
  });

  const info = stateMap.get(String(moduleId));
  return info
    ? { isLocked: info.isLocked, lockedByAssignment: info.lockedByAssignment }
    : { isLocked: false, lockedByAssignment: null };
};

module.exports = {
  computeModuleUnlockState,
  isModuleLockedForUser,
};
