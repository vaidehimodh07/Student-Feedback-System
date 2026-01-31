// Server reloaded at: 2026-01-22T12:28:30
const express = require("express");
const cors = require("cors");
require("dotenv").config();
const connectDB = require("./config/db");

// ✅ CONNECT TO DATABASE
connectDB();

// ✅ IMPORT ROUTES
const studentRoutes = require("./routes/studentRoutes");
const facultyRoutes = require("./routes/facultyRoutes");
const feedbackRoutes = require("./routes/feedbackRoutes");
const quizRoutes = require("./routes/quizRoutes");
const notificationRoutes = require("./routes/notificationRoutes");

const app = express();

// ✅ MIDDLEWARE
app.use(cors());
app.use(express.json({ limit: "50mb" }));

// ✅ ROUTES
app.use("/api/students", studentRoutes);
app.use("/api/faculty", facultyRoutes);
app.use("/api/feedback", feedbackRoutes);
app.use("/api/quiz", quizRoutes);
app.use("/api/notifications", notificationRoutes);

// ✅ SERVER START
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
