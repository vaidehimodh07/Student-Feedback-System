import supabase from "../config/supabase.js";
import * as otpService from "../utils/otpService.js";
import bcrypt from "bcryptjs";
import { createNotification } from "./notificationController.js";
import { serializeRecord } from "../utils/serializeRecord.js";
import { normalizeSemester, toSemFormat, calculateSemesterForAcademicYear } from "../utils/normalization.js";

/* ===== REGISTER (PUBLIC) ===== */
export const registerFaculty = async (req, res) => {
    try {
        const { facultyId, email } = req.body;
        console.log("=== REGISTRATION ATTEMPT ===");
        console.log("Payload:", req.body);

        // Migration to Supabase
        const { data: existingFaculty, error: fetchError } = await supabase
            .from('faculty')
            .select('facultyId, email')
            .or(`facultyId.eq.${facultyId},email.eq.${email}`)
            .maybeSingle();

        if (existingFaculty) {
            console.log("Registration Failed: Duplicate FacultyID or Email");
            return res.status(400).json({ error: "Faculty with this ID or Email already exists" });
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(req.body.password, salt);

        const { data: faculty, error: insertError } = await supabase
            .from('faculty')
            .insert([{ ...req.body, password: hashedPassword }])
            .select()
            .single();

        if (insertError) throw insertError;

        console.log("Registration Success:", facultyId);

        await createNotification({
            recipientType: "faculty",
            recipientId: faculty.id,
            type: "registration",
            title: "Welcome!",
            message: "Your registration as faculty was successful."
        });

        res.status(201).json({ message: "Faculty registered successfully" });
    } catch (err) {
        console.error("Registration Error Details:", err);
        res.status(400).json({ error: err.message });
    }
};

/* ===== LOGIN STEP 1 (VERIFY CREDENTIALS & SEND OTP) ===== */
export const loginFaculty = async (req, res) => {
    try {
        const { facultyId, password } = req.body;
        console.log("=== LOGIN ATTEMPT ===");
        console.log("Faculty ID:", facultyId);

        // Migration to Supabase
        const { data: faculty, error } = await supabase
            .from('faculty')
            .select('*')
            .eq('facultyId', facultyId)
            .single();

        // Distinguish between a real DB failure and "faculty simply doesn't exist".
        // neonHttp.js returns { error: string } on DB errors — that string is truthy
        // and would previously cause a misleading 401 ("Faculty not found") even when
        // the actual cause was a network/DB error, not a missing account.
        if (error) {
            console.error("Login DB error for facultyId:", facultyId, "| error:", error);
            return res.status(500).json({ message: "Server error — please try again." });
        }
        if (!faculty) {
            console.log("Login Failed: Faculty not found for ID:", facultyId);
            return res.status(401).json({ message: "Faculty not found" });
        }

        // Secure Password Check
        const isMatch = await bcrypt.compare(password, faculty.password);
        if (!isMatch) {
            console.log("Login Failed: Invalid password for faculty:", facultyId);
            return res.status(401).json({ message: "Invalid password" });
        }

        // Generate OTP for EMAIL
        await otpService.generateOtp(faculty.email);
        console.log("OTP sent to:", faculty.email);

        res.json({ message: "OTP sent", contact: faculty.email, facultyId: faculty.facultyId, requireOtp: true });
    } catch (err) {
        console.error("Login Error:", err);
        res.status(500).json({ message: "Server error" });
    }
};

/* ===== LOGIN STEP 2 (VERIFY OTP) ===== */
export const loginVerifyFaculty = async (req, res) => {
    try {
        const { facultyId, otp } = req.body;
        console.log("=== OTP VERIFICATION ===");
        console.log("Faculty ID:", facultyId);

        // Migration to Supabase
        const { data: faculty, error } = await supabase
            .from('faculty')
            .select('*')
            .eq('facultyId', facultyId)
            .single();

        if (error) {
            console.error("OTP Verification DB error for facultyId:", facultyId, "| error:", error);
            return res.status(500).json({ message: "Server error — please try again." });
        }
        if (!faculty) return res.status(401).json({ message: "Faculty not found" });

        const isValid = await otpService.verifyOtp(faculty.email, otp);
        if (!isValid) return res.status(400).json({ message: "Invalid OTP" });

        console.log("Login Success:", facultyId);
        res.json(serializeRecord(faculty, { removeFields: ["password"] }));

        await createNotification({
            recipientType: "faculty",
            recipientId: faculty.id,
            type: "login",
            title: "Security Alert",
            message: "A new login was detected on your faculty account."
        });
    } catch (err) {
        console.error("OTP Verification Error:", err);
        res.status(500).json({ message: "Server error" });
    }
};

/* ===== UPDATE PROFILE ===== */
export const updateFacultyProfile = async (req, res) => {
    try {
        const { id } = req.params;

        // Only allow editing name/contact/department from this endpoint —
        // facultyId, email, password, and any role/permission fields must
        // not be changeable here.
        const { name, contact, department } = req.body;
        const updates = {};
        if (name !== undefined) updates.name = name;
        if (contact !== undefined) updates.contact = contact;
        if (department !== undefined) updates.department = department;

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({ error: "No editable fields provided." });
        }

        // Migration to Supabase
        const { data, error } = await supabase
            .from('faculty')
            .update(updates)
            .eq('id', id)
            .select()
            .single();

        if (error) throw error;
        res.json(serializeRecord(data, { removeFields: ["password"] }));
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
};

/* ===== FACULTY ENGAGEMENT TRACKER ===== */
export const getFacultyEngagementTracker = async (req, res) => {
    try {
        const { facultyId } = req.params;
        const { semester, division, academicYear } = req.query;

        if (!facultyId) {
            return res.status(400).json({ error: "Faculty ID is required" });
        }

        const semNum = semester ? normalizeSemester(semester) : "";
        const feedbackSemester = semester ? toSemFormat(semester) : "";

        let feedbackQuery = supabase
            .from("feedbacks")
            .select("*")
            .eq("facultyId", facultyId)
            .eq("status", "published")
            .order("created_at", { ascending: false });

        if (semester) {
            feedbackQuery = feedbackQuery.in("semester", [feedbackSemester, semNum, String(semester)]);
        }

        if (academicYear) {
            feedbackQuery = feedbackQuery.or(`academicYear.eq.${academicYear},academicYear.is.null,academicYear.eq.`);
        }

        if (division) {
            feedbackQuery = feedbackQuery.or(`division.eq.${division},division.is.null,division.eq.,division.eq.All`);
        }

        const { data: feedbacks, error: feedbackError } = await feedbackQuery;
        if (feedbackError) throw feedbackError;

        let quizQuery = supabase
            .from("quizzes")
            .select("*")
            .eq("facultyId", facultyId)
            .eq("status", "published")
            .order("created_at", { ascending: false });

        if (semester) {
            quizQuery = quizQuery.in("semester", [feedbackSemester, semNum, String(semester)]);
        }

        const { data: quizzes, error: quizError } = await quizQuery;
        if (quizError) throw quizError;

        let students;
        if (academicYear && semester) {
            // When filtering by a specific academic year, compute each student's
            // semester for that year instead of relying on the stored semester.
            const { data: allStudents, error: studentError } = await supabase
                .from("students")
                .select("*");

            if (studentError) throw studentError;

            students = allStudents.filter((s) => {
                if (s.status === "graduated") return false;
                if (!s.admissionYear) return false;
                const computed = calculateSemesterForAcademicYear(s.admissionYear, academicYear).semester;
                // Within an academic year the student is in either the odd term
                // (computed) or the even term (computed + 1).  Both must be ≤ 6.
                const oddSem = computed;
                const evenSem = computed + 1;
                const matchOdd = String(semNum) === String(oddSem) || String(feedbackSemester) === String(oddSem);
                const matchEven = evenSem <= 6 && (String(semNum) === String(evenSem) || String(feedbackSemester) === String(evenSem));
                if (!matchOdd && !matchEven) return false;
                if (division && s.className !== division && s.semester !== division) return false;
                return true;
            });
        } else {
            let studentQuery = supabase.from("students").select("*");
            if (semester) {
                studentQuery = studentQuery.in("semester", [semNum, feedbackSemester, String(semester), division].filter(Boolean));
            }
            if (division) {
                studentQuery = studentQuery.or(`className.eq.${division},semester.eq.${division}`);
            }

            const { data: fetchedStudents, error: studentError } = await studentQuery.order("enrollment", { ascending: true });
            if (studentError) throw studentError;
            students = (fetchedStudents || []).filter((s) => s.status !== "graduated");
        }

        const latestFeedback = feedbacks[0] || null;
        const latestQuiz = quizzes[0] || null;

        const studentIds = students.map((item) => item.id);

        let feedbackResponsesResult = { data: [], error: null };
        let quizResponsesResult = { data: [], error: null };

        if (studentIds.length > 0) {
            [feedbackResponsesResult, quizResponsesResult] = await Promise.all([
                latestFeedback
                    ? supabase
                        .from("feedback_responses")
                        .select("*")
                        .eq("feedbackId", latestFeedback.id)
                        .in("studentId", studentIds)
                    : Promise.resolve({ data: [], error: null }),
                latestQuiz
                    ? supabase
                        .from("quiz_responses")
                        .select("*")
                        .eq("quizId", latestQuiz.id)
                        .in("studentId", studentIds)
                    : Promise.resolve({ data: [], error: null })
            ]);
        }

        if (feedbackResponsesResult.error) throw feedbackResponsesResult.error;
        if (quizResponsesResult.error) throw quizResponsesResult.error;

        const feedbackResponseMap = new Map(
            (feedbackResponsesResult.data || []).map((item) => [item.studentId, item])
        );
        const quizResponseMap = new Map(
            (quizResponsesResult.data || []).map((item) => [item.studentId, item])
        );

        const trackerRows = students.map((student) => {
            const feedbackResponse = latestFeedback ? feedbackResponseMap.get(student.id) : null;
            const quizResponse = latestQuiz ? quizResponseMap.get(student.id) : null;

            return {
                studentId: student.id,
                enrollment: student.enrollment,
                name: student.name,
                className: student.className || student.semester,
                division: student.division,
                feedbackCompleted: Boolean(feedbackResponse),
                feedbackSubmittedAt: feedbackResponse?.created_at || null,
                quizCompleted: Boolean(quizResponse),
                quizSubmittedAt: quizResponse?.submittedAt || quizResponse?.created_at || null,
                quizScore: quizResponse ? `${quizResponse.score}/${quizResponse.total}` : null,
                pendingItems: [
                    ...(latestFeedback && !feedbackResponse ? ["feedback"] : []),
                    ...(latestQuiz && !quizResponse ? ["quiz"] : [])
                ]
            };
        });

        res.json({
            latestFeedback: latestFeedback ? serializeRecord(latestFeedback) : null,
            latestQuiz: latestQuiz ? serializeRecord(latestQuiz) : null,
            students: trackerRows,
            summary: {
                totalStudents: students.length,
                feedbackCompleted: trackerRows.filter((item) => item.feedbackCompleted).length,
                feedbackPending: trackerRows.filter((item) => latestFeedback && !item.feedbackCompleted).length,
                quizCompleted: trackerRows.filter((item) => item.quizCompleted).length,
                quizPending: trackerRows.filter((item) => latestQuiz && !item.quizCompleted).length
            }
        });
    } catch (err) {
        console.error("getFacultyEngagementTracker error:", err);
        res.status(500).json({ error: err?.message || String(err) });
    }
};
