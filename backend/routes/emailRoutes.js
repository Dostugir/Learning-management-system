/**
 * SmartLearn LMS - Admin Email Center routes (/api/admin/email)
 */
const express = require('express');
const router = express.Router();
const c = require('../controllers/emailController');
const { protect, authorize } = require('../middleware/auth');
const { rules } = require('../middleware/validate');

router.use(protect, authorize('admin'));

router.get('/', c.getEmailOverview);
router.get('/logs', c.getEmailLogs);
router.post('/accounts', rules.mailAccount, c.createMailAccount);
router.put('/accounts/:id', c.updateMailAccount);
router.delete('/accounts/:id', c.deleteMailAccount);
router.post('/accounts/:id/test', c.testMailAccount);
router.put('/templates/:key', c.updateTemplate);
router.post('/templates/:key/reset', c.resetTemplate);
router.post('/templates/:key/preview', c.previewTemplate);
router.post('/templates/:key/test', c.testTemplate);

module.exports = router;
