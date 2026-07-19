import supabase from "../config/supabase.js";
import { normalizeSemester, toSemFormat } from "../utils/normalization.js";
import { createNotification } from "./notificationController.js";
import { serializeRecord } from "../utils/serializeRecord.js";

const ensureQuestionStats = (questions = []) => questions.map((question) => {
    if (question.type !== "rating") {
        return question;
    }

    return {
        ...question,
        stats: {
            1: Number(question.stats?.[1] || 0),
            2: Number(question.stats?.[2] || 0),
            3: Number(question.stats?.[3] || 0),
            4: Number(question.stats?.[4] || 0),
            5: Number(question.stats?.[5] || 0)
        }
    };
});

/* ===== DEBUG: LIST ALL FEEDBACKS ===== */
export const getAllDebug = async (req, res) => {
    try {
        // Migration to Supabase
        const { data: feedbackForms, error: fbError } = await supabase
            .from('feedbacks')
            .select('type, semester, subject, facultyId, createdAt');

        const { data: feedbackResponses, error: resError } = await supabase
            .from('feedback_responses')
            .select('semester, subject, type, studentId');

        if (fbError) throw fbError;
        if (resError) throw resError;

        res.json({
            feedbackForms,
            feedbackResponses,
            totalForms: feedbackForms.length,
            totalResponses: feedbackResponses.length
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

/* ===== FACULTY CREATE/SAVE FEEDBACK ===== */
export const createFeedback = async (req, res) => {
    // --- Auth/session guard ---
    // facultyId is TEXT NOT NULL in the DB. If it's missing here it means
    // the request came from a client that isn't properly logged in (e.g.
    // cleared localStorage, bypassed OTP). Catch this before hitting the DB
    // so we return a clear 401 instead of a cryptic Postgres NOT NULL
    // violation disguised as a 400 with no useful message.
    const { facultyId, type, semester, subject, questions, status } = req.body;

    if (!facultyId) {
        console.error("[createFeedback] Rejected: facultyId missing from request body. Client session may be invalid.");
        return res.status(401).json({ error: "Faculty session invalid — please log in again." });
    }

    // --- Field validation ---
    if (type === "indirect-attainment") {
        if (!semester || !subject) {
            return res.status(400).json({ error: "Semester and Subject are required for Indirect Attainment." });
        }
        if (status === "published") {
            const normalizedForCheck = ensureQuestionStats(questions);
            if (!normalizedForCheck || normalizedForCheck.length === 0) {
                return res.status(400).json({ error: "Indirect Attainment must have at least one CO to be published." });
            }
        }
    }

    const normalizedQuestions = ensureQuestionStats(questions);

    console.log("[createFeedback] Inserting feedback for facultyId:", facultyId, "| type:", type, "| semester:", semester, "| subject:", subject);

    try {
        const { data: feedback, error } = await supabase
            .from('feedbacks')
            .insert([{ ...req.body, questions: normalizedQuestions, status: status || "published" }])
            .select()
            .single();

        // neonHttp.js returns { error: string } on DB failures.
        // Wrapping in new Error() ensures err.message is always a string
        // in the catch block — throwing a raw string gives err.message === undefined.
        if (error) throw new Error(typeof error === 'string' ? error : JSON.stringify(error));

        console.log("[createFeedback] Insert OK, feedback id:", feedback?.id);
        res.status(201).json({ message: "Feedback saved successfully", feedback: serializeRecord(feedback) });
    } catch (err) {
        // Unexpected DB or runtime error — log full detail server-side,
        // return 500 (not 400) so the client knows this is a server problem,
        // not a bad request they can fix by changing their input.
        console.error("[createFeedback] DB/runtime error:", err.message, "| facultyId:", facultyId, "| type:", type, "| semester:", semester);
        res.status(500).json({ error: "Failed to save feedback. Please try again.", detail: err.message });
    }
};

/* ===== STUDENT FETCH FEEDBACK FORM ===== */
export const getFeedbackForm = async (req, res) => {
    try {
        const { semester, subject } = req.query;

        // Migration to Supabase
        const { data: feedback, error } = await supabase
            .from('feedbacks')
            .select('*')
            .eq('semester', semester)
            .eq('subject', subject)
            .single();

        if (error || !feedback) {
            return res.status(404).json({ message: "No feedback found" });
        }

        res.json(serializeRecord(feedback));
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

/* ===== GET FEEDBACK FOR STUDENT (BY SEMESTER/CLASS) ===== */
export const getFeedbacksBySemester = async (req, res) => {
    try {
        const { semester, division, studentId } = req.query;
        if (!semester) return res.status(400).json({ error: "Semester required" });

        const semNum = normalizeSemester(semester);
        const feedbackSemester = toSemFormat(semester);

        // Migration to Supabase
        const { data: feedbacks, error } = await supabase
            .from('feedbacks')
            .select('*')
            .in('semester', [feedbackSemester, semNum])
            .eq('status', 'published')
            .or(`division.eq.${division},division.is.null,division.eq.,division.eq.All`);

        if (error) throw error;

        let enrichedFeedbacks = feedbacks;
        if (studentId && feedbacks.length > 0) {
            const feedbackIds = feedbacks.map((item) => item.id);
            const { data: responses, error: responseError } = await supabase
                .from('feedback_responses')
                .select('*')
                .eq('studentId', studentId)
                .in('feedbackId', feedbackIds);

            if (responseError) throw responseError;

            const responseMap = new Map(responses.map((item) => [item.feedbackId, item]));
            enrichedFeedbacks = feedbacks.map((item) => ({
                ...item,
                submission: responseMap.get(item.id) || null
            }));
        }

        res.json(serializeRecord(enrichedFeedbacks));
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

/* ===== STUDENT SUBMIT FEEDBACK ===== */
export const submitFeedback = async (req, res) => {
    try {
        const { studentId, feedbackId, answers } = req.body;

        // Migration to Supabase
        const { data: feedback, error: fbError } = await supabase
            .from('feedbacks')
            .select('*')
            .eq('id', feedbackId)
            .single();

        if (fbError || !feedback) return res.status(404).json({ message: "Feedback not found" });

        // Check if already submitted
        const { data: existing, error: existError } = await supabase
            .from('feedback_responses')
            .select('id')
            .eq('studentId', studentId)
            .eq('feedbackId', feedbackId)
            .maybeSingle();

        if (existing) {
            return res.status(400).json({ message: "You have already submitted this feedback" });
        }

        // Save Response
        const { error: resError } = await supabase
            .from('feedback_responses')
            .insert([{
                studentId,
                feedbackId,
                type: feedback.type,
                semester: feedback.semester,
                subject: feedback.subject,
                answers
            }]);

        if (resError) throw resError;

        // Update Stats (Anonymous aggregation)
        const updatedQuestions = ensureQuestionStats(feedback.questions).map((q, i) => {
            if (q.type === "rating") {
                const rating = answers[i];
                if (q.stats && q.stats[rating] !== undefined) {
                    q.stats[rating] += 1;
                }
            }
            return q;
        });

        const { error: updateError } = await supabase
            .from('feedbacks')
            .update({
                questions: updatedQuestions,
                totalResponses: (feedback.totalResponses || 0) + 1
            })
            .eq('id', feedbackId);

        if (updateError) throw updateError;

        res.json({ message: "Feedback submitted successfully" });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

/* ===== FACULTY CHECK STATUS ===== */
export const getFeedbackStatus = async (req, res) => {
    try {
        const { semester, division, type } = req.query;
        if (!semester) return res.status(400).json({ error: "Semester is required" });

        const semNum = normalizeSemester(semester);
        const feedbackSemester = toSemFormat(semester);

        // Migration to Supabase
        let studentQuery = supabase.from('students').select('id, name, enrollment, division');
        if (division) {
            studentQuery = studentQuery.or(`semester.eq.${semNum},semester.eq.${semester}`).eq('division', division);
        } else {
            studentQuery = studentQuery.or(`semester.eq.${semNum},semester.eq.${semester}`);
        }
        const { data: students, error: sError } = await studentQuery;
        if (sError) throw sError;

        let feedbackQuery = supabase.from('feedbacks')
            .select('id, subject, type, division')
            .in('semester', [feedbackSemester, semNum])
            .eq('status', 'published');

        if (type) feedbackQuery = feedbackQuery.eq('type', type);

        const { data: typedFeedbacks, error: fError } = await feedbackQuery;
        if (fError) throw fError;

        const subjects = [...new Set(typedFeedbacks.map(f => f.subject).filter(Boolean))];
        const studentIds = students.map(s => s.id);
        const feedbackIds = typedFeedbacks.map(f => f.id);

        const { data: responses, error: rError } = await supabase
            .from('feedback_responses')
            .select('studentId, feedbackId, subject')
            .in('studentId', studentIds)
            .in('feedbackId', feedbackIds);

        if (rError) throw rError;

        const statusList = students.map(student => {
            const studentResponses = responses.filter(r => r.studentId === student.id);
            const submittedFeedbackIds = studentResponses.map(r => r.feedbackId);
            const pendingFeedbacks = typedFeedbacks.filter(f => !submittedFeedbackIds.includes(f.id));

            return {
                _id: student.id,
                enrollment: student.enrollment,
                name: student.name,
                division: student.division,
                isComplete: typedFeedbacks.length > 0 && pendingFeedbacks.length === 0,
                submittedSubjects: studentResponses.map(r => r.subject).filter(Boolean),
                pendingSubjects: pendingFeedbacks.map(f => f.subject || "Feedback"),
                totalRequired: typedFeedbacks.length,
                totalSubmitted: studentResponses.length
            };
        });

        res.json({
            students: statusList,
            subjects,
            hasActiveFeedbacks: typedFeedbacks.length > 0,
            totalFeedbackForms: typedFeedbacks.length
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

/* ===== GET FEEDBACKS BY FACULTY ID (WITH FILTERS) ===== */
export const getFacultyFeedbacks = async (req, res) => {
    try {
        const { facultyId } = req.params;
        const { semester, division, subDivision, type, subject, status, admissionYear, academicTerm } = req.query;

        const semNum = normalizeSemester(semester);
        const feedbackSemester = toSemFormat(semester);

        // Migration to Supabase
        let queryBuilder = supabase.from('feedbacks').select('*').eq('facultyId', facultyId);

        if (semester) {
            queryBuilder = queryBuilder.in('semester', [feedbackSemester, semNum, String(semester)]);
        }
        if (type) queryBuilder = queryBuilder.eq('type', type);
        if (subject) queryBuilder = queryBuilder.eq('subject', subject);
        if (status) queryBuilder = queryBuilder.eq('status', status);
        if (admissionYear) queryBuilder = queryBuilder.eq('admissionYear', admissionYear);
        if (academicTerm) queryBuilder = queryBuilder.eq('academicTerm', academicTerm);

        if (division) {
            queryBuilder = queryBuilder.or(`division.eq.${division},division.is.null,division.eq.,division.eq.All`);
        }

        const { data: feedbacks, error: fbError } = await queryBuilder;
        if (fbError) throw fbError;

        if (division || subDivision) {
            let studentQuery = supabase.from('students').select('id');
            if (subDivision && subDivision !== division) {
                studentQuery = studentQuery.eq('division', subDivision);
            }
            studentQuery = studentQuery.eq('semester', division);

            const { data: students, error: sError } = await studentQuery;
            if (sError) throw sError;
            const studentIds = students.map(s => s.id);

            for (let fb of feedbacks) {
                const { data: responses, error: rError } = await supabase
                    .from('feedback_responses')
                    .select('*')
                    .eq('feedbackId', fb.id)
                    .in('studentId', studentIds);

                if (rError) throw rError;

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

        res.json(serializeRecord(feedbacks));
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

/* ===== UPDATE FEEDBACK (EDIT DRAFT) ===== */
export const updateFeedback = async (req, res) => {
    try {
        const { feedbackId } = req.params;
        const { type, status, questions } = req.body;
        const normalizedQuestions = Array.isArray(questions) ? ensureQuestionStats(questions) : undefined;

        if (type === "indirect-attainment" && status === "published") {
            if (!normalizedQuestions || normalizedQuestions.length === 0) {
                return res.status(400).json({ error: "Indirect Attainment must have at least one CO to be published" });
            }
        }

        const updatePayload = { ...req.body };
        if (normalizedQuestions) {
            updatePayload.questions = normalizedQuestions;
        }

        // Migration to Supabase
        const { data: updated, error } = await supabase
            .from('feedbacks')
            .update(updatePayload)
            .eq('id', feedbackId)
            .select()
            .single();

        if (error || !updated) return res.status(404).json({ error: "Feedback not found" });

        res.json({ message: "Feedback updated successfully", feedback: serializeRecord(updated) });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

/* ===== DELETE FEEDBACK ===== */
export const deleteFeedback = async (req, res) => {
    try {
        const { feedbackId } = req.params;

        // Migration to Supabase
        const { error: delError } = await supabase
            .from('feedbacks')
            .delete()
            .eq('id', feedbackId);

        if (delError) return res.status(404).json({ error: "Feedback not found" });

        // Optionally delete associated responses?
        await supabase.from('feedback_responses').delete().eq('feedbackId', feedbackId);

        res.json({ message: "Feedback deleted successfully" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

/* ===== GET STUDENT FEEDBACK STATUS (FOR STUDENT DASHBOARD) ===== */
export const getStudentFeedbackStatus = async (req, res) => {
    try {
        const { studentId, semester, division } = req.query;

        if (!studentId || !semester) {
            return res.status(400).json({ error: "studentId and semester are required" });
        }

        const semNum = normalizeSemester(semester);
        const feedbackSemester = toSemFormat(semester);

        let baseQuery = supabase.from('feedbacks').select('id, subject, type').eq('status', 'published');
        baseQuery = baseQuery.in('semester', [feedbackSemester, semNum, String(semester)]);

        if (division) {
            baseQuery = baseQuery.or(`division.eq.${division},division.is.null,division.eq.,division.eq.All`);
        }

        const { data: allFeedbacks, error: fbError } = await baseQuery;
        if (fbError) throw fbError;

        const indirectFeedbacks = allFeedbacks.filter(f => f.type === "indirect-attainment");
        const facultyFeedbacks = allFeedbacks.filter(f => f.type === "faculty");

        const { data: quizzes, error: qError } = await supabase.from('quizzes')
            .select('id, title, subject')
            .in('semester', [semester, feedbackSemester, semNum])
            .eq('isActive', true)
            .eq('status', 'published');

        if (qError) throw qError;

        const feedbackIds = allFeedbacks.map(f => f.id);
        const { data: feedbackResponses, error: frError } = await supabase.from('feedback_responses')
            .select('feedbackId')
            .eq('studentId', studentId)
            .in('feedbackId', feedbackIds);

        if (frError) throw frError;

        const submittedFeedbackIds = feedbackResponses.map(r => r.feedbackId);

        const quizIds = quizzes.map(q => q.id);
        const { data: quizResponses, error: qrError } = await supabase.from('quiz_responses')
            .select('quizId, score, total')
            .eq('studentId', studentId)
            .in('quizId', quizIds);

        if (qrError) throw qrError;

        const submittedQuizMap = {};
        quizResponses.forEach(r => {
            submittedQuizMap[r.quizId] = { score: r.score, total: r.total };
        });

        const indirectAttainment = indirectFeedbacks.map(f => ({
            _id: f.id,
            subject: f.subject,
            status: submittedFeedbackIds.includes(f.id) ? "completed" : "pending"
        }));

        const facultyFeedback = facultyFeedbacks.map(f => ({
            _id: f.id,
            subject: f.subject,
            status: submittedFeedbackIds.includes(f.id) ? "completed" : "pending"
        }));

        const quizStatus = quizzes.map(q => {
            const response = submittedQuizMap[q.id];
            return {
                _id: q.id,
                title: q.title,
                subject: q.subject,
                status: response ? "completed" : "pending",
                score: response ? response.score : null,
                total: response ? response.total : null
            };
        });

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

        res.json({ indirectAttainment, facultyFeedback, quizzes: quizStatus, summary });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

/* ===== GET DISTINCT SEMESTERS FROM FEEDBACKS (WITH METADATA) ===== */
export const getDistinctSemesters = async (req, res) => {
    try {
        const { admissionYear, academicTerm, type } = req.query;

        // Migration to Supabase
        let queryBuilder = supabase.from('feedbacks').select('semester').eq('status', 'published');
        if (admissionYear) queryBuilder = queryBuilder.eq('admissionYear', admissionYear);
        if (academicTerm) queryBuilder = queryBuilder.eq('academicTerm', academicTerm);
        if (type) queryBuilder = queryBuilder.eq('type', type);

        const { data: feedbacks, error } = await queryBuilder;
        if (error) throw error;

        const semesters = [...new Set(feedbacks.map(f => f.semester))];

        semesters.sort((a, b) => {
            const numA = parseInt(normalizeSemester(a)) || 0;
            const numB = parseInt(normalizeSemester(b)) || 0;
            return numA - numB;
        });

        res.json(semesters);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

/* ===== GET STUDENT RESPONSES (FOR DOWNLOAD) ===== */
export const getStudentResponses = async (req, res) => {
    try {
        const { studentId, feedbackId } = req.query;
        console.log('[student-responses] studentId:', studentId, 'feedbackId:', feedbackId);
        
        if (!studentId) return res.status(400).json({ error: "Student ID required" });

        const { data: responses, error } = await supabase
            .from('feedback_responses')
            .select('*')
            .eq('studentId', studentId);

        if (error) {
            console.log('[student-responses] Error fetching responses:', error);
            throw error;
        }
        
        console.log('[student-responses] Found responses:', responses?.length);

        if (feedbackId) {
            const response = responses.find(r => r.feedbackId === feedbackId);
            if (!response) {
                return res.status(404).json({ error: "Response not found" });
            }
            const feedback = (await supabase.from('feedbacks').select('*').eq('id', response.feedbackId).single()).data;
            return res.json({
                ...serializeRecord(response),
                feedback: serializeRecord(feedback)
            });
        }

        if (!responses?.length) {
            return res.json([]);
        }

        const feedbackIds = [...new Set(responses.map(r => r.feedbackId))];
        const { data: feedbacks } = await supabase.from('feedbacks').select('*').in('id', feedbackIds);
        const feedbackMap = {};
        feedbacks?.forEach(f => { feedbackMap[f.id] = f; });

        const formattedData = responses
            .map(r => {
                const feedback = feedbackMap[r.feedbackId];
                if (!feedback) return null;
                return {
                    Subject: feedback.subject,
                    Semester: feedback.semester,
                    Type: feedback.type,
                    Data: r.answers.map((ans, idx) => ({
                        Question: feedback.questions[idx]?.question || feedback.questions[idx]?.text || `Question ${idx + 1}`,
                        Answer: ans
                    }))
                };
            })
            .filter(Boolean);

        console.log('[student-responses] Formatted data:', formattedData?.length);
        res.json(formattedData);
    } catch (err) {
        console.error('[student-responses] Catch error:', err.message);
        res.status(500).json({ error: err.message });
    }
};
