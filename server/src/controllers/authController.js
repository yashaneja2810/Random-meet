import bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';
import { supabase } from '../config/database.js';
import { sessions } from '../config/redis.js';
import { generateToken } from '../middleware/auth.js';

// Register new user
export const register = async (req, res) => {
  try {
    const { username, password, email } = req.body;

    // Check if username exists
    const { data: existingUser } = await supabase
      .from('users')
      .select('username')
      .eq('username', username)
      .single();

    if (existingUser) {
      return res.status(409).json({ error: 'Username already taken' });
    }

    // Check if email exists (if provided)
    if (email) {
      const { data: existingEmail } = await supabase
        .from('users')
        .select('email')
        .eq('email', email)
        .single();

      if (existingEmail) {
        return res.status(409).json({ error: 'Email already registered' });
      }
    }

    // Hash password
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    // Create user
    const { data: newUser, error } = await supabase
      .from('users')
      .insert([{
        username,
        password_hash: passwordHash,
        email: email || null
      }])
      .select('id, username, email, profile_image_url, bio, created_at')
      .single();

    if (error) {
      console.error('User creation error:', error);
      return res.status(500).json({ error: 'Failed to create user' });
    }

    // Create session
    const sessionId = uuidv4();
    await sessions.set(sessionId, newUser.id);

    // Generate JWT
    const token = generateToken(newUser.id, sessionId);

    res.status(201).json({
      message: 'User registered successfully',
      token,
      user: newUser
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'Registration failed' });
  }
};

// Login user
export const login = async (req, res) => {
  try {
    const { username, password } = req.body;

    // Find user
    const { data: user, error } = await supabase
      .from('users')
      .select('id, username, email, password_hash, profile_image_url, bio, created_at')
      .eq('username', username)
      .single();

    if (error || !user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.password_hash);

    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Create session
    const sessionId = uuidv4();
    await sessions.set(sessionId, user.id);

    // Generate JWT
    const token = generateToken(user.id, sessionId);

    // Update last_seen
    await supabase
      .from('users')
      .update({ last_seen: new Date().toISOString() })
      .eq('id', user.id);

    // Remove password hash from response
    const { password_hash, ...userWithoutPassword } = user;

    res.json({
      message: 'Login successful',
      token,
      user: userWithoutPassword
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
};

// Logout user
export const logout = async (req, res) => {
  try {
    const { sessionId } = req;

    // Delete session from Redis
    await sessions.delete(sessionId);

    res.json({ message: 'Logout successful' });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ error: 'Logout failed' });
  }
};

// Request password recovery
export const requestPasswordRecovery = async (req, res) => {
  try {
    const { email } = req.body;

    // Find user by email
    const { data: user } = await supabase
      .from('users')
      .select('id, username, email')
      .eq('email', email)
      .single();

    // Always return success to prevent email enumeration
    if (!user) {
      return res.json({ 
        message: 'If the email exists, a recovery link has been sent' 
      });
    }

    // Generate recovery token
    const recoveryToken = uuidv4();
    
    // Store token in Redis with 1 hour expiration
    await sessions.set(`recovery:${recoveryToken}`, user.id, 60 * 60);

    // TODO: Send email with recovery link
    // For now, return token in development (remove in production)
    if (process.env.NODE_ENV === 'development') {
      return res.json({ 
        message: 'Recovery token generated',
        token: recoveryToken, // Only for development
        username: user.username
      });
    }

    res.json({ 
      message: 'If the email exists, a recovery link has been sent' 
    });
  } catch (error) {
    console.error('Password recovery error:', error);
    res.status(500).json({ error: 'Recovery request failed' });
  }
};

// Reset password with token
export const resetPassword = async (req, res) => {
  try {
    const { token, newPassword } = req.body;

    // Get user ID from token
    const userId = await sessions.get(`recovery:${token}`);

    if (!userId) {
      return res.status(400).json({ error: 'Invalid or expired recovery token' });
    }

    // Hash new password
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(newPassword, saltRounds);

    // Update password
    const { error } = await supabase
      .from('users')
      .update({ password_hash: passwordHash })
      .eq('id', userId);

    if (error) {
      console.error('Password update error:', error);
      return res.status(500).json({ error: 'Failed to reset password' });
    }

    // Delete recovery token
    await sessions.delete(`recovery:${token}`);

    res.json({ message: 'Password reset successful' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ error: 'Password reset failed' });
  }
};

// Verify token (check if user is authenticated)
export const verifyToken = async (req, res) => {
  res.json({ 
    valid: true, 
    user: req.user 
  });
};
