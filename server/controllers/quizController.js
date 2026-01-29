const Quiz = require("../models/Quiz");
const QuizResponse = require("../models/QuizResponse");
const Student = require("../models/Student");
const Faculty = require("../models/Faculty");
const { normalizeSemester, toSemFormat } = require("../utils/normalization");
const { createNotification } = require("./notificationController");

/* ===== CREATE QUIZ (FACULTY) ===== */
exports.createQuiz = async (req, res) => {
    try {
        console.log("Creating Quiz:", req.body);
        const quiz = new Quiz(req.body);
        await quiz.save();


        res.status(201).json({ message: "Quiz created successfully", quiz });
    } catch (err) {
        console.error("Create Quiz Error:", err);
        res.status(400).json({ error: err.message });
    }
};

/* ===== GET QUIZZES FOR STUDENT (BY SEMESTER) ===== */
exports.getQuizzesBySemester = async (req, res) => {
    try {
        const { semester } = req.query;
        console.log("Fetching quizzes for semester:", semester);

        if (!semester) {
            return res.status(400).json({ error: "Semester is required" });
        }

        const semNum = normalizeSemester(semester);
        const semFormat = toSemFormat(semester);

        const quizzes = await Quiz.find({
            $or: [{ semester: semNum }, { semester: semFormat }, { semester: semester }],
            isActive: true,
            status: "published"
        });
        res.json(quizzes);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

/* ===== GET QUIZZES BY FACULTY ID ===== */
exports.getFacultyQuizzes = async (req, res) => {
    try {
        const { facultyId } = req.params;
        const quizzes = await Quiz.find({ facultyId }).sort({ createdAt: -1 });
        res.json(quizzes);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

/* ===== SUBMIT QUIZ (STUDENT) ===== */
exports.submitQuiz = async (req, res) => {
    try {
        const { quizId, studentId, answers } = req.body;

        const quiz = await Quiz.findById(quizId);
        if (!quiz) return res.status(404).json({ error: "Quiz not found" });

        // Check for existing submission
        const existing = await QuizResponse.findOne({ quizId, studentId });
        if (existing) return res.status(400).json({ error: "You have already submitted this quiz" });

        let score = 0;
        const processedAnswers = []; // Store answers in order

        quiz.questions.forEach((q, index) => {
            const studentAns = answers[index];
            processedAnswers.push(studentAns || ""); // Store empty string if skipped
            if (studentAns === q.correctAnswer) {
                score++;
            }
        });

        const response = new QuizResponse({
            studentId,
            quizId,
            score,
            total: quiz.questions.length,
            answers: processedAnswers
        });

        await response.save();


        res.json({ message: "Quiz submitted", score, total: quiz.questions.length });

    } catch (err) {
        console.error("Submit Quiz Error:", err);
        res.status(500).json({ error: err.message });
    }
};

/* ===== GET QUIZ RESULTS (ANALYTICS) ===== */
exports.getQuizResults = async (req, res) => {
    try {
        const { quizId } = req.params;

        // 1. Get the Quiz to know the semester
        const quiz = await Quiz.findById(quizId);
        if (!quiz) return res.status(404).json({ error: "Quiz not found" });

        // 2. Normalize semester for Student query (e.g., "Sem 5" -> "5")
        const studentSemester = normalizeSemester(quiz.semester);

        // 3. Get all students of that semester (for absent/present status)
        const allStudents = await Student.find({ semester: studentSemester }).select("name enrollment");

        // 4. Get all responses
        const responses = await QuizResponse.find({ quizId }).populate("studentId", "name enrollment");

        // 4. Merge data
        const analytics = allStudents.map(student => {
            const response = responses.find(r => r.studentId && r.studentId._id.toString() === student._id.toString());

            if (response) {
                // Determine correctness per question
                const details = quiz.questions.map((q, i) => ({
                    question: q.question,
                    selected: response.answers[i],
                    correct: q.correctAnswer,
                    isCorrect: response.answers[i] === q.correctAnswer
                }));

                return {
                    _id: student._id,
                    enrollment: student.enrollment,
                    name: student.name,
                    status: "Present",
                    score: response.score,
                    total: response.total,
                    details
                };
            } else {
                return {
                    _id: student._id,
                    enrollment: student.enrollment,
                    name: student.name,
                    status: "Absent",
                    score: "-",
                    total: quiz.questions.length,
                    details: []
                };
            }
        });

        res.json({ quizTitle: quiz.title, analytics });

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

/* ===== UPDATE QUIZ (FACULTY) ===== */
exports.updateQuiz = async (req, res) => {
    try {
        const { id } = req.params;
        const updatedQuiz = await Quiz.findByIdAndUpdate(id, req.body, { new: true });


        res.json({ message: "Quiz updated successfully", quiz: updatedQuiz });
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
};

/* ===== DELETE QUIZ (FACULTY) ===== */
exports.deleteQuiz = async (req, res) => {
    try {
        const { id } = req.params;
        await Quiz.findByIdAndDelete(id);
        res.json({ message: "Quiz deleted successfully" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};
