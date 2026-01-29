const Feedback = require("../models/Feedback");
const FeedbackResponse = require("../models/FeedbackResponse");
const Quiz = require("../models/Quiz");
const QuizResponse = require("../models/QuizResponse");
const Student = require("../models/Student");
const { normalizeSemester, toSemFormat } = require("../utils/normalization");

/* ===== DEBUG: LIST ALL FEEDBACKS ===== */
exports.getAllDebug = async (req, res) => {
    try {
        const feedbacks = await Feedback.find({}).select("type semester subject facultyId createdAt");
        const responses = await FeedbackResponse.find({}).select("semester subject type studentId");
        res.json({
            feedbackForms: feedbacks,
            feedbackResponses: responses,
            totalForms: feedbacks.length,
            totalResponses: responses.length
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

/* ===== FACULTY CREATE/SAVE FEEDBACK ===== */
exports.createFeedback = async (req, res) => {
    try {
        console.log("Create Feedback Payload:", req.body); // DEBUG LOG
        const { type, semester, subject, questions, status } = req.body;

        // VALIDATION FOR INDIRECT ATTAINMENT
        if (type === "indirect-attainment") {
            if (!semester || !subject) {
                return res.status(400).json({ error: "Semester and Subject are required for Indirect Attainment" });
            }
            // REMOVED 5 CO LIMIT Check as per new requirement

            // STRICT VALIDATION ON PUBLISH
            // REMOVED 5 CO LIMIT Check as per new requirement - ALLOW ANY NUMBER
            if (status === "published") {
                if (!questions || questions.length === 0) {
                    return res.status(400).json({ error: "Indirect Attainment must have at least one CO to be published" });
                }
            }
        }

        // Check for "Save as Draft" - might want to update existing if ID provided?
        // For now assuming new creation. Feature request implies "Save and Publish later".
        // If we want to Edit a draft, we need an Update endpoint.

        const feedback = new Feedback({ ...req.body, status: status || "published" });
        await feedback.save();


        res.status(201).json({ message: "Feedback saved successfully", feedback });
    } catch (err) {
        console.error("Create Feedback Error:", err);
        res.status(400).json({ error: err.message });
    }
};

/* ===== STUDENT FETCH FEEDBACK FORM ===== */
exports.getFeedbackForm = async (req, res) => {
    const { semester, subject } = req.query;

    const feedback = await Feedback.findOne({ semester, subject });

    if (!feedback) {
        return res.status(404).json({ message: "No feedback found" });
    }

    res.json(feedback);
};

/* ===== GET FEEDBACK FOR STUDENT (BY SEMESTER/CLASS) ===== */
exports.getFeedbacksBySemester = async (req, res) => {
    try {
        const { semester, division } = req.query; // semester = "6", division = "IT63"
        if (!semester) return res.status(400).json({ error: "Semester required" });

        // Normalize semester
        const semNum = normalizeSemester(semester);
        const feedbackSemester = toSemFormat(semester);

        // Query: Match Sem 6 AND (Class IT63 OR no division)
        const query = {
            semester: { $in: [feedbackSemester, semNum] },
            status: "published",
            division: { $in: [division, null, "", "All", undefined] }
        };

        const feedbacks = await Feedback.find(query);
        res.json(feedbacks);
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

/* ===== STUDENT SUBMIT FEEDBACK ===== */
exports.submitFeedback = async (req, res) => {
    try {
        const { studentId, feedbackId, answers } = req.body;

        const feedback = await Feedback.findById(feedbackId);
        if (!feedback) return res.status(404).json({ message: "Feedback not found" });

        // Check if already submitted
        const existing = await FeedbackResponse.findOne({ studentId, feedbackId });
        if (existing) {
            return res.status(400).json({ message: "You have already submitted this feedback" });
        }

        // Save Response
        const response = new FeedbackResponse({
            studentId,
            feedbackId,
            type: feedback.type,
            semester: feedback.semester,
            subject: feedback.subject,
            answers
        });
        await response.save();

        // Update Stats (Anonymous aggregation)
        feedback.questions.forEach((q, i) => {
            if (q.type === "rating") {
                const rating = answers[i];
                if (q.stats[rating] !== undefined) {
                    q.stats[rating] += 1;
                }
            }
        });

        feedback.totalResponses += 1;
        await feedback.save();


        res.json({ message: "Feedback submitted successfully" });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

/* ===== FACULTY CHECK STATUS ===== */
exports.getFeedbackStatus = async (req, res) => {
    try {
        const { semester, division, type } = req.query;
        console.log("=== STATUS REQUEST ===");
        console.log("Params:", { semester, division, type });

        if (!semester) return res.status(400).json({ error: "Semester is required" });

        // Normalize semester
        const semNum = normalizeSemester(semester);
        const feedbackSemester = toSemFormat(semester);

        // 1. Get all students in this Sem & Div
        // Students store normalized semester (e.g., "6")
        // But some students might still have "IT63" if they were legacy or manually added?
        // Let's search by both just in case, or assume they are normalized now.
        const studentQuery = {
            $or: [{ semester: semNum }, { semester: semester }]
        };
        if (division) studentQuery.division = division;

        const students = await Student.find(studentQuery).select("name enrollment division");
        console.log("Students Found:", students.length);

        console.log(`[STATUS] Normalizing Class ${semester} -> ${feedbackSemester}`);

        // 3. Get ALL feedbacks for this Semester & Class
        const feedbackQuery = {
            semester: { $in: [feedbackSemester, semNum] },
            status: "published"
        };

        // Match specific class (e.g. IT63) or general feedbacks
        if (division) {
            feedbackQuery.division = { $in: [division, semester, null, "", "All", undefined] };
        } else {
            feedbackQuery.division = { $in: [semester, null, "", "All", undefined] };
        }

        const typedFeedbacks = await Feedback.find(type ? { ...feedbackQuery, type } : feedbackQuery);

        const hasActiveFeedbacks = typedFeedbacks.length > 0;

        // Get unique subjects from these feedbacks
        const subjects = [...new Set(typedFeedbacks.map(f => f.subject).filter(Boolean))];
        console.log("Subjects:", subjects);

        // 4. Get all responses for these feedbacks by these students
        const studentIds = students.map(s => s._id);
        const feedbackIds = typedFeedbacks.map(f => f._id);

        const responses = await FeedbackResponse.find({
            studentId: { $in: studentIds },
            feedbackId: { $in: feedbackIds }
        });

        // 5. Build Status Map
        const statusList = students.map(student => {
            const studentResponses = responses.filter(r => r.studentId.toString() === student._id.toString());
            const submittedFeedbackIds = studentResponses.map(r => r.feedbackId.toString());
            const submittedSubjects = studentResponses.map(r => r.subject).filter(Boolean);

            const pendingFeedbacks = typedFeedbacks.filter(f => !submittedFeedbackIds.includes(f._id.toString()));
            const pendingNames = pendingFeedbacks.map(f => f.subject || f.title || "Feedback");

            // isComplete only if there ARE feedbacks AND all are submitted
            const isComplete = hasActiveFeedbacks && pendingFeedbacks.length === 0;

            return {
                _id: student._id,
                enrollment: student.enrollment,
                name: student.name,
                division: student.division,
                isComplete,
                submittedSubjects,
                pendingSubjects: pendingNames,
                totalRequired: typedFeedbacks.length,
                totalSubmitted: studentResponses.length
            };
        });

        res.json({
            students: statusList,
            subjects,
            hasActiveFeedbacks,
            totalFeedbackForms: typedFeedbacks.length
        });

    } catch (err) {
        console.error("Status Error:", err);
        res.status(500).json({ error: err.message });
    }
};

/* ===== GET FEEDBACKS BY FACULTY ID (WITH FILTERS) ===== */
exports.getFacultyFeedbacks = async (req, res) => {
    try {
        const { facultyId } = req.params;
        const { semester, division, subDivision, type, subject, status, admissionYear, academicTerm } = req.query;

        // Normalization
        const semNum = normalizeSemester(semester);
        const feedbackSemester = toSemFormat(semester);

        let query = { facultyId };
        if (semester) {
            query.semester = { $in: [feedbackSemester, semNum, String(semester)] };
        }
        if (type) query.type = type;
        if (subject) query.subject = subject;
        if (status) query.status = status;
        if (admissionYear) query.admissionYear = admissionYear;
        if (academicTerm) query.academicTerm = academicTerm;

        // If division is passed (this is the Class Name like IT61)
        if (division) {
            query.division = { $in: [division, null, "", "All", undefined] };
        }

        // 1. Fetch Feedbacks (Basic Info)
        let feedbacks = await Feedback.find(query).lean();

        // 2. If we want CLASS-SPECIFIC analytics (e.g. for division 611 inside IT61)
        // In the current ViewFeedback UI, 'division' param being passed is actually the Class Name (IT61)
        // If the user selects a sub-division (e.g. 611) via a THIRD dropdown (not yet in UI but planned?), 
        // we'd filter students. For now, we filter by the 'division' (Class) provided.

        // 3. AGGREGATE RESULTS FOR DASHBOARD
        // Logic: We need to see results for the Class/Semester selected.
        if (division || subDivision) {
            const studentQuery = {};
            // If sub-division selected (e.g. 611), filter only for those students
            if (subDivision && subDivision !== division) {
                studentQuery.division = subDivision;
            }
            // Semester filter for students (e.g. IT61)
            studentQuery.semester = division;

            console.log("[STATUS] Searching students with:", studentQuery);
            const students = await Student.find(studentQuery).select("_id");
            const studentIds = students.map(s => s._id);
            console.log(`[STATUS] Found ${students.length} students matching criteria.`);

            for (let fb of feedbacks) {
                // Find all responses for this feedback that belong to these students
                const responses = await FeedbackResponse.find({
                    feedbackId: fb._id,
                    studentId: { $in: studentIds }
                });

                console.log(`[STATUS] FB: ${fb.subject} | Students: ${studentIds.length} | Responses: ${responses.length}`);

                // Overwrite stats with filtered data
                let newTotal = 0;
                fb.questions.forEach(q => {
                    if (q.type === "rating") {
                        q.stats = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
                    }
                });

                responses.forEach(r => {
                    newTotal++;
                    r.answers.forEach((ans, idx) => {
                        const q = fb.questions[idx];
                        if (q && q.type === "rating" && q.stats && q.stats[ans] !== undefined) {
                            q.stats[ans]++;
                        }
                    });
                });

                fb.totalResponses = newTotal;
            }
        }

        res.json(feedbacks);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

/* ===== UPDATE FEEDBACK (EDIT DRAFT) ===== */
exports.updateFeedback = async (req, res) => {
    try {
        const { feedbackId } = req.params;
        const { type, semester, subject, questions, status } = req.body;

        // Validation for Publish
        if (type === "indirect-attainment" && status === "published") {
            if (!questions || questions.length === 0) {
                return res.status(400).json({ error: "Indirect Attainment must have at least one CO to be published" });
            }
        }

        const updated = await Feedback.findByIdAndUpdate(
            feedbackId,
            { type, semester, subject, questions, status },
            { new: true }
        );

        if (!updated) return res.status(404).json({ error: "Feedback not found" });


        res.json({ message: "Feedback updated successfully", feedback: updated });

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

/* ===== DELETE FEEDBACK ===== */
exports.deleteFeedback = async (req, res) => {
    try {
        const { feedbackId } = req.params;
        const deleted = await Feedback.findByIdAndDelete(feedbackId);

        if (!deleted) return res.status(404).json({ error: "Feedback not found" });

        // Optionally delete associated responses?
        await FeedbackResponse.deleteMany({ feedbackId });

        res.json({ message: "Feedback deleted successfully" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

/* ===== GET STUDENT FEEDBACK STATUS (FOR STUDENT DASHBOARD) ===== */
exports.getStudentFeedbackStatus = async (req, res) => {
    try {
        const { studentId, semester, division } = req.query; // semester = "6", division = "IT63"

        if (!studentId || !semester) {
            return res.status(400).json({ error: "studentId and semester are required" });
        }

        // Normalize semester
        const semNum = normalizeSemester(semester);
        const feedbackSemester = toSemFormat(semester);

        const baseQuery = {
            semester: { $in: [feedbackSemester, semNum, String(semester)] },
            status: "published"
        };
        // Add division filter if student is in a specific class
        if (division) {
            baseQuery.division = { $in: [division, null, "", "All", undefined] };
        }

        // 1. Get Indirect Attainment feedbacks for this semester/class
        const indirectFeedbacks = await Feedback.find({
            ...baseQuery,
            type: "indirect-attainment"
        }).select("_id subject");

        // 2. Get Faculty Feedbacks for this semester/class
        const facultyFeedbacks = await Feedback.find({
            ...baseQuery,
            type: "faculty"
        }).select("_id subject");

        // 3. Get Quizzes for this semester
        const quizzes = await Quiz.find({
            semester: { $in: [semester, feedbackSemester, semNum] },
            isActive: true,
            status: "published"
        }).select("_id title subject");

        // 4. Get student's feedback responses
        const feedbackIds = [...indirectFeedbacks.map(f => f._id), ...facultyFeedbacks.map(f => f._id)];
        const feedbackResponses = await FeedbackResponse.find({
            studentId,
            feedbackId: { $in: feedbackIds }
        }).select("feedbackId");

        const submittedFeedbackIds = feedbackResponses.map(r => r.feedbackId.toString());

        // 5. Get student's quiz responses
        const quizIds = quizzes.map(q => q._id);
        const quizResponses = await QuizResponse.find({
            studentId,
            quizId: { $in: quizIds }
        }).select("quizId score total");

        const submittedQuizMap = {};
        quizResponses.forEach(r => {
            submittedQuizMap[r.quizId.toString()] = { score: r.score, total: r.total };
        });

        // 6. Build status for Indirect Attainment
        const indirectAttainment = indirectFeedbacks.map(f => ({
            _id: f._id,
            subject: f.subject,
            status: submittedFeedbackIds.includes(f._id.toString()) ? "completed" : "pending"
        }));

        // 7. Build status for Faculty Feedback
        const facultyFeedback = facultyFeedbacks.map(f => ({
            _id: f._id,
            subject: f.subject,
            status: submittedFeedbackIds.includes(f._id.toString()) ? "completed" : "pending"
        }));

        // 8. Build status for Quizzes
        const quizStatus = quizzes.map(q => {
            const quizIdStr = q._id.toString();
            const response = submittedQuizMap[quizIdStr];
            return {
                _id: q._id,
                title: q.title,
                subject: q.subject,
                status: response ? "completed" : "pending",
                score: response ? response.score : null,
                total: response ? response.total : null
            };
        });

        // Summary counts
        const summary = {
            indirectAttainment: {
                total: indirectFeedbacks.length,
                completed: indirectAttainment.filter(i => i.status === "completed").length,
                pending: indirectAttainment.filter(i => i.status === "pending").length
            },
            facultyFeedback: {
                total: facultyFeedbacks.length,
                completed: facultyFeedback.filter(f => f.status === "completed").length,
                pending: facultyFeedback.filter(f => f.status === "pending").length
            },
            quizzes: {
                total: quizzes.length,
                completed: quizStatus.filter(q => q.status === "completed").length,
                pending: quizStatus.filter(q => q.status === "pending").length
            }
        };

        res.json({
            indirectAttainment,
            facultyFeedback,
            quizzes: quizStatus,
            summary
        });

    } catch (err) {
        console.error("Get Student Feedback Status Error:", err);
        res.status(500).json({ error: err.message });
    }
};

/* ===== GET DISTINCT SEMESTERS FROM FEEDBACKS (WITH METADATA) ===== */
exports.getDistinctSemesters = async (req, res) => {
    try {
        const { admissionYear, academicTerm, type } = req.query;
        let query = { status: "published" };
        if (admissionYear) query.admissionYear = admissionYear;
        if (academicTerm) query.academicTerm = academicTerm;
        if (type) query.type = type;

        const semesters = await Feedback.distinct("semester", query);

        // Sort: Sem 1, Sem 2...
        semesters.sort((a, b) => {
            const numA = parseInt(normalizeSemester(a)) || 0;
            const numB = parseInt(normalizeSemester(b)) || 0;
            return numA - numB;
        });

        res.json(semesters);
    } catch (err) {
        console.error("Get Distinct Semesters Error:", err);
        res.status(500).json({ error: err.message });
    }
};

/* ===== GET STUDENT RESPONSES (FOR DOWNLOAD) ===== */
exports.getStudentResponses = async (req, res) => {
    try {
        const { studentId } = req.query;
        if (!studentId) return res.status(400).json({ error: "Student ID required" });

        const responses = await FeedbackResponse.find({ studentId }).populate("feedbackId");

        // Filter for indirect attainment and format for Excel
        const formattedData = responses
            .filter(r => r.feedbackId && r.feedbackId.type === "indirect-attainment")
            .map(r => ({
                Subject: r.feedbackId.subject,
                Semester: r.feedbackId.semester,
                Data: r.responses.map(q => ({
                    Question: q.question,
                    Answer: q.answer
                }))
            }));

        res.json(formattedData);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};
