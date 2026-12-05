import express from 'express';
import {
  getFriends,
  getPendingRequests,
  sendFriendRequest,
  acceptFriendRequest,
  rejectFriendRequest,
  removeFriend,
  checkFriendshipStatus
} from '../controllers/friendController.js';
import {
  friendRequestValidation,
  friendActionValidation,
  friendStatusValidation
} from '../middleware/validation.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

// Friend list and requests
router.get('/', getFriends);
router.get('/requests', getPendingRequests);
router.get('/status/:userId', friendStatusValidation, checkFriendshipStatus);

// Friend actions
router.post('/request', friendRequestValidation, sendFriendRequest);
router.put('/:id/accept', friendActionValidation, acceptFriendRequest);
router.delete('/:id/reject', friendActionValidation, rejectFriendRequest);
router.delete('/:id', friendActionValidation, removeFriend);

export default router;
