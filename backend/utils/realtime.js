/**
 * SmartLearn LMS - Real-time (Socket.io) bridge
 *
 * server.js registers the io instance once; anything in the backend can then
 * push an event to a single user's private room without needing `req`.
 */
let ioInstance = null;

const setIO = (io) => {
  ioInstance = io;
};

const getIO = () => ioInstance;

const emitToUser = (userId, event, payload) => {
  if (!ioInstance || !userId) return false;
  ioInstance.to(`user:${String(userId)}`).emit(event, payload);
  return true;
};

const emitToRole = (role, event, payload) => {
  if (!ioInstance || !role) return false;
  ioInstance.to(`role:${role}`).emit(event, payload);
  return true;
};

module.exports = { setIO, getIO, emitToUser, emitToRole };
