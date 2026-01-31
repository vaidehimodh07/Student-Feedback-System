const express = require("express");
const router = express.Router();
const {
  getAllDebug,
  createFeedback,
  updateFeedback,
  deleteFeedback,
  getFeedbackForm,
  getFeedbacksBySemester,
  submitFeedback,
  getFeedbackStatus,
  getFacultyFeedbacks,
  getStudentFeedbackStatus,
  getStudentResponses,
  getDistinctSemesters,
  getViewFeedbackExport,
  getCOAttainmentExport
} = require("../controllers/feedbackController");

router.get("/debug/all", getAllDebug);
router.post("/create", createFeedback);
router.get("/semesters", getDistinctSemesters);
router.get("/student-responses", getStudentResponses);
router.get("/student-status", getStudentFeedbackStatus);
router.put("/update/:feedbackId", updateFeedback);
router.delete("/delete/:feedbackId", deleteFeedback);
router.get("/form", getFeedbackForm);
router.get("/", getFeedbacksBySemester);
router.post("/submit", submitFeedback);
router.get("/status", getFeedbackStatus);
router.get("/student-status", getStudentFeedbackStatus);
router.get("/faculty/:facultyId", getFacultyFeedbacks);
router.get("/student-responses", getStudentResponses);
router.get("/export/view-feedback", getViewFeedbackExport);
router.get("/export/co-attainment", getCOAttainmentExport);

module.exports = router;
