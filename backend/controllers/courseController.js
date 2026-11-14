/**
 * ============================================================
 * SmartLearn LMS - Course Controller
 * ============================================================
 * 
 * Manages courses, nested modules, and lessons.
 * Provides endpoints for instructors to create and organize
 * curriculum, and for students/public to browse courses.
 * 
 * @module controllers/courseController
 */

const Course = require('../models/Course');
const Module = require('../models/Module');
const Lesson = require('../models/Lesson');
const Enrollment = require('../models/Enrollment');

/**
 * Create a new course
 * @route POST /api/courses
 * @access Private (Instructor / Admin)
 */
const createCourse = async (req, res) => {
  try {
    const { title, description, category, price, thumbnail, status } = req.body;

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
 * Get all published courses (with search, category filter, and sorting)
 * @route GET /api/courses
 * @access Public
 */
const getAllCourses = async (req, res) => {
  try {
    const { search, category, sort } = req.query;

    const query = { status: 'published' };

    // Search by title or description
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }

    // Filter by category
    if (category && category !== 'All') {
      query.category = category;
    }

    let courseQuery = Course.find(query).populate('instructor', 'firstName lastName avatar email');

    // Sorting
    if (sort === 'popular') {
      courseQuery = courseQuery.sort({ enrollmentCount: -1 });
    } else if (sort === 'rating') {
      courseQuery = courseQuery.sort({ rating: -1 });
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
 * Get single course by ID or slug with populated modules and lessons
 * @route GET /api/courses/:id
 * @access Public
 */
const getCourseById = async (req, res) => {
  try {
    const { id } = req.params;

    // Support lookup by either ObjectId or slug
    const isObjectId = id.match(/^[0-9a-fA-F]{24}$/);
    const filter = isObjectId ? { _id: id } : { slug: id };

    const course = await Course.findOne(filter).populate('instructor', 'firstName lastName avatar bio email');

    if (!course) {
      return res.status(404).json({
        success: false,
        message: 'Course not found.',
      });
    }

    // Fetch all modules belonging to this course
    const modules = await Module.find({ course: course._id }).sort({ order: 1 });

    // Fetch lessons for each module
    const moduleIds = modules.map((m) => m._id);
    const lessons = await Lesson.find({ module: { $in: moduleIds } }).sort({ order: 1 });

    // Nest lessons inside their corresponding module
    const modulesWithLessons = modules.map((mod) => {
      const modObj = mod.toObject();
      modObj.lessons = lessons.filter((l) => l.module.toString() === mod._id.toString());
      return modObj;
    });

    res.status(200).json({
      success: true,
      course: {
        ...course.toObject(),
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

    // Ensure only the instructor who created it or an admin can update
    if (course.instructor.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to update this course.',
      });
    }

    const { title, description, category, price, thumbnail, status } = req.body;

    if (title) course.title = title;
    if (description) course.description = description;
    if (category) course.category = category;
    if (price !== undefined) course.price = Number(price);
    if (thumbnail !== undefined) course.thumbnail = thumbnail;
    if (status) course.status = status;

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

    // Cascade delete modules & lessons
    const modules = await Module.find({ course: course._id });
    const moduleIds = modules.map((m) => m._id);

    await Lesson.deleteMany({ module: { $in: moduleIds } });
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
 * @access Private (Instructor)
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

    // Default order to next index if not provided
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

/**
 * Update a module
 * @route PUT /api/courses/modules/:moduleId
 * @access Private (Instructor / Admin)
 */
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

/**
 * Delete a module and its lessons
 * @route DELETE /api/courses/modules/:moduleId
 * @access Private (Instructor / Admin)
 */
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

/**
 * Add a lesson to a module
 * @route POST /api/courses/modules/:moduleId/lessons
 * @access Private (Instructor / Admin)
 */
const addLesson = async (req, res) => {
  try {
    const { moduleId } = req.params;
    const { title, content, contentType, contentUrl, duration, order } = req.body;

    const mod = await Module.findById(moduleId);
    if (!mod) {
      return res.status(404).json({ success: false, message: 'Module not found.' });
    }

    const count = await Lesson.countDocuments({ module: moduleId });

    const lesson = await Lesson.create({
      module: moduleId,
      title,
      content: content || '',
      contentType: contentType || 'text',
      contentUrl: contentUrl || '',
      duration: duration ? Number(duration) : 10,
      order: order !== undefined ? order : count + 1,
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

/**
 * Update a lesson
 * @route PUT /api/courses/lessons/:lessonId
 * @access Private (Instructor / Admin)
 */
const updateLesson = async (req, res) => {
  try {
    const { lessonId } = req.params;
    const { title, content, contentType, contentUrl, duration, order } = req.body;

    const lesson = await Lesson.findById(lessonId);
    if (!lesson) {
      return res.status(404).json({ success: false, message: 'Lesson not found.' });
    }

    if (title) lesson.title = title;
    if (content !== undefined) lesson.content = content;
    if (contentType) lesson.contentType = contentType;
    if (contentUrl !== undefined) lesson.contentUrl = contentUrl;
    if (duration !== undefined) lesson.duration = Number(duration);
    if (order !== undefined) lesson.order = order;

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

/**
 * Delete a lesson
 * @route DELETE /api/courses/lessons/:lessonId
 * @access Private (Instructor / Admin)
 */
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
