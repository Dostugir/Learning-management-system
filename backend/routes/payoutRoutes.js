/**
 * SmartLearn LMS - Instructor payout routes (/api/payouts)
 */
const express = require('express');
const router = express.Router();
const { getMyPayouts, requestPayout, getAllPayouts, decidePayout } = require('../controllers/payoutController');
const { protect, authorize } = require('../middleware/auth');
const { rules } = require('../middleware/validate');

router.use(protect);

router.get('/my', authorize('instructor', 'admin'), getMyPayouts);
router.post('/', authorize('instructor'), rules.payoutRequest, requestPayout);
router.get('/admin', authorize('admin'), getAllPayouts);
router.put('/:id/decision', authorize('admin'), decidePayout);

module.exports = router;
