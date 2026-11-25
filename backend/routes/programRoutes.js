/**
 * SmartLearn Academy - Program Routes
 */

const express = require('express');
const router = express.Router();
const {
  getAllPrograms,
  getProgramById,
  createProgram,
} = require('../controllers/programController');
const { protect, authorize, optionalProtect } = require('../middleware/auth');

router.get('/', getAllPrograms);
router.get('/:id', optionalProtect, getProgramById);
router.post('/', protect, authorize('instructor', 'admin'), createProgram);

module.exports = router;
