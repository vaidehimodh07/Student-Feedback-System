import supabase from "../config/supabase.js";
import { serializeRecord } from "../utils/serializeRecord.js";

// Fetch notifications for a user
export const getNotifications = async (req, res) => {
    try {
        const { recipientType, recipientId } = req.params;
        console.log(`[GET] Notifications for ${recipientType}: ${recipientId}`);

        // Migration to Supabase
        const { data: notifications, error } = await supabase
            .from('notifications')
            .select('*')
            .eq('recipientType', recipientType)
            .eq('recipientId', recipientId)
            .order('created_at', { ascending: false })
            .limit(50);

        if (error) throw error;
        res.json(serializeRecord(notifications));
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// Mark single notification as read
export const markAsRead = async (req, res) => {
    try {
        const { notificationId } = req.params;

        // Migration to Supabase
        const { error } = await supabase
            .from('notifications')
            .update({ isRead: true })
            .eq('id', notificationId);

        if (error) throw error;
        res.json({ message: "Notification marked as read" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// Mark all notifications for a user as read
export const markAllAsRead = async (req, res) => {
    try {
        const { recipientType, recipientId } = req.params;

        // Migration to Supabase
        const { error } = await supabase
            .from('notifications')
            .update({ isRead: true })
            .eq('recipientType', recipientType)
            .eq('recipientId', recipientId)
            .eq('isRead', false);

        if (error) throw error;
        res.json({ message: "All notifications marked as read" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// Get unread count
export const getUnreadCount = async (req, res) => {
    try {
        const { recipientType, recipientId } = req.params;
        console.log(`[GET] Unread Count for ${recipientType}: ${recipientId}`);

        // Migration to Supabase
        const { count, error } = await supabase
            .from('notifications')
            .select('*', { count: 'exact', head: true })
            .eq('recipientType', recipientType)
            .eq('recipientId', recipientId)
            .eq('isRead', false);

        if (error) throw error;
        res.json({ unreadCount: count });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const sendReminderNotifications = async (req, res) => {
    try {
        const {
            recipientIds,
            title,
            message,
            type = "reminder",
            relatedId = null
        } = req.body;

        if (!Array.isArray(recipientIds) || recipientIds.length === 0) {
            return res.status(400).json({ error: "recipientIds must be a non-empty array" });
        }

        if (!title || !message) {
            return res.status(400).json({ error: "title and message are required" });
        }

        const notifications = [];
        for (const recipientId of recipientIds) {
            const notification = await createNotification({
                recipientType: "student",
                recipientId,
                type,
                title,
                message,
                relatedId
            });
            if (notification) notifications.push(notification);
        }

        res.status(201).json({
            message: "Reminder notifications sent",
            count: notifications.length,
            notifications: serializeRecord(notifications)
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// Helper function to create notification (Internal)
export const createNotification = async (data) => {
    try {
        // Migration to Supabase
        const { data: notification, error } = await supabase
            .from('notifications')
            .insert([{
                ...data,
                recipientTypeModel: data.recipientType === "student" ? "Student" : "Faculty"
            }])
            .select()
            .single();

        if (error) throw error;
        return notification;
    } catch (err) {
        console.error("Error creating notification:", err);
    }
};
