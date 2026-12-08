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
const { auditRoute } = require('../../utils/audit');

router.use(protect, authorize('admin'));

router.get('/overview', getAIAdminOverview);
router.post('/providers', auditRoute('ai.provider_created', 'ai_provider', ['name', 'providerType', 'modelName']), createAIProvider);
router.post('/providers/test-unsaved', testUnsavedAIProvider);
router.put('/providers/:id', auditRoute('ai.provider_updated', 'ai_provider', ['name', 'modelName', 'isEnabled', 'isActive']), updateAIProvider);
router.put('/providers/:id/activate', auditRoute('ai.provider_activated', 'ai_provider'), activateAIProvider);
router.post('/providers/:id/test', testAIProvider);
router.delete('/providers/:id', auditRoute('ai.provider_deleted', 'ai_provider'), deleteAIProvider);
router.put('/capabilities/:key', auditRoute('ai.capability_updated', 'ai_capability', ['isEnabled', 'preferredProviderId']), updateAICapability);

module.exports = router;
