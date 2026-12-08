/**
 * ============================================================
 * SmartLearn Academy - Stacked Credential Programs Controller
 * ============================================================
 */

const Program = require('../models/Program');
const ProgramCourse = require('../models/ProgramCourse');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');

/**
 * List all published stacked credential programs with attached courses
 * @route GET /api/programs
 * @access Public
 */
const getAllPrograms = async (req, res) => {
  try {
    const { category, type, search } = req.query;
    const query = { status: 'published' };

    if (category && category !== 'All') query.category = category;
    if (type && type !== 'All') query.programType = type;
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }

    const programs = await Program.find(query).sort({ createdAt: -1 });
    const programIds = programs.map((p) => p._id);

    const links =
      programIds.length > 0
        ? await ProgramCourse.find({ program: { $in: programIds } })
            .populate('course', 'title slug category price rating thumbnail durationWeeks effortHours level')
            .sort({ order: 1 })
        : [];

    const enriched = programs.map((prog) => {
      const pObj = prog.toObject();
      const attachedCourses = links
        .filter((l) => l.program.toString() === prog._id.toString() && l.course && typeof l.course === 'object' && l.course._id)
        .map((l) => l.course);
      pObj.courses = attachedCourses;
      pObj.courseCount = attachedCourses.length;
      return pObj;
    });

    res.status(200).json({
      success: true,
      count: enriched.length,
      programs: enriched,
    });
  } catch (error) {
    console.error('Error in getAllPrograms:', error);
    res.status(500).json({ success: false, message: 'Failed to retrieve programs.' });
  }
};

/**
 * Get single program by ID or slug with ordered courses & optional user progress
 * @route GET /api/programs/:id
 * @access Public (optionally enriched when logged in)
 */
const getProgramById = async (req, res) => {
  try {
    const { id } = req.params;
    const looksLikeId = /^[0-9a-fA-F-]{24,36}$/.test(id);

    let program = looksLikeId ? await Program.findById(id) : null;
    if (!program) {
      program = await Program.findOne({ slug: id });
    }

    if (!program) {
      return res.status(404).json({ success: false, message: 'Program not found.' });
    }

    const links = await ProgramCourse.find({ program: program._id })
      .populate({
        path: 'course',
        populate: { path: 'instructor', select: 'firstName lastName' },
      })
      .sort({ order: 1 });

    let progressByCourse = new Map();
    if (req.user) {
      const enrollments = await Enrollment.find({ user: req.user._id }).lean();
      enrollments.forEach((e) => {
        progressByCourse.set(e.course.toString(), {
          progress: Number(e.progress) || 0,
          status: e.status,
          trackType: e.trackType || 'verified',
        });
      });
    }

    const courses = links
      .filter((l) => l.course && typeof l.course === 'object' && l.course._id)
      .map((l) => {
        const c = l.course;
        const cId = c._id.toString();
        const userProgress = progressByCourse.get(cId) || null;
        return {
          ...c,
          orderInProgram: l.order,
          userProgress,
        };
      });

    const overallProgress =
      courses.length > 0
        ? Math.round(
            courses.reduce((sum, c) => sum + (c.userProgress ? c.userProgress.progress : 0), 0) /
              courses.length
          )
        : 0;

    res.status(200).json({
      success: true,
      program: {
        ...program.toObject(),
        courses,
        courseCount: courses.length,
        overallProgress,
      },
    });
  } catch (error) {
    console.error('Error in getProgramById:', error);
    res.status(500).json({ success: false, message: 'Failed to retrieve program details.' });
  }
};

/**
 * Create a new stacked credential program
 * @route POST /api/programs
 * @access Private (Instructor / Admin)
 */
const createProgram = async (req, res) => {
  try {
    const {
      title,
      subtitle,
      description,
      category,
      programType,
      institutionName,
      level,
      durationMonths,
      price,
      thumbnail,
      skills,
      outcomes,
      courseIds = [],
    } = req.body;

    if (!title || !description || !category) {
      return res.status(400).json({
        success: false,
        message: 'Program title, description, and category are required.',
      });
    }

    const program = await Program.create({
      title,
      subtitle: subtitle || '',
      description,
      category,
      programType: programType || 'Professional Certificate',
      institutionName: institutionName || 'SmartLearn Academy',
      level: level || 'Introductory',
      durationMonths: durationMonths ? Number(durationMonths) : 3,
      price: price ? Number(price) : 0,
      thumbnail: thumbnail || '',
      skills: Array.isArray(skills) ? skills : [],
      outcomes: Array.isArray(outcomes) ? outcomes : [],
      status: 'published',
    });

    for (let i = 0; i < courseIds.length; i++) {
      const courseExists = await Course.findById(courseIds[i]);
      if (courseExists) {
        await ProgramCourse.create({
          program: program._id,
          course: courseIds[i],
          order: i + 1,
        });
      }
    }

    res.status(201).json({
      success: true,
      message: 'Program created successfully.',
      program,
    });
  } catch (error) {
    console.error('Error in createProgram:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to create program.' });
  }
};

module.exports = {
  getAllPrograms,
  getProgramById,
  createProgram,
};
