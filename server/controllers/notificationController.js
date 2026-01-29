const Notification = require("../models/Notification");

// Fetch notifications for a user
exports.getNotifications = async (req, res) => {
    try {
        const { recipientType, recipientId } = req.params;
        console.log(`[GET] Notifications for ${recipientType}: ${recipientId}`);
        const notifications = await Notification.find({
            recipientType,
            recipientId
        }).sort({ createdAt: -1 }).limit(50); // Get latest 50

        res.json(notifications);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// Mark single notification as read
exports.markAsRead = async (req, res) => {
    try {
        const { notificationId } = req.params;
        await Notification.findByIdAndUpdate(notificationId, { isRead: true });
        res.json({ message: "Notification marked as read" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// Mark all notifications for a user as read
exports.markAllAsRead = async (req, res) => {
    try {
        const { recipientType, recipientId } = req.params;
        await Notification.updateMany(
            { recipientType, recipientId, isRead: false },
            { isRead: true }
        );
        res.json({ message: "All notifications marked as read" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// Get unread count
exports.getUnreadCount = async (req, res) => {
    try {
        const { recipientType, recipientId } = req.params;
        console.log(`[GET] Unread Count for ${recipientType}: ${recipientId}`);
        const count = await Notification.countDocuments({
            recipientType,
            recipientId,
            isRead: false
        });
        res.json({ unreadCount: count });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// Helper function to create notification (Internal)
exports.createNotification = async (data) => {
    try {
        const notification = new Notification({
            ...data,
            recipientTypeModel: data.recipientType === "student" ? "Student" : "Faculty"
        });
        await notification.save();
        return notification;
    } catch (err) {
        console.error("Error creating notification:", err);
    }
};
