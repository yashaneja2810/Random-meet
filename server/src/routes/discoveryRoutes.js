import express from 'express';
import {
  getNextUser,
  skipUser,
  likeUser,
  blockUser,
  getDiscoveryStats
} from '../controllers/discoveryController.js';
import { skipUserValidation } from '../middleware/validation.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

// Discovery routes
router.get('/next', getNextUser);
router.get('/stats', getDiscoveryStats);
router.post('/skip', skipUserValidation, skipUser);
router.post('/like', likeUser);
router.post('/block', blockUser);

export default router;
