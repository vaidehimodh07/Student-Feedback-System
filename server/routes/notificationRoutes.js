import { Hono } from 'hono';
import { toHono } from '../utils/honoAdapter.js';
import {
  getNotifications,
  markAsRead,
  markAllAsRead,
  getUnreadCount,
  sendReminderNotifications,
} from '../controllers/notificationController.js';

const router = new Hono();

router.post('/reminders', toHono(sendReminderNotifications));
router.get('/unread-count/:recipientType/:recipientId', toHono(getUnreadCount));
router.get('/:recipientType/:recipientId', toHono(getNotifications));
router.put('/read/:notificationId', toHono(markAsRead));
router.put('/read-all/:recipientType/:recipientId', toHono(markAllAsRead));

export default router;
