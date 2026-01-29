const mongoose = require("mongoose");

const quizResponseSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "Student", required: true },
    quizId: { type: mongoose.Schema.Types.ObjectId, ref: "Quiz", required: true },
    score: { type: Number, required: true },
    total: { type: Number, required: true },
    answers: [{ type: String }], // Array of selected options. Index corresponds to question index.
    submittedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// Prevent multiple submissions
quizResponseSchema.index({ studentId: 1, quizId: 1 }, { unique: true });

module.exports = mongoose.model("QuizResponse", quizResponseSchema);
