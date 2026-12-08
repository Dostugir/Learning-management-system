/**
 * SmartLearn LMS - Live notification socket
 * Connects with the signed-in user's JWT; the server places the socket in the
 * user's private room, so only that user's events arrive here.
 */
import { useEffect } from 'react';
import { io } from 'socket.io-client';
import { getBackendOrigin } from './mediaTranscript';

let socket = null;
let currentToken = null;

const getSocket = (token) => {
  if (socket && currentToken === token) return socket;
  if (socket) socket.disconnect();
  currentToken = token;
  socket = io(getBackendOrigin(), {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnectionDelay: 2000,
    reconnectionDelayMax: 15000,
  });
  return socket;
};

export const disconnectSocket = () => {
  if (socket) socket.disconnect();
  socket = null;
  currentToken = null;
};

/** Subscribe to a server event for the signed-in user. */
export const useLiveEvent = (enabled, event, handler) => {
  useEffect(() => {
    const token = localStorage.getItem('smartlearn_token');
    if (!enabled || !token) return undefined;
    const s = getSocket(token);
    s.on(event, handler);
    return () => {
      s.off(event, handler);
    };
  }, [enabled, event, handler]);
};
