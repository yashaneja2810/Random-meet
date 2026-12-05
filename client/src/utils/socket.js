import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

let socket = null;

export const initializeSocket = (token) => {
  if (socket) {
    if (socket.auth?.token === token) {
      if (!socket.connected && !socket.active) socket.connect();
      return socket;
    }

    socket.disconnect();
    socket = null;
  }

  socket = io(SOCKET_URL, {
    auth: { token },
    autoConnect: false,
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    reconnectionAttempts: 5,
  });

  socket.on('connect', () => {
    console.log('✅ Socket connected:', socket.id);
  });

  socket.on('disconnect', (reason) => {
    console.log('❌ Socket disconnected:', reason);
  });

  socket.on('connect_error', (error) => {
    console.error('Socket connection error:', error);
  });

  socket.connect();
  return socket;
};

export const getSocket = () => {
  if (!socket) {
    throw new Error('Socket not initialized. Call initializeSocket first.');
  }
  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};

// Socket event helpers
export const socketEmit = (event, data) => {
  if (socket?.connected) {
    socket.emit(event, data);
  } else {
    console.error('Socket not connected');
  }
};

export const socketOn = (event, callback) => {
  if (socket) {
    socket.on(event, callback);
  }
};

export const socketOff = (event, callback) => {
  if (socket) {
    socket.off(event, callback);
  }
};

export default { initializeSocket, getSocket, disconnectSocket, socketEmit, socketOn, socketOff };
