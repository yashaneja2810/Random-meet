import jwt from 'jsonwebtoken';
import { sessions } from '../config/redis.js';
import { supabase } from '../config/database.js';

// Verify JWT token and attach user to request
export const authenticateToken = async (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
      return res.status(401).json({ error: 'Access token required' });
    }

    // Verify JWT
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Check if session exists in Redis
    const userId = await sessions.get(decoded.sessionId);
    
    if (!userId || userId !== decoded.userId) {
      return res.status(401).json({ error: 'Invalid or expired session' });
    }

    // Fetch user from database
    const { data: user, error } = await supabase
      .from('users')
      .select('id, username, email, profile_image_url, bio, is_online, created_at')
      .eq('id', userId)
      .single();

    if (error || !user) {
      return res.status(401).json({ error: 'User not found' });
    }

    // Extend session
    await sessions.extend(decoded.sessionId);

    // Attach user to request
    req.user = user;
    req.sessionId = decoded.sessionId;
    
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({ error: 'Invalid token' });
    }
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired' });
    }
    
    console.error('Auth middleware error:', error);
    return res.status(500).json({ error: 'Authentication failed' });
  }
};

// Optional authentication (doesn't fail if no token)
export const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      return next();
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const userId = await sessions.get(decoded.sessionId);
    
    if (userId && userId === decoded.userId) {
      const { data: user } = await supabase
        .from('users')
        .select('id, username, email, profile_image_url, bio, is_online, created_at')
        .eq('id', userId)
        .single();

      if (user) {
        req.user = user;
        req.sessionId = decoded.sessionId;
      }
    }
    
    next();
  } catch (error) {
    // If optional auth fails, just continue without user
    next();
  }
};

// Generate JWT token
export const generateToken = (userId, sessionId) => {
  return jwt.sign(
    { userId, sessionId },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};
