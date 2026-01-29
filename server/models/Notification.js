const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema({
    recipientType: {
        type: String,
        enum: ["student", "faculty"],
        required: true
    },
    recipientId: {
        type: mongoose.Schema.Types.ObjectId,
        required: true,
        refPath: 'recipientTypeModel'
    },
    recipientTypeModel: {
        type: String,
        required: true,
        enum: ['Student', 'Faculty']
    },
    type: {
        type: String,
        required: true
    },
    title: {
        type: String,
        required: true
    },
    message: {
        type: String,
        required: true
    },
    isRead: {
        type: Boolean,
        default: false
    },
    relatedId: {
        type: mongoose.Schema.Types.ObjectId
    }
}, { timestamps: true });

module.exports = mongoose.model("Notification", notificationSchema);
