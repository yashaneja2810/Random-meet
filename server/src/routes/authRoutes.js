import express from 'express';
import {
  register,
  login,
  logout,
  requestPasswordRecovery,
  resetPassword,
  verifyToken
} from '../controllers/authController.js';
import {
  registerValidation,
  loginValidation,
  passwordRecoveryValidation,
  passwordResetValidation
} from '../middleware/validation.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// Public routes
router.post('/register', registerValidation, register);
router.post('/login', loginValidation, login);
router.post('/recover', passwordRecoveryValidation, requestPasswordRecovery);
router.post('/reset', passwordResetValidation, resetPassword);

// Protected routes
router.post('/logout', authenticateToken, logout);
router.get('/verify', authenticateToken, verifyToken);

export default router;
