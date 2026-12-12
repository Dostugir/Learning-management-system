/**
 * ============================================================
 * SmartLearn LMS - Real-time (Socket.io) Bridge
 * ============================================================
 *
 * `server.js` registers the Socket.io instance once; controllers and
 * helpers can push live events to a user's private room without needing `req`.
 *
 * @module services/realtime
 */
let ioInstance = null;

/** Bind the Socket.io server instance at startup. */
const setIO = (io) => {
  ioInstance = io;
};

/** Emit a real-time event to a specific user's private socket room. */
const emitToUser = (userId, event, payload) => {
  if (!ioInstance || !userId) return false;
  ioInstance.to(`user:${String(userId)}`).emit(event, payload);
  return true;
};

module.exports = { setIO, emitToUser };
