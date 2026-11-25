/**
 * ============================================================
 * SmartLearn LMS - Order & Revenue Controller
 * ============================================================
 * 
 * Manages commercial monetization, checkout, payment processing,
 * and instructor revenue sharing (80/20 split).
 * 
 * @module controllers/orderController
 */

const Order = require('../models/Order');
const Course = require('../models/Course');
const Enrollment = require('../models/Enrollment');
const Certificate = require('../models/Certificate');
const { createNotification, generateCertificateNumber } = require('../utils/helpers');

/**
 * Process a course purchase / checkout (supports upgrading an Audit track to Verified)
 * @route POST /api/orders/checkout
 * @access Private (Student)
 */
const checkout = async (req, res) => {
  try {
    const { courseId, paymentMethod = 'card' } = req.body;

    if (!courseId) {
      return res.status(400).json({ success: false, message: 'courseId is required.' });
    }

    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found.' });
    }

    const existingEnrollment = await Enrollment.findOne({
      user: req.user._id,
      course: courseId,
    });

    if (existingEnrollment && existingEnrollment.trackType !== 'audit') {
      return res.status(400).json({
        success: false,
        message: 'You already hold Verified Track access for this course.',
      });
    }

    const amount = course.price || 0;
    const instructorEarnings = Math.round(amount * 0.8 * 100) / 100;
    const platformFee = Math.round(amount * 0.2 * 100) / 100;
    const transactionId = `TXN-${Date.now()}-${Math.floor(Math.random() * 10000)}`;

    const order = await Order.create({
      user: req.user._id,
      course: course._id,
      instructor: course.instructor,
      transactionId,
      amount,
      instructorEarnings,
      platformFee,
      paymentMethod,
      status: 'completed',
    });

    let enrollment;
    let certificate = null;

    if (existingEnrollment) {
      // Upgrade audit track to verified
      existingEnrollment.trackType = 'verified';
      await existingEnrollment.save();
      enrollment = existingEnrollment;

      if (existingEnrollment.progress >= 100) {
        const existingCert = await Certificate.findOne({
          user: req.user._id,
          course: course._id,
        });
        if (!existingCert) {
          certificate = await Certificate.create({
            user: req.user._id,
            course: course._id,
            certificateNumber: generateCertificateNumber(),
            grade: 'Completed with Honors',
          });
        }
      }
    } else {
      enrollment = await Enrollment.create({
        user: req.user._id,
        course: course._id,
        status: 'active',
        progress: 0,
        completedLessons: [],
        trackType: 'verified',
        weeklyGoalLessons: 3,
      });

      course.enrollmentCount = (course.enrollmentCount || 0) + 1;
      await course.save();
    }

    await createNotification(
      req.user._id,
      existingEnrollment ? 'Upgraded to Verified Track' : 'Order Confirmed',
      `Payment of $${amount} for "${course.title}" succeeded (TxID: ${transactionId}).`,
      'success',
      `/course/${course._id}/learn`
    );

    if (course.instructor) {
      await createNotification(
        course.instructor,
        'Verified Enrollment Sale',
        `Verified purchase for "${course.title}". You earned $${instructorEarnings} (80% split).`,
        'success',
        `/instructor/earnings`
      );
    }

    res.status(201).json({
      success: true,
      message: existingEnrollment
        ? 'Upgraded to Verified Track! Assessments and certificate unlocked.'
        : 'Checkout completed! Verified Track access unlocked.',
      order,
      enrollment,
      certificate,
    });
  } catch (error) {
    console.error('Error in checkout controller:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Payment processing failed.',
    });
  }
};

/**
 * Get student's purchase receipts
 * @route GET /api/orders/my-orders
 * @access Private (Student)
 */
const getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user._id })
      .populate('course', 'title thumbnail category')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: orders.length,
      orders,
    });
  } catch (error) {
    console.error('Error in getMyOrders:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve purchase receipts.',
    });
  }
};

/**
 * Get instructor revenue analytics & sales
 * @route GET /api/orders/instructor/earnings
 * @access Private (Instructor)
 */
const getInstructorEarnings = async (req, res) => {
  try {
    const orders = await Order.find({ instructor: req.user._id, status: 'completed' })
      .populate('course', 'title price')
      .populate('user', 'firstName lastName email')
      .sort({ createdAt: -1 });

    const totalSales = orders.length;
    const grossRevenue = orders.reduce((sum, o) => sum + o.amount, 0);
    const netEarnings = orders.reduce((sum, o) => sum + o.instructorEarnings, 0);

    res.status(200).json({
      success: true,
      totalSales,
      grossRevenue: Math.round(grossRevenue * 100) / 100,
      netEarnings: Math.round(netEarnings * 100) / 100,
      recentSales: orders,
    });
  } catch (error) {
    console.error('Error in getInstructorEarnings:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve instructor earnings.',
    });
  }
};

/**
 * Get all orders for system admin
 * @route GET /api/orders/admin/all
 * @access Private (Admin)
 */
const getAllOrdersAdmin = async (req, res) => {
  try {
    const orders = await Order.find()
      .populate('user', 'firstName lastName email')
      .populate('course', 'title price')
      .populate('instructor', 'firstName lastName email')
      .sort({ createdAt: -1 });

    const totalVolume = orders.reduce((sum, o) => sum + o.amount, 0);
    const platformRevenue = orders.reduce((sum, o) => sum + o.platformFee, 0);

    res.status(200).json({
      success: true,
      totalOrders: orders.length,
      totalVolume: Math.round(totalVolume * 100) / 100,
      platformRevenue: Math.round(platformRevenue * 100) / 100,
      orders,
    });
  } catch (error) {
    console.error('Error in getAllOrdersAdmin:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve admin transactions.',
    });
  }
};

module.exports = {
  checkout,
  getMyOrders,
  getInstructorEarnings,
  getAllOrdersAdmin,
};
