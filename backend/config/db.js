/**
 * ============================================================
 * SmartLearn LMS - Database Configuration
 * ============================================================
 * 
 * This module handles the MongoDB connection using Mongoose.
 * It sets up connection event listeners for monitoring the
 * database connection status and exports a reusable connect
 * function for use in the main server entry point.
 * 
 * @module config/db
 */

const mongoose = require('mongoose');

/**
 * Connects to the MongoDB database using the connection URI
 * stored in environment variables. Sets up event listeners
 * to log connection status changes.
 * 
 * @async
 * @function connectDB
 * @returns {Promise<void>} Resolves when the connection is established
 * @throws {Error} If the connection fails, the process exits with code 1
 * 
 * @example
 *   const connectDB = require('./config/db');
 *   await connectDB();
 */
const connectDB = async () => {
  try {
    /* -------------------------------------------------------
     * Attempt to connect using the MONGODB_URI from .env
     * Mongoose 8+ no longer needs useNewUrlParser or
     * useUnifiedTopology — they are enabled by default.
     * ------------------------------------------------------- */
    const conn = await mongoose.connect(process.env.MONGODB_URI);

    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);

    /* -------------------------------------------------------
     * Connection Event Listeners
     * These fire after the initial connection is established
     * to track ongoing connection health.
     * ------------------------------------------------------- */

    // Fires when Mongoose successfully reconnects after a disconnect
    mongoose.connection.on('connected', () => {
      console.log('📗 Mongoose connected to the database');
    });

    // Fires when a connection error occurs at any point
    mongoose.connection.on('error', (err) => {
      console.error(`📕 Mongoose connection error: ${err.message}`);
    });

    // Fires when the connection is lost
    mongoose.connection.on('disconnected', () => {
      console.log('📙 Mongoose disconnected from the database');
    });

    /* -------------------------------------------------------
     * Graceful Shutdown Handler
     * Closes the Mongoose connection when the Node.js process
     * receives a SIGINT signal (e.g., Ctrl+C in terminal).
     * ------------------------------------------------------- */
    process.on('SIGINT', async () => {
      await mongoose.connection.close();
      console.log('🔴 Mongoose connection closed due to application termination');
      process.exit(0);
    });

  } catch (error) {
    /* -------------------------------------------------------
     * If the initial connection attempt fails, log the error
     * and exit the process. The server cannot function without
     * a database connection.
     * ------------------------------------------------------- */
    console.error(`❌ MongoDB Connection Failed: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
