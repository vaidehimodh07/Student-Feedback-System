import supabase from "../config/supabase.js";
import * as mailService from "../utils/mailService.js";
import * as otpService from "../utils/otpService.js";
import bcrypt from "bcryptjs";
import { createNotification } from "./notificationController.js";
import { serializeRecord } from "../utils/serializeRecord.js";

import { normalizeSemester, calculateCurrentSemester } from "../utils/normalization.js";

// Helper to generate 8-char random password
const generateRandomPassword = () => {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    let password = "";
    for (let i = 0; i < 8; i++) {
        password += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return password;
};

/**
 * If a student record has an admissionYear on file, recompute their current
 * semester from it (GTU-style Aug/Jan term cutover — see
 * calculateCurrentSemester in utils/normalization.js) and persist the
 * update if it changed. This is what lets a student who was uploaded in
 * Semester 1 automatically show up as Semester 2, 3, 4... in later terms
 * without a faculty member re-uploading their record every semester.
 *
 * Students with no admissionYear on file (e.g. legacy rows uploaded before
 * this field existed) are left untouched — their semester stays whatever
 * was set at upload time.
 *
 * Students with `semesterManualOverride: true` (set when a faculty member
 * manually corrects a detained student's semester — see
 * `setStudentSemester` below) are also skipped, so the auto-calc doesn't
 * immediately overwrite the correction back to whatever admissionYear
 * alone would imply.
 */
const syncSemesterFromAdmissionYear = async (student) => {
    if (!student?.admissionYear) return student;
    if (student.semesterManualOverride) return student;

    const computedSemester = String(calculateCurrentSemester(student.admissionYear));
    if (normalizeSemester(student.semester) === computedSemester) return student;

    const { data: updated, error } = await supabase
        .from("students")
        .update({ semester: computedSemester })
        .eq("id", student.id)
        .select()
        .single();

    if (error) {
        console.error(`[syncSemesterFromAdmissionYear] Failed to update semester for ${student.enrollment}: ${error.message}`);
        return student;
    }

    return updated;
};

/* ===== BULK REGISTER (CALLED BY FACULTY) ===== */
export const bulkRegister = async (req, res) => {
    try {
        const { students } = req.body; // Array of { enrollment, name, email, contact, address, semester, division }
        console.log("BULK REGISTER PAYLOAD:", JSON.stringify(students, null, 2));

        if (!students || !Array.isArray(students)) {
            return res.status(400).json({ error: "Invalid data format. Expected an array of students." });
        }

        // emailFailed is separate from errors:
        //   errors      = student row was NOT created (DB failure or bad data)
        //   emailFailed = student row WAS created, but credential email did not send
        //                 → student exists in DB but never received their password
        const stats = { created: 0, skipped: 0, errors: [], emailFailed: [] };

        for (const data of students) {
            try {
                // Migration to Supabase
                const { data: existing, error: fetchError } = await supabase
                    .from('students')
                    .select('enrollment')
                    .eq('enrollment', data.enrollment)
                    .maybeSingle();

                if (existing) {
                    stats.skipped++;
                    continue;
                }

                const rawPassword = generateRandomPassword();
                const salt = await bcrypt.genSalt(10);
                const hashedPassword = await bcrypt.hash(rawPassword, salt);

                // Normalize semester and handle className.
                // If the sheet provides an explicit semester, honor it (the
                // faculty is telling us exactly which semester this batch
                // belongs to right now). Otherwise, if an admissionYear is
                // provided, treat it as the source of truth for the CURRENT
                // semester (auto-computed via GTU's Aug/Jan term calendar).
                let cName = data.className || data.class || data.semester;

                const sheetSemester = data.semester !== undefined && String(data.semester).trim() !== "";
                if (sheetSemester) {
                    const match = String(data.semester).match(/[1-8]/);
                    data.semester = match ? match[0] : String(data.semester);
                    // Faculty explicitly set this semester in the sheet, so
                    // pin it as a manual override — otherwise the
                    // admissionYear auto-calc would immediately overwrite it
                    // back on the next fetch.
                    data.semesterManualOverride = true;
                } else if (data.admissionYear) {
                    data.semester = String(calculateCurrentSemester(data.admissionYear));
                }

                if (cName && /[A-Z]{2,}\d{1,}/i.test(cName)) {
                    data.className = cName;
                } else if (!data.className) {
                    data.className = `Class-${data.semester || "Unknown"}`;
                }

                // Normalize the academic year the student is currently in to
                // the same "YYYY-YY" shape used by academic_years / feedback
                // forms (e.g. "2024" -> "2024-25") so strict year-matching
                // works. A blank academicYear is dropped so the student is
                // not visible to any forms until faculty assigns a year.
                if (!data.academicYear || !String(data.academicYear).trim()) {
                    delete data.academicYear;
                } else {
                    const ay = String(data.academicYear).trim();
                    data.academicYear = /^\d{4}$/.test(ay)
                        ? `${ay}-${(parseInt(ay, 10) + 1).toString().slice(-2)}`
                        : ay;
                }

                const { error: insertError } = await supabase
                    .from('students')
                    .insert([{ ...data, password: hashedPassword }]);

                if (insertError) throw insertError;

                // The DB row is now committed. Attempt to send credentials email.
                // We deliberately separate this try/catch from the one above:
                // a failed email should not undo the successful insert, but it
                // must be surfaced so the faculty knows to resend credentials.
                console.log(`[bulkRegister] DB insert OK for ${data.enrollment} — attempting credential email to ${data.email}`);
                try {
                    await mailService.sendCredentials(data.email, data.enrollment, rawPassword);
                    stats.created++;
                    console.log(`[bulkRegister] Credential email sent OK for ${data.enrollment}`);
                } catch (emailErr) {
                    // Row is in DB; student can still log in once someone resends or
                    // manually provides credentials. Record the failure explicitly.
                    console.error(`[bulkRegister] CREDENTIAL EMAIL FAILED for ${data.enrollment}: ${emailErr.message}`);
                    stats.emailFailed.push({
                        enrollment: data.enrollment,
                        email: data.email,
                        error: emailErr.message,
                    });
                    // Still count as created (row exists) so the faculty knows the
                    // student was registered — just not emailed.
                    stats.created++;
                }
            } catch (err) {
                // DB insert or pre-insert step failed — row was not created.
                console.error(`[bulkRegister] INSERT FAILED for ${data.enrollment}: ${err.message}`);
                stats.errors.push({ enrollment: data.enrollment, error: err.message });
            }
        }

        const message = stats.emailFailed.length > 0
            ? `Bulk registration completed. ${stats.created} student(s) created, but ${stats.emailFailed.length} credential email(s) failed to send — see stats.emailFailed.`
            : "Bulk registration completed";

        res.status(201).json({ message, stats });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

/* ===== CHANGE PASSWORD (CALLED BY STUDENT) ===== */
export const changePassword = async (req, res) => {
    try {
        const { id } = req.params;
        const { currentPassword, newPassword } = req.body;

        // Migration to Supabase
        const { data: student, error: fetchError } = await supabase
            .from('students')
            .select('password')
            .eq('id', id)
            .single();

        if (fetchError || !student) return res.status(404).json({ error: "Student not found" });

        const isMatch = await bcrypt.compare(currentPassword, student.password);
        if (!isMatch) return res.status(400).json({ error: "Invalid current password" });

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(newPassword, salt);

        const { error: updateError } = await supabase
            .from('students')
            .update({ password: hashedPassword })
            .eq('id', id);

        if (updateError) throw updateError;

        res.json({ message: "Password updated successfully" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

/* ===== REGISTER (REPLACED BY BULK UPLOAD) ===== */
export const registerStudent = async (req, res) => {
    try {
        const studentData = req.body;

        // Migration to Supabase
        const { data: existingStudent, error: fetchError } = await supabase
            .from('students')
            .select('enrollment')
            .eq('enrollment', studentData.enrollment)
            .maybeSingle();

        if (existingStudent) {
            return res.status(400).json({ error: "Student with this enrollment already exists" });
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(studentData.password, salt);

        const { data: student, error: insertError } = await supabase
            .from('students')
            .insert([{ ...studentData, password: hashedPassword }])
            .select()
            .single();

        if (insertError) throw insertError;

        await createNotification({
            recipientType: "student",
            recipientId: student.id,
            type: "registration",
            title: "Welcome!",
            message: "Your registration was successful."
        });

        res.status(201).json({ message: "Student registered successfully" });
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
};

/* ===== SEND OTP ===== */
export const sendOtp = async (req, res) => {
    try {
        const { email } = req.body;
        if (!email) return res.status(400).json({ error: "Email required" });

        await otpService.generateOtp(email);
        res.json({ message: "OTP sent to your email" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

/* ===== LOGIN (DIRECT WITHOUT OTP) ===== */
export const loginStudent = async (req, res) => {
    try {
        const { enrollment, password } = req.body;

        // Migration to Supabase
        const { data: student, error } = await supabase
            .from('students')
            .select('*')
            .eq('enrollment', enrollment)
            .single();

        if (error || !student) return res.status(401).json({ message: "Student not found" });

        // Secure Password Check (bcrypt still works on the fetched password string)
        const isMatch = await bcrypt.compare(password, student.password);
        if (!isMatch) return res.status(401).json({ message: "Wrong password" });

        // Auto-advance the student's semester if enough time has passed
        // since their admission year (see syncSemesterFromAdmissionYear).
        const freshStudent = await syncSemesterFromAdmissionYear(student);

        // Direct Login as per requirement
        res.json(serializeRecord(freshStudent, { removeFields: ["password"] }));

    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server error" });
    }
};

/* ===== LOGIN STEP 2 (VERIFY OTP) ===== */
export const loginVerify = async (req, res) => {
    try {
        const { enrollment, otp } = req.body;
        
        // Migration to Supabase
        const { data: student, error } = await supabase
            .from('students')
            .select('*')
            .eq('enrollment', enrollment)
            .single();

        if (error || !student) return res.status(401).json({ message: "Student not found" });

        const isValid = await otpService.verifyOtp(student.email, otp);
        if (!isValid) return res.status(400).json({ message: "Invalid OTP" });

        // Auto-advance the student's semester if enough time has passed
        // since their admission year.
        const freshStudent = await syncSemesterFromAdmissionYear(student);

        // In a real app, generate JWT token here
        res.json(serializeRecord(freshStudent, { removeFields: ["password"] }));

        await createNotification({
            recipientType: "student",
            recipientId: student.id,
            type: "login",
            title: "Security Alert",
            message: "A new login was detected on your account."
        });
    } catch (err) {
        res.status(500).json({ message: "Server error" });
    }
};

/* ===== GET CLASSES BY SEMESTER ===== */
export const getClasses = async (req, res) => {
    try {
        const { semester } = req.query;
        if (!semester) return res.status(400).json({ error: "Semester required" });

        // Normalize semester to match stored format
        const normalizedSem = normalizeSemester(semester);

        // Migration to Supabase: Get distinct classNames for a semester
        const { data, error } = await supabase
            .from('students')
            .select('className')
            .eq('semester', normalizedSem);
        
        if (error) throw error;
        
        // Manual distinct and sort (Supabase select unique is more complex)
        const classes = [...new Set(data.map(item => item.className))].sort();

        res.json(classes);
    } catch (err) {
        console.error("Error fetching classes:", err);
        res.status(500).json({ error: err.message });
    }
};

/* ===== GET DIVISIONS BY CLASS AND SEMESTER ===== */
export const getDivisionsForClass = async (req, res) => {
    try {
        const { className, semester } = req.query; // e.g. className=41, semester=4
        if (!className) return res.status(400).json({ error: "Class Name required" });

        // Migration to Supabase
        let query = supabase
            .from('students')
            .select('division')
            .eq('className', className);

        if (semester) {
            query = query.eq('semester', normalizeSemester(semester));
        }

        const { data, error } = await query;
        if (error) throw error;

        const divisions = [...new Set(data.map(item => item.division))].sort();

        res.json(divisions);
    } catch (err) {
        console.error("Error fetching divisions:", err);
        res.status(500).json({ error: err.message });
    }
};

/* ===== GET DISTINCT SEMESTERS ===== */
export const getSemesters = async (req, res) => {
    console.log("Fetching distinct semesters");
    try {
        // Migration to Supabase
        const { data, error } = await supabase
            .from('students')
            .select('semester');
            
        if (error) throw error;
        
        const semesters = [...new Set(data.map(item => item.semester))];

        semesters.sort((a, b) => {
            const numA = parseInt(normalizeSemester(a)) || 0;
            const numB = parseInt(normalizeSemester(b)) || 0;
            return numA - numB;
        });

        res.json(semesters);
    } catch (err) {
        console.error("Error fetching semesters:", err);
        res.status(500).json({ error: err.message });
    }
};

/* ===== GET ALL STUDENTS ===== */
export const getAllStudents = async (req, res) => {
    try {
        // Migration to Supabase
        const { data, error } = await supabase
            .from('students')
            .select('*');

        if (error) throw error;

        // Auto-advance semesters for any student with an admissionYear
        // whose stored semester is now stale, in one batched pass rather
        // than a query per student.
        const updates = [];
        for (const student of data) {
            if (!student.admissionYear) continue;
            if (student.semesterManualOverride) continue; // detained student, faculty-set semester wins
            const computedSemester = String(calculateCurrentSemester(student.admissionYear));
            if (normalizeSemester(student.semester) !== computedSemester) {
                student.semester = computedSemester;
                updates.push({ id: student.id, semester: computedSemester });
            }
        }

        if (updates.length) {
            await Promise.all(
                updates.map(({ id, semester }) =>
                    supabase.from('students').update({ semester }).eq('id', id)
                )
            );
        }

        res.json(serializeRecord(data, { removeFields: ["password"] }));

        // OLD Mongoose call:
        // const students = await Student.find();
        // res.json(students);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

/* ===== MANUALLY SET STUDENT SEMESTER (e.g. for a detained student) =====
 * The admissionYear auto-calc has no way to know a student got detained
 * (held back a year for failing a semester) — it just keeps counting
 * forward from admission date. This endpoint lets faculty set the correct
 * semester by hand and marks the record with semesterManualOverride so the
 * auto-sync (syncSemesterFromAdmissionYear / getAllStudents batch pass)
 * stops fighting the correction on every login/fetch.
 *
 * Pass `clearOverride: true` instead of/with a semester to hand control
 * back to the auto-calc (e.g. once the detained student catches back up
 * and the admission-year math is correct again).
 */
export const setStudentSemester = async (req, res) => {
    try {
        const { semester, clearOverride } = req.body;
        const updatePayload = {};

        if (clearOverride) {
            updatePayload.semesterManualOverride = false;
            // Restore the auto-calculated semester from admissionYear so
            // "Reset Auto" immediately shows the correct value instead of
            // leaving the stale manually-set semester behind.
            const { data: current } = await supabase
                .from("students")
                .select("admissionYear")
                .eq("id", req.params.id)
                .single();
            if (current?.admissionYear) {
                updatePayload.semester = String(calculateCurrentSemester(current.admissionYear));
            }
        } else {
            if (!semester) {
                return res.status(400).json({ error: "semester is required unless clearOverride is true" });
            }
            const normalized = normalizeSemester(semester);
            const semNum = parseInt(normalized, 10);
            if (!semNum || semNum < 1 || semNum > 6) {
                return res.status(400).json({ error: "semester must be between 1 and 6" });
            }
            updatePayload.semester = String(semNum);
            updatePayload.semesterManualOverride = true;
        }

        const { data: updated, error } = await supabase
            .from("students")
            .update(updatePayload)
            .eq("id", req.params.id)
            .select()
            .single();

        if (error) throw error;
        res.json(serializeRecord(updated, { removeFields: ["password"] }));
    } catch (err) {
        console.error("Error setting student semester:", err);
        res.status(500).json({ error: err.message });
    }
};

/* ===== APPROVE STUDENT ===== */
export const approveStudent = async (req, res) => {
    try {
        const { error } = await supabase
            .from('students')
            .update({ approved: true })
            .eq('id', req.params.id);

        if (error) throw error;
        res.json({ message: "Student approved" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};
/* ===== GET STUDENT COUNT BY SEMESTER ===== */
export const getStudentCount = async (req, res) => {
    try {
        const { semester } = req.params;
        const { division } = req.query;

        // Normalize semester (e.g. "Sem 6" or "IT63" -> "6")
        const normalizedSem = normalizeSemester(semester);

        let queryBuilder = supabase.from('students').select('*', { count: 'exact', head: true });

        // If division is provided, it's the Class (e.g. IT61) which we store in 'semester' field of Student
        if (req.query.division) {
            queryBuilder = queryBuilder.eq('semester', req.query.division);
        } else {
            queryBuilder = queryBuilder.eq('semester', normalizedSem);
        }

        // If subDivision is provided, fix the query to use division field
        if (req.query.subDivision) {
            queryBuilder = queryBuilder.eq('division', req.query.subDivision);
        }

        const { count, error } = await queryBuilder;
        
        if (error) throw error;
        res.json({ count });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};
/* ===== UPDATE PROFILE ===== */
export const updateStudentProfile = async (req, res) => {
    try {
        const { id } = req.params;

        // Students may edit their own contact info; faculty management
        // (via /api/students/update/:id) may additionally edit
        // className/division/semester. Updating semester also marks the
        // record as manually overridden so the auto-promotion logic stops
        // overwriting the faculty-corrected value.
        const { contact, address, className, division, semester, name, email, enrollment, admissionYear, academicYear } = req.body;
        const updates = {};
        if (contact !== undefined) updates.contact = contact;
        if (address !== undefined) updates.address = address;
        if (className !== undefined) updates.className = className;
        if (division !== undefined) updates.division = division;
        if (name !== undefined) updates.name = name;
        if (email !== undefined) updates.email = email;
        if (enrollment !== undefined) updates.enrollment = enrollment;
        if (admissionYear !== undefined) updates.admissionYear = admissionYear;
        if (academicYear !== undefined) updates.academicYear = academicYear || null;
        if (semester !== undefined) {
            const normalized = normalizeSemester(semester);
            const semNum = parseInt(normalized, 10);
            if (!semNum || semNum < 1 || semNum > 6) {
                return res.status(400).json({ error: "semester must be between 1 and 6" });
            }
            updates.semester = String(semNum);
            updates.semesterManualOverride = true;
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({ error: "No editable fields provided." });
        }

        // Migration to Supabase
        const { data, error } = await supabase
            .from('students')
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
