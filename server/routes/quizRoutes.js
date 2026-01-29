const express = require("express");
const router = express.Router();
const {
    createQuiz,
    getQuizzesBySemester,
    getFacultyQuizzes,
    submitQuiz,
    getQuizResults,
    updateQuiz,
    deleteQuiz
} = require("../controllers/quizController");

router.post("/create", createQuiz);
router.get("/", getQuizzesBySemester);
router.get("/faculty/:facultyId", getFacultyQuizzes);
router.post("/submit", submitQuiz);
router.get("/results/:quizId", getQuizResults);
router.put("/update/:id", updateQuiz);
router.delete("/delete/:id", deleteQuiz);

module.exports = router;
