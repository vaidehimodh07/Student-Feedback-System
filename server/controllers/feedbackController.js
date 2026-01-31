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
        // Query: Match Sem 6 AND (Class IT63 OR no division)
        const query = {
            semester: { $in: [feedbackSemester, semNum] },
            status: "published"
        };

        if (division) {
            const numericDiv = division.replace(/\D/g, '');
            // Strict match against numeric class name (plus global feedbacks)
            query.division = { $in: [numericDiv, null, "", "All"] };
        } else {
            query.division = { $in: [null, "", "All", undefined] };
        }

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
                // Validate rating is between 1-3
                if (rating < 1 || rating > 3) {
                    throw new Error(`Invalid rating value: ${rating}. Ratings must be between 1 and 3.`);
                }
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
        const { semester, type, division } = req.query;
        console.log("=== STATUS REQUEST ===");
        console.log("Params:", { semester, type, division });

        if (!semester) return res.status(400).json({ error: "Semester is required" });

        // Normalize semester
        const semNum = normalizeSemester(semester);
        const feedbackSemester = toSemFormat(semester);

        // 1. Get all students in this Semester AND Class
        // Students are filtered by their semester AND className (e.g. "IT61")
        const studentQuery = {
            $or: [{ semester: semNum }, { semester: semester }]
        };

        if (division) {
            // Frontend sends "61", DB now strictly uses "61" (numeric part)
            const numericDiv = division.replace(/\D/g, '');

            // Re-construct query safely:
            // (Sem A OR Sem B) AND (Class == numericDiv OR Division == numericDiv)
            studentQuery.$and = [
                { $or: [{ semester: semNum }, { semester: semester }] }, // Existing sem check
                {
                    $or: [
                        { className: numericDiv },
                        { division: numericDiv }
                    ]
                }
            ];
            // Remove the top-level $or since we moved it into $and
            delete studentQuery.$or;
        }

        const students = await Student.find(studentQuery).select("name enrollment className division");
        console.log("Students Found:", students.length);

        console.log(`[STATUS] Normalizing Semester ${semester} -> ${feedbackSemester}`);

        // 2. Get ALL feedbacks for this Semester
        // Important: Fetch ALL active feedbacks for this semester/type to check against.
        // We do NOT strictly filter feedbacks by division here because some feedbacks might be "All Divisions".
        // However, if a feedback IS specific to a division, we should respect that too.
        // But for simplicity and safety, we usually fetch all "published" for the Semester.
        const feedbackQuery = {
            semester: { $in: [feedbackSemester, semNum] },
            status: "published"
        };

        // Match specific class (e.g. 61) or general feedbacks
        if (division) {
            const numericDiv = division.replace(/\D/g, '');
            feedbackQuery.division = { $in: [numericDiv, null, "", "All", undefined] };
        }

        const typedFeedbacks = await Feedback.find(type ? { ...feedbackQuery, type } : feedbackQuery);

        const hasActiveFeedbacks = typedFeedbacks.length > 0;

        // Get unique subjects from these feedbacks
        const subjects = [...new Set(typedFeedbacks.map(f => f.subject).filter(Boolean))];
        console.log("Subjects:", subjects);

        // 3. Get all responses for these feedbacks by these students
        const studentIds = students.map(s => s._id);
        const feedbackIds = typedFeedbacks.map(f => f._id);

        const responses = await FeedbackResponse.find({
            studentId: { $in: studentIds },
            feedbackId: { $in: feedbackIds }
        });

        // 4. Build Status Map
        const statusList = students.map(student => {
            const studentResponses = responses.filter(r => r.studentId.toString() === student._id.toString());
            const submittedFeedbackIds = studentResponses.map(r => r.feedbackId.toString());
            /* const submittedSubjects = studentResponses.map(r => r.subject).filter(Boolean); */

            const pendingFeedbacks = typedFeedbacks.filter(f => !submittedFeedbackIds.includes(f._id.toString()));

            // For Faculty feedback, simplified status logic (submitted or not? or all submitted?)
            // Requirement: "if a student has submitted the faculty feedback, mark the status as Completed"
            // This is ambiguous. If there are 5 faculty feedbacks, does one suffice?
            // "if THE student has submitted THE faculty feedback" -> implies singular.
            // But if there are multiple, usually we want completion of ALL.
            // However, "without any subject-wise breakdown" implies simple "Done".
            // Let's stick to "All Required must be done" for correctness, but simplified display.

            const isComplete = hasActiveFeedbacks && pendingFeedbacks.length === 0;

            // Only send pending subjects names if it's NOT faculty type (per requirement)
            // Actually, frontend can hide it. Backend should send data.
            const pendingNames = pendingFeedbacks.map(f => f.subject || f.title || "Feedback");

            return {
                _id: student._id,
                enrollment: student.enrollment,
                name: student.name,
                isComplete,
                pendingSubjects: pendingNames, // Frontend will decide whether to show this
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
        const { semester, type, subject, status, admissionYear, academicTerm, division } = req.query;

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

        // Fetch Feedbacks
        let feedbacks = await Feedback.find(query).lean();

        // ** CLASS FILTERING LOGIC **
        // If a specific class is selected, we must re-calculate stats based ONLY on that class's responses.
        // Global stats in 'feedback.questions.stats' match "All Classes".
        if (division && division !== 'All' && division !== '') {
            const classNum = division.replace(/\D/g, '');

            // 1. Get IDs of students in this Class (and Semester if we know it)
            const studentQuery = { className: classNum };
            if (semNum) studentQuery.semester = semNum; // Optimization: Ensure correct semester students

            const students = await Student.find(studentQuery).select('_id');
            const studentIds = students.map(s => s._id);

            // 2. Aggregate responses for each feedback
            for (let fb of feedbacks) {
                // Reset stats to 0 (since we are rebuilding for specific class)
                fb.questions.forEach(q => {
                    q.stats = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
                });

                const responses = await FeedbackResponse.find({
                    feedbackId: fb._id,
                    studentId: { $in: studentIds }
                });

                fb.totalResponses = responses.length;

                responses.forEach(r => {
                    r.answers.forEach((ans, idx) => {
                        if (fb.questions[idx] && fb.questions[idx].type === 'rating') {
                            fb.questions[idx].stats[ans] = (fb.questions[idx].stats[ans] || 0) + 1;
                        }
                    });
                });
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
            const numericDiv = division.replace(/\D/g, '');
            // Strict match: "61" matches "61" (plus global feedbacks)
            baseQuery.division = { $in: [numericDiv, null, "", "All", undefined] };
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

/* ===== EXPORT VIEW FEEDBACK TO EXCEL ===== */
exports.getViewFeedbackExport = async (req, res) => {
    try {
        const { facultyId, semester, type } = req.query;

        if (!facultyId || !semester) {
            return res.status(400).json({ error: "Faculty ID and Semester are required" });
        }

        // Normalize semester
        const semNum = normalizeSemester(semester);
        const feedbackSemester = toSemFormat(semester);

        let query = {
            facultyId,
            semester: { $in: [feedbackSemester, semNum, String(semester)] },
            status: "published"
        };

        // Filter by class/division if provided (Strict Numeric Match)
        const { division } = req.query;
        if (division) {
            const numericDiv = division.replace(/\D/g, '');
            query.division = { $in: [numericDiv, null, "", "All"] };
        }

        if (type) query.type = type;

        const feedbacks = await Feedback.find(query).lean();

        // Format data for Excel export (NO STUDENT NAMES)
        const exportData = feedbacks.map(fb => {
            const questions = fb.questions.map((q, idx) => {
                let avgRating = 0;
                if (q.type === "rating" && fb.totalResponses > 0) {
                    const total = (q.stats[3] * 3) + (q.stats[2] * 2) + (q.stats[1] * 1);
                    const count = (q.stats[3] + q.stats[2] + q.stats[1]);
                    avgRating = count > 0 ? (total / count).toFixed(2) : 0;
                }
                return {
                    questionNumber: idx + 1,
                    question: q.question,
                    type: q.type,
                    rating1Count: q.stats?.[1] || 0,
                    rating2Count: q.stats?.[2] || 0,
                    rating3Count: q.stats?.[3] || 0,
                    averageRating: avgRating
                };
            });

            // Calculate overall satisfaction (1-3 scale = 33.33% per point)
            let overallSatisfaction = 0;
            if (fb.totalResponses > 0) {
                let totalScore = 0;
                let totalWeights = 0;
                fb.questions.filter(q => q.type === "rating").forEach(q => {
                    const sum = (q.stats[3] * 3) + (q.stats[2] * 2) + (q.stats[1] * 1);
                    const weight = (q.stats[3] + q.stats[2] + q.stats[1]);
                    totalScore += sum;
                    totalWeights += weight;
                });
                overallSatisfaction = totalWeights > 0 ? Math.round((totalScore / (totalWeights * 3)) * 100) : 0;
            }

            return {
                subject: fb.subject,
                semester: fb.semester,
                admissionYear: fb.admissionYear,
                academicTerm: fb.academicTerm,
                totalResponses: fb.totalResponses,
                overallSatisfaction: `${overallSatisfaction}%`,
                questions
            };
        });

        res.json(exportData);
    } catch (err) {
        console.error("Export View Feedback Error:", err);
        res.status(500).json({ error: err.message });
    }
};

/* ===== EXPORT CO ATTAINMENT TO EXCEL ===== */
exports.getCOAttainmentExport = async (req, res) => {
    try {
        const { facultyId, semester, subject } = req.query;

        if (!facultyId || !semester || !subject) {
            return res.status(400).json({ error: "Faculty ID, Semester, and Subject are required" });
        }

        // Normalize semester
        const semNum = normalizeSemester(semester);
        const feedbackSemester = toSemFormat(semester);

        const feedback = await Feedback.findOne({
            facultyId,
            semester: { $in: [feedbackSemester, semNum, String(semester)] },
            subject,
            type: "indirect-attainment",
            status: "published"
        }).lean();

        if (!feedback) {
            return res.status(404).json({ error: "No published CO Attainment data found" });
        }

        // Calculate CO attainment for each question
        const coData = feedback.questions.map((q, idx) => {
            const total = (q.stats[3] * 3) + (q.stats[2] * 2) + (q.stats[1] * 1);
            const count = (q.stats[3] + q.stats[2] + q.stats[1]);
            const attainmentPercentage = count > 0 ? ((total / (count * 3)) * 100).toFixed(2) : 0;

            return {
                coNumber: `CO${idx + 1}`,
                coDescription: q.question,
                rating1Count: q.stats?.[1] || 0,
                rating2Count: q.stats?.[2] || 0,
                rating3Count: q.stats?.[3] || 0,
                totalResponses: count,
                attainmentPercentage: `${attainmentPercentage}%`
            };
        });

        const exportData = {
            subject: feedback.subject,
            semester: feedback.semester,
            admissionYear: feedback.admissionYear,
            academicTerm: feedback.academicTerm,
            totalStudentResponses: feedback.totalResponses,
            coAttainments: coData
        };

        res.json(exportData);
    } catch (err) {
        console.error("Export CO Attainment Error:", err);
        res.status(500).json({ error: err.message });
    }
};

