import supabase from "../config/supabase.js";
import { normalizeSemester, toSemFormat } from "../utils/normalization.js";
import { createNotification } from "./notificationController.js";
import { serializeRecord } from "../utils/serializeRecord.js";

/* ===== CREATE QUIZ (FACULTY) ===== */
export const createQuiz = async (req, res) => {
    try {
        console.log("Creating Quiz:", req.body);
        const { facultyId } = req.body;
        if (!facultyId) {
            console.error("[createQuiz] Rejected: facultyId missing from request body.");
            return res.status(401).json({ error: "Faculty session invalid — please log in again." });
        }

        const payload = {
            isActive: req.body.status === "draft" ? false : req.body.isActive ?? true,
            ...req.body
        };

        // Migration to Supabase
        const { data: quiz, error } = await supabase
            .from('quizzes')
            .insert([payload])
            .select()
            .single();

        if (error) throw new Error(typeof error === 'string' ? error : JSON.stringify(error));

        res.status(201).json({ message: "Quiz created successfully", quiz: serializeRecord(quiz) });
    } catch (err) {
        console.error("Create Quiz Error:", err);
        res.status(500).json({ error: "Failed to create quiz. Please try again.", detail: err.message });
    }
};

/* ===== GET QUIZZES FOR STUDENT (BY SEMESTER) ===== */
export const getQuizzesBySemester = async (req, res) => {
    try {
        const { semester, studentId } = req.query;
        if (!semester) return res.status(400).json({ error: "Semester is required" });

        const semNum = normalizeSemester(semester);
        const semFormat = toSemFormat(semester);

        // STRICT academic-year scoping: a student only sees quizzes created
        // for the academic year they are currently in, so a previous year's
        // quiz never leaks into new-year students' accounts. A student with
        // no academicYear assigned sees nothing.
        let quizQuery = supabase
            .from('quizzes')
            .select('*')
            .or(`semester.eq.${semNum},semester.eq.${semFormat},semester.eq.${semester}`)
            .eq('isActive', true)
            .eq('status', 'published');

        if (studentId) {
            const { data: studentRow } = await supabase
                .from("students")
                .select("academicYear")
                .eq("id", studentId)
                .maybeSingle();
            const studentAcademicYear = studentRow?.academicYear || "";
            if (!studentAcademicYear) return res.json([]);
            quizQuery = quizQuery.eq('academicYear', studentAcademicYear);
        }

        // Migration to Supabase
        const { data: quizzes, error } = await quizQuery;

        if (error) throw error;

        let enrichedQuizzes = quizzes;
        if (studentId && quizzes.length > 0) {
            const quizIds = quizzes.map((item) => item.id);
            const { data: responses, error: responseError } = await supabase
                .from('quiz_responses')
                .select('*')
                .eq('studentId', studentId)
                .in('quizId', quizIds);

            if (responseError) throw responseError;

            const responseMap = new Map(responses.map((item) => [item.quizId, item]));
            enrichedQuizzes = quizzes.map((item) => ({
                ...item,
                submission: responseMap.get(item.id) || null
            }));
        }

        res.json(serializeRecord(enrichedQuizzes));
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

/* ===== GET QUIZZES BY FACULTY ID ===== */
export const getFacultyQuizzes = async (req, res) => {
    try {
        const { facultyId } = req.params;
        const { status } = req.query;

        // Migration to Supabase
        let queryBuilder = supabase
            .from('quizzes')
            .select('*')
            .eq('facultyId', facultyId)
            .order('created_at', { ascending: false });

        if (status) {
            queryBuilder = queryBuilder.eq('status', status);
        }

        const { data: quizzes, error } = await queryBuilder;

        if (error) throw error;
        res.json(serializeRecord(quizzes));
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

/* ===== SUBMIT QUIZ (STUDENT) ===== */
export const submitQuiz = async (req, res) => {
    try {
        const { quizId, studentId, answers } = req.body;

        // Migration to Supabase
        const { data: quiz, error: fbError } = await supabase
            .from('quizzes')
            .select('*')
            .eq('id', quizId)
            .single();

        if (fbError || !quiz) return res.status(404).json({ error: "Quiz not found" });

        // Check for existing submission
        const { data: existing, error: existError } = await supabase
            .from('quiz_responses')
            .select('id')
            .eq('quizId', quizId)
            .eq('studentId', studentId)
            .maybeSingle();

        if (existing) return res.status(400).json({ error: "You have already submitted this quiz" });

        let score = 0;
        const processedAnswers = quiz.questions.map((q, index) => {
            const studentAns = answers[index] || "";
            if (studentAns === q.correctAnswer) score++;
            return studentAns;
        });

        const { error: resError } = await supabase
            .from('quiz_responses')
            .insert([{
                studentId,
                quizId,
                score,
                total: quiz.questions.length,
                answers: processedAnswers
            }]);

        if (resError) throw resError;

        res.json({ message: "Quiz submitted", score, total: quiz.questions.length });

    } catch (err) {
        console.error("Submit Quiz Error:", err);
        res.status(500).json({ error: err.message });
    }
};

/* ===== GET QUIZ RESULTS (ANALYTICS) ===== */
export const getQuizResults = async (req, res) => {
    try {
        const { quizId } = req.params;
        const { studentId } = req.query;

        // Migration to Supabase
        const { data: quiz, error: qError } = await supabase
            .from('quizzes')
            .select('*')
            .eq('id', quizId)
            .single();

        if (qError || !quiz) return res.status(404).json({ error: "Quiz not found" });

        if (studentId) {
            const { data: response, error: responseError } = await supabase
                .from('quiz_responses')
                .select('*')
                .eq('quizId', quizId)
                .eq('studentId', studentId)
                .maybeSingle();

            if (responseError) throw responseError;
            if (!response) return res.status(404).json({ error: "Quiz response not found" });

            return res.json(serializeRecord(response));
        }

        const studentSemester = normalizeSemester(quiz.semester);

        const { data: allStudents, error: sError } = await supabase
            .from('students')
            .select('id, name, enrollment')
            .eq('semester', studentSemester);

        if (sError) throw sError;

        const { data: responses, error: rError } = await supabase
            .from('quiz_responses')
            .select('*')
            .eq('quizId', quizId);

        if (rError) throw rError;

        const analytics = allStudents.map(student => {
            const response = responses.find(r => r.studentId === student.id);

            if (response) {
                const details = quiz.questions.map((q, i) => ({
                    question: q.question,
                    selected: response.answers[i],
                    correct: q.correctAnswer,
                    isCorrect: response.answers[i] === q.correctAnswer
                }));

                return {
                    _id: student.id,
                    enrollment: student.enrollment,
                    name: student.name,
                    status: "Present",
                    score: response.score,
                    total: response.total,
                    details
                };
            } else {
                return {
                    _id: student.id,
                    enrollment: student.enrollment,
                    name: student.name,
                    status: "Absent",
                    score: "-",
                    total: quiz.questions.length,
                    details: []
                };
            }
        });

        const presentStudents = analytics.filter((item) => item.status === "Present");
        const classAverage = presentStudents.length
            ? presentStudents.reduce((sum, item) => sum + item.score, 0) / presentStudents.length
            : 0;

        res.json({
            quizTitle: quiz.title,
            subject: quiz.subject,
            totalQuestions: quiz.questions.length,
            classAverage,
            analytics
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

/* ===== UPDATE QUIZ (FACULTY) ===== */
export const updateQuiz = async (req, res) => {
    try {
        const { id } = req.params;
        const { facultyId } = req.body;
        if (!facultyId) {
            console.error("[updateQuiz] Rejected: facultyId missing from request body.");
            return res.status(401).json({ error: "Faculty session invalid — please log in again." });
        }

        const payload = {
            isActive: req.body.status === "draft" ? false : req.body.isActive ?? true,
            ...req.body
        };

        // Migration to Supabase
        const { data: updatedQuiz, error } = await supabase
            .from('quizzes')
            .update(payload)
            .eq('id', id)
            .select()
            .single();

        if (error) throw new Error(typeof error === 'string' ? error : JSON.stringify(error));
        res.json({ message: "Quiz updated successfully", quiz: serializeRecord(updatedQuiz) });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

/* ===== DELETE QUIZ (FACULTY) ===== */
export const deleteQuiz = async (req, res) => {
    try {
        const { id } = req.params;

        const { error } = await supabase.from('quizzes').delete().eq('id', id);
        if (error) throw error;

        res.json({ message: "Quiz deleted successfully" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};
