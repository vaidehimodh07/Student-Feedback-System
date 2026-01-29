const mongoose = require("mongoose");

const quizQuestionSchema = new mongoose.Schema({
    question: { type: String, required: true },
    options: [{ type: String, required: true }], // Array of 4 options
    correctAnswer: { type: String, required: true } // The correct option string
});

const quizSchema = new mongoose.Schema(
    {
        facultyId: { type: String, required: true },
        title: { type: String, required: true },
        semester: { type: String, required: true }, // Assigned to a semester
        subject: { type: String, required: true },
        questions: [quizQuestionSchema],
        status: { type: String, enum: ["draft", "published"], default: "published" },
        isActive: { type: Boolean, default: true }
    },
    { timestamps: true }
);

module.exports = mongoose.model("Quiz", quizSchema);
