/**
 * ============================================================
 * SmartLearn Academy - Course Controller
 * ============================================================
 *
 * Manages courses, nested modules, and lessons with support for
 * institutional metadata, faceted catalog discovery, and free previews.
 *
 * @module controllers/courseController
 */

const Course = require('../models/Course');
const Module = require('../models/Module');
const Lesson = require('../models/Lesson');
const Review = require('../models/Review');

const normalizeListField = (val) => {
  if (Array.isArray(val)) return val.map((v) => String(v).trim()).filter(Boolean);
  if (typeof val === 'string') {
    return val
      .split(/\r?\n|,/)
      .map((v) => v.trim())
      .filter(Boolean);
  }
  return [];
};

/**
 * Create a new course
 * @route POST /api/courses
 * @access Private (Instructor / Admin)
 */
const createCourse = async (req, res) => {
  try {
    const {
      title,
      description,
      category,
      price,
      thumbnail,
      status,
      level,
      durationWeeks,
      effortHours,
      language,
      institutionName,
      credentialType,
      learningOutcomes,
      skills,
      auditAvailable,
    } = req.body;

    if (!title || !description || !category) {
      return res.status(400).json({
        success: false,
        message: 'Course title, description, and category are required.',
      });
    }

    const course = await Course.create({
      title,
      description,
      category,
      price: price ? Number(price) : 0,
      thumbnail: thumbnail || '',
      status: status || 'draft',
      instructor: req.user._id,
      level: level || 'Introductory',
      durationWeeks: durationWeeks ? Number(durationWeeks) : 4,
      effortHours: effortHours ? Number(effortHours) : 5,
      language: language || 'English',
      institutionName: institutionName || 'SmartLearn Faculty',
      credentialType: credentialType || 'Course',
      learningOutcomes: normalizeListField(learningOutcomes),
      skills: normalizeListField(skills),
      auditAvailable: auditAvailable !== undefined ? Boolean(auditAvailable) : true,
    });

    res.status(201).json({
      success: true,
      message: 'Course created successfully.',
      course,
    });
  } catch (error) {
    console.error('Error in createCourse:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to create course.',
    });
  }
};

/**
 * Get all published courses (with multi-facet filters and sorting)
 * @route GET /api/courses
 * @access Public
 */
const getAllCourses = async (req, res) => {
  try {
    const { search, category, level, credentialType, access, minRating, sort } = req.query;

    const query = { status: 'published' };

    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { category: { $regex: search, $options: 'i' } },
        { institutionName: { $regex: search, $options: 'i' } },
        { skills: { $regex: search, $options: 'i' } },
      ];
    }

    if (category && category !== 'All') {
      const cats = category.split(',').map((c) => c.trim()).filter(Boolean);
      query.category = cats.length > 1 ? { $in: cats } : cats[0];
    }

    if (level && level !== 'All') {
      const levels = level.split(',').map((l) => l.trim()).filter(Boolean);
      query.level = levels.length > 1 ? { $in: levels } : levels[0];
    }

    if (credentialType && credentialType !== 'All') {
      const types = credentialType.split(',').map((t) => t.trim()).filter(Boolean);
      query.credentialType = types.length > 1 ? { $in: types } : types[0];
    }

    if (access === 'free') {
      query.price = 0;
    } else if (access === 'paid') {
      query.price = { $gt: 0 };
    } else if (access === 'audit') {
      query.auditAvailable = true;
    }

    if (minRating && Number(minRating) > 0) {
      query.rating = { $gte: Number(minRating) };
    }

    let courseQuery = Course.find(query).populate('instructor', 'firstName lastName avatar email');

    if (sort === 'popular') {
      courseQuery = courseQuery.sort({ enrollmentCount: -1 });
    } else if (sort === 'rating') {
      courseQuery = courseQuery.sort({ rating: -1 });
    } else if (sort === 'price-low') {
      courseQuery = courseQuery.sort({ price: 1 });
    } else if (sort === 'price-high') {
      courseQuery = courseQuery.sort({ price: -1 });
    } else {
      courseQuery = courseQuery.sort({ createdAt: -1 });
    }

    const courses = await courseQuery.exec();

    res.status(200).json({
      success: true,
      count: courses.length,
      courses,
    });
  } catch (error) {
    console.error('Error in getAllCourses:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve courses.',
    });
  }
};

/**
 * Get single course by ID or slug with populated modules, lessons & review count
 * @route GET /api/courses/:id
 * @access Public
 */
const getCourseById = async (req, res) => {
  try {
    const { id } = req.params;

    const looksLikeId = /^[0-9a-fA-F-]{24,36}$/.test(id);
    let course = null;
    if (looksLikeId) {
      course = await Course.findById(id).populate('instructor', 'firstName lastName avatar bio email');
    }
    if (!course) {
      course = await Course.findOne({ slug: id }).populate('instructor', 'firstName lastName avatar bio email');
    }

    if (!course) {
      return res.status(404).json({
        success: false,
        message: 'Course not found.',
      });
    }

    const modules = await Module.find({ course: course._id }).sort({ order: 1 });
    const moduleIds = modules.map((m) => m._id);
    const lessons =
      moduleIds.length > 0
        ? await Lesson.find({ module: { $in: moduleIds } }).sort({ order: 1 })
        : [];

    const modulesWithLessons = modules.map((mod) => {
      const modObj = mod.toObject();
      modObj.lessons = lessons
        .filter((l) => l.module.toString() === mod._id.toString())
        .map((l) => {
          const lObj = l.toObject();
          lObj.contentUrl = lObj.contentUrl || lObj.videoUrl || '';
          lObj.videoUrl = lObj.videoUrl || lObj.contentUrl || '';
          return lObj;
        });
      return modObj;
    });

    const reviewCount = await Review.countDocuments({ course: course._id });

    res.status(200).json({
      success: true,
      course: {
        ...course.toObject(),
        reviewCount,
        modules: modulesWithLessons,
      },
    });
  } catch (error) {
    console.error('Error in getCourseById:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve course details.',
    });
  }
};

/**
 * Update course details
 * @route PUT /api/courses/:id
 * @access Private (Course Instructor / Admin)
 */
const updateCourse = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id);

    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found.' });
    }

    if (course.instructor.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to update this course.',
      });
    }

    const {
      title,
      description,
      category,
      price,
      thumbnail,
      status,
      level,
      durationWeeks,
      effortHours,
      language,
      institutionName,
      credentialType,
      learningOutcomes,
      skills,
      auditAvailable,
    } = req.body;

    if (title) course.title = title;
    if (description) course.description = description;
    if (category) course.category = category;
    if (price !== undefined) course.price = Number(price);
    if (thumbnail !== undefined) course.thumbnail = thumbnail;
    if (status) course.status = status;
    if (level) course.level = level;
    if (durationWeeks !== undefined) course.durationWeeks = Number(durationWeeks);
    if (effortHours !== undefined) course.effortHours = Number(effortHours);
    if (language) course.language = language;
    if (institutionName) course.institutionName = institutionName;
    if (credentialType) course.credentialType = credentialType;
    if (learningOutcomes !== undefined) course.learningOutcomes = normalizeListField(learningOutcomes);
    if (skills !== undefined) course.skills = normalizeListField(skills);
    if (auditAvailable !== undefined) course.auditAvailable = Boolean(auditAvailable);

    await course.save();

    res.status(200).json({
      success: true,
      message: 'Course updated successfully.',
      course,
    });
  } catch (error) {
    console.error('Error in updateCourse:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to update course.',
    });
  }
};

/**
 * Delete course and its associated modules and lessons
 * @route DELETE /api/courses/:id
 * @access Private (Course Instructor / Admin)
 */
const deleteCourse = async (req, res) => {
  try {
    const course = await Course.findById(req.params.id);

    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found.' });
    }

    if (course.instructor.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to delete this course.',
      });
    }

    const modules = await Module.find({ course: course._id });
    const moduleIds = modules.map((m) => m._id);

    if (moduleIds.length > 0) {
      await Lesson.deleteMany({ module: { $in: moduleIds } });
    }
    await Module.deleteMany({ course: course._id });
    await Course.findByIdAndDelete(course._id);

    res.status(200).json({
      success: true,
      message: 'Course and all related contents deleted successfully.',
    });
  } catch (error) {
    console.error('Error in deleteCourse:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete course.',
    });
  }
};

/**
 * Get courses taught by currently logged in instructor
 * @route GET /api/courses/instructor/my-courses
 * @access Private (Instructor / Admin)
 */
const getCoursesByInstructor = async (req, res) => {
  try {
    const courses = await Course.find({ instructor: req.user._id }).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: courses.length,
      courses,
    });
  } catch (error) {
    console.error('Error in getCoursesByInstructor:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve instructor courses.',
    });
  }
};

/**
 * Add a module to a course
 * @route POST /api/courses/:courseId/modules
 * @access Private (Instructor / Admin)
 */
const addModule = async (req, res) => {
  try {
    const { courseId } = req.params;
    const { title, description, order } = req.body;

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found.' });
    }

    if (course.instructor.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized.' });
    }

    const count = await Module.countDocuments({ course: courseId });

    const newModule = await Module.create({
      course: courseId,
      title,
      description: description || '',
      order: order !== undefined ? order : count + 1,
    });

    res.status(201).json({
      success: true,
      message: 'Module added successfully.',
      module: newModule,
    });
  } catch (error) {
    console.error('Error in addModule:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to add module.',
    });
  }
};

const updateModule = async (req, res) => {
  try {
    const { moduleId } = req.params;
    const { title, description, order } = req.body;

    const mod = await Module.findById(moduleId);
    if (!mod) {
      return res.status(404).json({ success: false, message: 'Module not found.' });
    }

    if (title) mod.title = title;
    if (description !== undefined) mod.description = description;
    if (order !== undefined) mod.order = order;

    await mod.save();

    res.status(200).json({
      success: true,
      message: 'Module updated successfully.',
      module: mod,
    });
  } catch (error) {
    console.error('Error in updateModule:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to update module.',
    });
  }
};

const deleteModule = async (req, res) => {
  try {
    const { moduleId } = req.params;
    const mod = await Module.findById(moduleId);
    if (!mod) {
      return res.status(404).json({ success: false, message: 'Module not found.' });
    }

    await Lesson.deleteMany({ module: moduleId });
    await Module.findByIdAndDelete(moduleId);

    res.status(200).json({
      success: true,
      message: 'Module and associated lessons deleted successfully.',
    });
  } catch (error) {
    console.error('Error in deleteModule:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete module.',
    });
  }
};

const addLesson = async (req, res) => {
  try {
    const { moduleId } = req.params;
    const { title, content, contentType, contentUrl, videoUrl, duration, order, isFreePreview } = req.body;

    const mod = await Module.findById(moduleId);
    if (!mod) {
      return res.status(404).json({ success: false, message: 'Module not found.' });
    }

    const count = await Lesson.countDocuments({ module: moduleId });
    const resolvedUrl = contentUrl || videoUrl || '';

    const lesson = await Lesson.create({
      module: moduleId,
      title,
      content: content || '',
      contentType: contentType || 'text',
      contentUrl: resolvedUrl,
      videoUrl: resolvedUrl,
      duration: duration ? Number(duration) : 10,
      order: order !== undefined ? order : count + 1,
      isFreePreview: Boolean(isFreePreview),
    });

    res.status(201).json({
      success: true,
      message: 'Lesson created successfully.',
      lesson,
    });
  } catch (error) {
    console.error('Error in addLesson:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to add lesson.',
    });
  }
};

const updateLesson = async (req, res) => {
  try {
    const { lessonId } = req.params;
    const { title, content, contentType, contentUrl, videoUrl, duration, order, isFreePreview } = req.body;

    const lesson = await Lesson.findById(lessonId);
    if (!lesson) {
      return res.status(404).json({ success: false, message: 'Lesson not found.' });
    }

    if (title) lesson.title = title;
    if (content !== undefined) lesson.content = content;
    if (contentType) lesson.contentType = contentType;
    if (contentUrl !== undefined || videoUrl !== undefined) {
      const resolvedUrl = contentUrl ?? videoUrl ?? '';
      lesson.contentUrl = resolvedUrl;
      lesson.videoUrl = resolvedUrl;
    }
    if (duration !== undefined) lesson.duration = Number(duration);
    if (order !== undefined) lesson.order = order;
    if (isFreePreview !== undefined) lesson.isFreePreview = Boolean(isFreePreview);

    await lesson.save();

    res.status(200).json({
      success: true,
      message: 'Lesson updated successfully.',
      lesson,
    });
  } catch (error) {
    console.error('Error in updateLesson:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to update lesson.',
    });
  }
};

const deleteLesson = async (req, res) => {
  try {
    const { lessonId } = req.params;
    const lesson = await Lesson.findByIdAndDelete(lessonId);
    if (!lesson) {
      return res.status(404).json({ success: false, message: 'Lesson not found.' });
    }

    res.status(200).json({
      success: true,
      message: 'Lesson deleted successfully.',
    });
  } catch (error) {
    console.error('Error in deleteLesson:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete lesson.',
    });
  }
};

module.exports = {
  createCourse,
  getAllCourses,
  getCourseById,
  updateCourse,
  deleteCourse,
  getCoursesByInstructor,
  addModule,
  updateModule,
  deleteModule,
  addLesson,
  updateLesson,
  deleteLesson,
};
