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
const jwt = require('jsonwebtoken');

// Load environment variables
dotenv.config();

// Several features sign data with JWT_SECRET (logins, video and file links,
// OTP hashes, stored mailbox passwords). Never run in production on a weak
// or missing secret, because the code's development fallbacks are public.
{
  const secret = process.env.JWT_SECRET || '';
  const weak = secret.length < 32 || /change|example|your_|secret_key|smartlearn/i.test(secret);
  if (weak && process.env.NODE_ENV === 'production') {
    console.error('FATAL: JWT_SECRET is missing or too weak (need 32+ random characters). Refusing to start.');
    process.exit(1);
  }
  if (weak) console.warn('WARNING: JWT_SECRET is missing or weak. Fine for development, but set a long random value before deploying.');
}

// Connect to MySQL Database (XAMPP)
const connectDB = require('./config/db');
connectDB();

// CORS: any localhost origin in development; only CLIENT_URL(s) in production
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((o) => o.trim());
const corsOrigin = process.env.NODE_ENV === 'production' ? allowedOrigins : true;

// Initialize Express App and HTTP Server
const app = express();
const server = http.createServer(app);

// Initialize Socket.io for Real-time Notifications
const io = new Server(server, {
  cors: {
    origin: corsOrigin,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

// Socket.io: every socket must present a valid JWT; it is then placed in its
// own private room (user:<id>) and a role room (role:<role>) automatically.
const User = require('./models/User');
const { setIO } = require('./services/realtime');
setIO(io);

io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('unauthorized'));
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);
    if (!user || !user.isActive) return next(new Error('unauthorized'));
    socket.data.userId = String(user._id);
    socket.data.role = user.role;
    return next();
  } catch {
    return next(new Error('unauthorized'));
  }
});

io.on('connection', (socket) => {
  socket.join(`user:${socket.data.userId}`);
  socket.join(`role:${socket.data.role}`);
});

// Expose io instance to Express request object so controllers can emit real-time events
app.use((req, res, next) => {
  req.io = io;
  next();
});

/* ------------------------------------------------------------
 * Security and Utility Middlewares
 * ------------------------------------------------------------ */
app.use(
  helmet({
    crossOriginResourcePolicy: false,
    frameguard: false,
    contentSecurityPolicy: false,
  })
); // Allow serving & framing uploaded lesson assets (PDF, Docs, HTML) across origins
app.use(
  cors({
    origin: corsOrigin,
    credentials: true,
  })
);
app.set('trust proxy', 1);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

/* ------------------------------------------------------------
 * Protected Static Assets (/uploads & /media) & API Rate Limit
 * ------------------------------------------------------------ */
// Lecture documents in /uploads require signed `?t=` tokens (enforced by uploadsGuard);
// raw lecture videos in /media require signed byte-range tokens (enforced by mediaGuard).
const { mediaGuard } = require('./controllers/mediaController');
const { apiLimiter, aiLimiter } = require('./middleware/rateLimiters');
const { uploadsGuard } = require('./middleware/uploadsGuard');
app.use('/uploads', uploadsGuard, express.static(path.join(__dirname, 'uploads')));
app.use('/media', mediaGuard, express.static(path.join(__dirname, 'media'), { acceptRanges: true }));

// Apply baseline rate limit across all REST endpoints
app.use('/api', apiLimiter);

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

/* ------------------------------------------------------------
 * REST API Route Namespaces
 * ------------------------------------------------------------ */
// Core learning, authentication, and coursework routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/courses', require('./routes/courseRoutes'));
app.use('/api/enrollments', require('./routes/enrollmentRoutes'));
app.use('/api/assessments', require('./routes/assessmentRoutes'));
app.use('/api/submissions', require('./routes/submissionRoutes'));
app.use('/api/discussions', require('./routes/discussionRoutes'));
app.use('/api/notifications', require('./routes/notificationRoutes'));

// Admin oversight, Mail Center, AI subsystem, and platform switches
app.use('/api/admin/ai', require('./ai/routes/aiAdminRoutes'));
app.use('/api/admin/email', require('./routes/emailRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/settings', require('./routes/settingsRoutes'));
app.use('/api/withdrawals', require('./routes/withdrawalRoutes'));
app.use('/api/ai', aiLimiter, require('./ai/routes/aiRoutes'));

// Commercial orders, coupons, programs, engagement, scheduling, media, and broadcasts
app.use('/api/orders', require('./routes/orderRoutes'));
app.use('/api/coupons', require('./routes/couponRoutes'));
app.use('/api/rewards', require('./routes/rewardRoutes'));
app.use('/api/programs', require('./routes/programRoutes'));
app.use('/api/reviews', require('./routes/reviewRoutes'));
app.use('/api/bookmarks', require('./routes/bookmarkRoutes'));
app.use('/api/enterprise', require('./routes/enterpriseRoutes'));
app.use('/api/payouts', require('./routes/payoutRoutes'));
app.use('/api/schedule', require('./routes/scheduleRoutes'));
app.use('/api/media', require('./routes/mediaRoutes'));
app.use('/api/announcements', require('./routes/announcementRoutes'));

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
  require('./services/scheduler').startScheduler();
  console.log(`
  ==============================================================
  🚀 SmartLearn LMS Server running in ${process.env.NODE_ENV || 'development'} mode
  📡 Listening on port: http://localhost:${PORT}
  🔗 API Health Check: http://localhost:${PORT}/api/health
  ==============================================================
  `);
});

module.exports = { app, server, io };
