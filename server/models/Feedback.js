const mongoose = require("mongoose");

const questionSchema = new mongoose.Schema({
  question: String,
  type: String,
  stats: {
    1: { type: Number, default: 0 },
    2: { type: Number, default: 0 },
    3: { type: Number, default: 0 },
    4: { type: Number, default: 0 },
    5: { type: Number, default: 0 }
  }
});

const feedbackSchema = new mongoose.Schema(
  {
    facultyId: { type: String, required: true },
    // "indirect-attainment" | "faculty"
    type: { type: String, enum: ["indirect-attainment", "faculty"], default: "faculty" },

    // Required for "indirect-attainment", optional for "faculty"
    semester: String,
    subject: String,
    division: String,
    admissionYear: String, // e.g., "2021"
    academicTerm: String,  // e.g., "Odd", "Even"

    questions: [questionSchema],
    totalResponses: { type: Number, default: 0 },

    // Status: "draft" or "published"
    status: { type: String, enum: ["draft", "published"], default: "published" }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Feedback", feedbackSchema);
