/**
 * ============================================================
 * SmartLearn LMS - Platform Settings Routes (Public/Shared Read)
 * ============================================================
 */

const express = require('express');
const router = express.Router();
const { getPlatformSettings } = require('../utils/settingsHelper');

router.get('/', async (req, res) => {
  try {
    const rawSettings = await getPlatformSettings();
    const {
      shurjopayPassword,
      shurjopayUsername,
      shurjopayEndpoint,
      ...publicSettings
    } = rawSettings;
    res.status(200).json({
      success: true,
      settings: publicSettings,
    });
  } catch (error) {
    console.error('Error fetching public platform settings:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to load platform permissions settings.',
    });
  }
});

module.exports = router;
