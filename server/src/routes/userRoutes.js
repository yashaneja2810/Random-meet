import express from 'express';
import {
  getProfile,
  getUserById,
  updateProfile,
  uploadProfileImage,
  searchUsers,
  getUserStats
} from '../controllers/userController.js';
import {
  updateProfileValidation,
  searchUsersValidation
} from '../middleware/validation.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

// Profile routes
router.get('/profile', getProfile);
router.put('/profile', updateProfileValidation, updateProfile);
router.post('/upload-avatar', uploadProfileImage);

// User routes
router.get('/search', searchUsersValidation, searchUsers);
router.get('/stats', getUserStats);
router.get('/:id', getUserById);

export default router;
