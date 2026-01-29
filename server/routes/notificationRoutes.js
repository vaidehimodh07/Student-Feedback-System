const express = require("express");
const router = express.Router();
const {
    getNotifications,
    markAsRead,
    markAllAsRead,
    getUnreadCount
} = require("../controllers/notificationController");

router.get("/unread-count/:recipientType/:recipientId", getUnreadCount);
router.get("/:recipientType/:recipientId", getNotifications);
router.put("/read/:notificationId", markAsRead);
router.put("/read-all/:recipientType/:recipientId", markAllAsRead);

module.exports = router;
