import express from 'express';
import {
  getMessages,
  sendMessage,
  getConversations,
  getUnreadCount,
  markAsRead
} from '../controllers/messageController.js';
import {
  sendMessageValidation,
  getMessagesValidation
} from '../middleware/validation.js';
import { authenticateToken } from '../middleware/auth.js';

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

// Message routes
router.get('/conversations', getConversations);
router.get('/unread', getUnreadCount);
router.get('/:userId', getMessagesValidation, getMessages);
router.post('/', sendMessageValidation, sendMessage);
router.put('/read', markAsRead);

export default router;
