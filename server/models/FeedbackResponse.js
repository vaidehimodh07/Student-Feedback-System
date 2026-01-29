const mongoose = require("mongoose");

const feedbackResponseSchema = new mongoose.Schema(
    {
        studentId: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
        feedbackId: { type: mongoose.Schema.Types.ObjectId, ref: "Feedback" },
        type: { type: String, required: true }, // "indirect-attainment" | "faculty"
        semester: String,
        subject: String, // Only for indirect-attainment
        answers: [mongoose.Schema.Types.Mixed], // Can be numbers or text
    },
    { timestamps: true }
);

// Prevent duplicate submissions for same feedback form
feedbackResponseSchema.index({ studentId: 1, feedbackId: 1 }, { unique: true });

module.exports = mongoose.model("FeedbackResponse", feedbackResponseSchema);
