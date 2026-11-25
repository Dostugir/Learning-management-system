/**
 * SmartLearn Academy - Enterprise Routes
 */

const express = require('express');
const router = express.Router();
const {
  submitEnterpriseInquiry,
  getEnterpriseInquiries,
} = require('../controllers/engagementController');
const { protect, authorize } = require('../middleware/auth');

router.post('/inquiries', submitEnterpriseInquiry);
router.get('/inquiries', protect, authorize('admin'), getEnterpriseInquiries);

module.exports = router;
