/**
 * ============================================================
 * SmartLearn LMS - Server Entry Point
 * ============================================================
 * 
 * Main application server initializing Express, MySQL (XAMPP), Socket.io,
 * security middleware, REST API routes, and error handling.
 * 
 * @module server
 */

const path = require('path');
const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const dotenv = require('dotenv');
const { Server } = require('socket.io');

// Load environment variables
dotenv.config();

// Connect to MySQL Database (XAMPP)
const connectDB = require('./config/db');
connectDB();

// Initialize Express App and HTTP Server
const app = express();
const server = http.createServer(app);

// Initialize Socket.io for Real-time Notifications
const io = new Server(server, {
  cors: {
    origin: true,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

// Socket.io connection handling
io.on('connection', (socket) => {
  console.log(`🔌 Client connected to Socket.io: ${socket.id}`);

  // Join user room for targeted notifications
  socket.on('join_user_room', (userId) => {
    if (userId) {
      socket.join(userId);
      console.log(`User ${userId} joined their personal notification room.`);
    }
  });

  socket.on('disconnect', () => {
    console.log(`🔌 Client disconnected from Socket.io: ${socket.id}`);
  });
});

// Expose io instance to Express request object so controllers can emit real-time events
app.use((req, res, next) => {
  req.io = io;
  next();
});

/* ------------------------------------------------------------
 * Security and Utility Middlewares
 * ------------------------------------------------------------ */
app.use(helmet({ crossOriginResourcePolicy: false })); // Allow serving uploaded assets
app.use(
  cors({
    origin: true, // Allow all origins (localhost:5173, 5174, etc.) in development
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// Serve uploaded static files & raw media videos (with byte-range seeking)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/media', express.static(path.join(__dirname, 'media'), { acceptRanges: true }));

/* ------------------------------------------------------------
 * Root & API Health Routes
 * ------------------------------------------------------------ */
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: '🎓 SmartLearn LMS Backend API is running with MySQL (XAMPP)!',
    frontendUrl: process.env.CLIENT_URL || 'http://localhost:5173',
    healthCheck: 'http://localhost:5000/api/health',
    status: 'online',
  });
});

app.get('/api/health', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'SmartLearn LMS API is healthy and running.',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/courses', require('./routes/courseRoutes'));
app.use('/api/enrollments', require('./routes/enrollmentRoutes'));
app.use('/api/assessments', require('./routes/assessmentRoutes'));
app.use('/api/submissions', require('./routes/submissionRoutes'));
app.use('/api/discussions', require('./routes/discussionRoutes'));
app.use('/api/notifications', require('./routes/notificationRoutes'));
app.use('/api/admin/ai', require('./ai/routes/aiAdminRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/settings', require('./routes/settingsRoutes'));
app.use('/api/withdrawals', require('./routes/withdrawalRoutes'));
app.use('/api/ai', require('./ai/routes/aiRoutes'));
app.use('/api/orders', require('./routes/orderRoutes'));
app.use('/api/programs', require('./routes/programRoutes'));
app.use('/api/reviews', require('./routes/reviewRoutes'));
app.use('/api/bookmarks', require('./routes/bookmarkRoutes'));
app.use('/api/enterprise', require('./routes/enterpriseRoutes'));

/* ------------------------------------------------------------
 * 404 Handler for Undefined Routes
 * ------------------------------------------------------------ */
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    message: `API endpoint ${req.originalUrl} not found on this server.`,
  });
});

/* ------------------------------------------------------------
 * Global Error Handling Middleware
 * ------------------------------------------------------------ */
const { errorHandler } = require('./middleware/errorHandler');
app.use(errorHandler);

/* ------------------------------------------------------------
 * Start HTTP & WebSocket Server
 * ------------------------------------------------------------ */
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`
  ==============================================================
  🚀 SmartLearn LMS Server running in ${process.env.NODE_ENV || 'development'} mode
  📡 Listening on port: http://localhost:${PORT}
  🔗 API Health Check: http://localhost:${PORT}/api/health
  ==============================================================
  `);
});

module.exports = { app, server, io };
