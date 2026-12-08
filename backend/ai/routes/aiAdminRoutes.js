/**
 * ============================================================
 * SmartLearn AI System - Admin Management Routes (`/api/admin/ai`)
 * ============================================================
 */

const express = require('express');
const router = express.Router();
const {
  getAIAdminOverview,
  createAIProvider,
  updateAIProvider,
  activateAIProvider,
  testAIProvider,
  testUnsavedAIProvider,
  deleteAIProvider,
  updateAICapability,
} = require('../controllers/aiAdminController');
const { protect, authorize } = require('../../middleware/auth');

router.use(protect, authorize('admin'));

router.get('/overview', getAIAdminOverview);
router.post('/providers', createAIProvider);
router.post('/providers/test-unsaved', testUnsavedAIProvider);
router.put('/providers/:id', updateAIProvider);
router.put('/providers/:id/activate', activateAIProvider);
router.post('/providers/:id/test', testAIProvider);
router.delete('/providers/:id', deleteAIProvider);
router.put('/capabilities/:key', updateAICapability);

module.exports = router;
