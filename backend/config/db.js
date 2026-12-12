/**
 * ============================================================
 * SmartLearn LMS - Database Connection (MySQL / XAMPP)
 * ============================================================
 * 
 * Manages database connectivity to MySQL running under XAMPP.
 * Initializes the database schema and verifies table existence.
 * 
 * @module config/db
 */

const { initMySQL } = require('./mysql');

/**
 * Connects to MySQL XAMPP and ensures tables exist
 */
const connectDB = async () => {
  try {
    await initMySQL();
    // Seed default email templates and the .env mailbox (only when missing)
    await require('../services/mailer').ensureMailDefaults();
  } catch (error) {
    console.error(`❌ MySQL Connection Failed: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
