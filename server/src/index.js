import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';

// Import configurations
import { testConnection } from './config/database.js';
import redis from './config/redis.js';

// Import routes
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import friendRoutes from './routes/friendRoutes.js';
import messageRoutes from './routes/messageRoutes.js';
import discoveryRoutes from './routes/discoveryRoutes.js';

// Import socket handler
import { initializeSocket } from './socket/socketHandler.js';

// Load environment variables
dotenv.config();

const app = express();
const httpServer = createServer(app);

const normalizeOrigin = (origin) => {
  try {
    return new URL(origin).origin;
  } catch {
    throw new Error(`Invalid origin in CLIENT_URL: ${origin}`);
  }
};

const clientOrigins = new Set(
  (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
    .map(normalizeOrigin)
);

if (process.env.NODE_ENV !== 'production') {
  for (const host of ['localhost', '127.0.0.1']) {
    for (const port of [5173, 5174]) {
      clientOrigins.add(`http://${host}:${port}`);
    }
  }
}

const corsOptions = {
  origin: [...clientOrigins],
  credentials: true
};

// Initialize Socket.io with CORS
const io = new Server(httpServer, {
  cors: { ...corsOptions, methods: ['GET', 'POST'] },
  pingTimeout: 60000,
  pingInterval: 25000
});

// Middleware
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' }
}));

app.use(cors(corsOptions));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date().toISOString(),
    service: 'Random Meet API'
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/friends', friendRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/discovery', discoveryRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Global error:', err);
  
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  });
});

// Initialize Socket.io
initializeSocket(io);

// Make io globally accessible for helper functions
global.io = io;

// Start server
const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    // Test database connection
    if (!(await testConnection())) {
      throw new Error('Supabase connection check failed');
    }
    
    await redis.ping();
    console.log('✅ Redis connection check passed');

    httpServer.listen(PORT, () => {
      console.log(`
╔══════════════════════════════════════╗
║   Random Meet Server Running 🚀      ║
╠══════════════════════════════════════╣
║  Port:        ${PORT}                     ║
║  Environment: ${process.env.NODE_ENV || 'development'}           ║
║  API:         http://localhost:${PORT}  ║
║  Socket.io:   Connected              ║
╚══════════════════════════════════════╝
      `);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
};

// Handle graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully...');
  
  httpServer.close(() => {
    console.log('HTTP server closed');
  });
  
  await redis.quit();
  console.log('Redis connection closed');
  
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully...');
  
  httpServer.close(() => {
    console.log('HTTP server closed');
  });
  
  await redis.quit();
  console.log('Redis connection closed');
  
  process.exit(0);
});

// Start the server
startServer();

export { app, httpServer, io };
