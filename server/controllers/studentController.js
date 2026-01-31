const Student = require("../models/Student");
const mailService = require("../utils/mailService");
const otpService = require("../utils/otpService");
const bcrypt = require("bcryptjs");
const { createNotification } = require("./notificationController");

// Helper to generate 8-char random password
const generateRandomPassword = () => {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    let password = "";
    for (let i = 0; i < 8; i++) {
        password += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return password;
};

const { normalizeSemester } = require("../utils/normalization");

/* ===== BULK REGISTER (CALLED BY FACULTY) ===== */
exports.bulkRegister = async (req, res) => {
    try {
        const { students } = req.body;
        console.log(`[BULK REGISTER] Starting process for ${students?.length} records.`);

        if (!students || !Array.isArray(students)) {
            return res.status(400).json({ error: "Invalid data format. Expected an array of students." });
        }

        const stats = { created: 0, skipped: 0, errors: [] };

        let idx = 0;
        for (let data of students) {
            idx++;
            try {
                // Normalize keys (Handle whitespace and case differences)
                const normalizedData = {};
                Object.keys(data).forEach(key => {
                    if (key) {
                        const normalizedKey = key.trim().toLowerCase();
                        normalizedData[normalizedKey] = data[key];
                    }
                });

                // Map common synonyms to schema fields
                const enrollment = normalizedData.enrollment || normalizedData["enrollment no"] || normalizedData["enrollment number"];
                const emailInput = normalizedData.email || normalizedData["email address"] || normalizedData["email id"];
                const nameInput = normalizedData.name || normalizedData["student name"] || normalizedData["full name"];
                const semester = normalizedData.semester || normalizedData.sem;
                const classNameRaw = normalizedData.classname || normalizedData.class || normalizedData.division || normalizedData.semester;

                // Ensure normalized data is present in 'data' object for Mongoose
                data.enrollment = enrollment;
                data.name = nameInput;

                // Sanitize Email: Treat empty strings as undefined to avoid Unique Index violations (Sparse)
                if (emailInput && String(emailInput).trim().length > 0) {
                    data.email = String(emailInput).trim();
                } else {
                    data.email = undefined; // Do not save field
                }

                // Automatic Admission Year Mapping (e.g., "23" -> "2023-24")
                if (enrollment && String(enrollment).length >= 2) {
                    const startDigits = String(enrollment).substring(0, 2);
                    if (/^\d+$/.test(startDigits)) {
                        const year = parseInt(startDigits);
                        data.admissionYear = `20${year}-${year + 1}`;
                        console.log(`[Row ${idx}] Mapped Admission Year: ${data.admissionYear}`);
                    }
                }

                if (!enrollment) {
                    console.warn(`[Row ${idx}] Skipped: Missing Enrollment Number`);
                    stats.errors.push({ row: idx, error: "Missing Enrollment Number" });
                    continue;
                }

                const existing = await Student.findOne({ enrollment });
                if (existing) {
                    console.log(`[Row ${idx}] Skipped: Duplicate Enrollment ${enrollment}`);
                    stats.skipped++;
                    continue;
                }

                const rawPassword = generateRandomPassword();

                // Normalize semester and handle className
                let sem = semester;
                let cName = classNameRaw;

                if (sem) {
                    // Extract numerical semester (e.g. "IT63" or "6" -> "6")
                    const match = String(sem).match(/[1-8]/);
                    const normalizedSem = match ? match[0] : String(sem);
                    data.semester = normalizedSem;
                }

                // If the input semester was actually a class name (e.g. IT61), store it in className as numeric
                if (cName) {
                    const num = String(cName).replace(/\D/g, '');
                    if (num) {
                        data.className = num;
                    } else {
                        // If no digits found, keep as is
                        data.className = cName;
                    }
                } else {
                    // Fallback to a generic format if no class name provided
                    data.className = `Class-${data.semester || "Unknown"}`;
                }

                const student = new Student({ ...data, password: rawPassword });
                await student.save();
                console.log(`[Row ${idx}] Success: Created ${enrollment}`);

                // Send Email (Failures here should not rollback student creation, just log error)
                try {
                    await mailService.sendCredentials(data.email, data.enrollment, rawPassword);
                } catch (emailErr) {
                    console.error(`[Row ${idx}] Email Failed for ${enrollment}:`, emailErr.message);
                    // We don't stop the process, but maybe note it?
                    // stats.errors.push({ enrollment, error: "Email Failed: " + emailErr.message });
                }

                stats.created++;
            } catch (err) {
                console.error(`[Row ${idx}] Error processing ${data?.enrollment}:`, err.message);
                stats.errors.push({ enrollment: data.enrollment, error: err.message });
            }
        }

        console.log(`[BULK REGISTER DONE] Created: ${stats.created}, Skipped: ${stats.skipped}, Errors: ${stats.errors.length}`);
        res.status(201).json({ message: "Bulk registration completed", stats });
    } catch (err) {
        console.error("Critical Bulk Register Error:", err);
        res.status(500).json({ error: err.message });
    }
};

/* ===== CHANGE PASSWORD (CALLED BY STUDENT) ===== */
exports.changePassword = async (req, res) => {
    try {
        const { id } = req.params;
        const { currentPassword, newPassword } = req.body;

        const student = await Student.findById(id);
        if (!student) return res.status(404).json({ error: "Student not found" });

        const isMatch = await bcrypt.compare(currentPassword, student.password);
        if (!isMatch) return res.status(400).json({ error: "Invalid current password" });

        student.password = newPassword;
        await student.save();

        res.json({ message: "Password updated successfully" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

/* ===== REGISTER (REPLACED BY BULK UPLOAD) ===== */
exports.registerStudent = async (req, res) => {
    try {
        const studentData = req.body;

        // Check if student already exists
        const existingStudent = await Student.findOne({ enrollment: studentData.enrollment });
        if (existingStudent) {
            return res.status(400).json({ error: "Student with this enrollment already exists" });
        }

        const student = new Student({ ...studentData });
        await student.save();

        await createNotification({
            recipientType: "student",
            recipientId: student._id,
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
exports.sendOtp = async (req, res) => {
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
exports.loginStudent = async (req, res) => {
    try {
        const { enrollment, password } = req.body;
        const student = await Student.findOne({ enrollment });

        if (!student) return res.status(401).json({ message: "Student not found" });

        // Secure Password Check
        const isMatch = await bcrypt.compare(password, student.password);
        if (!isMatch) return res.status(401).json({ message: "Wrong password" });

        // Direct Login as per new requirement
        res.json(student);

    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Server error" });
    }
};

/* ===== LOGIN STEP 2 (VERIFY OTP) ===== */
exports.loginVerify = async (req, res) => {
    try {
        const { enrollment, otp } = req.body;
        const student = await Student.findOne({ enrollment });

        if (!student) return res.status(401).json({ message: "Student not found" });

        const isValid = await otpService.verifyOtp(student.email, otp);
        if (!isValid) return res.status(400).json({ message: "Invalid OTP" });

        // In a real app, generate JWT token here
        res.json(student);

        await createNotification({
            recipientType: "student",
            recipientId: student._id,
            type: "login",
            title: "Security Alert",
            message: "A new login was detected on your account."
        });
    } catch (err) {
        res.status(500).json({ message: "Server error" });
    }
};

/* ===== GET CLASSES BY SEMESTER ===== */
exports.getClasses = async (req, res) => {
    try {
        const { semester } = req.query;
        if (!semester) return res.status(400).json({ error: "Semester required" });

        // Normalize semester to match stored format
        const normalizedSem = normalizeSemester(semester);

        const classes = await Student.find({ semester: normalizedSem }).distinct("className");
        classes.sort();

        res.json(classes);
    } catch (err) {
        console.error("Error fetching classes:", err);
        res.status(500).json({ error: err.message });
    }
};

/* ===== GET DIVISIONS BY CLASS (FOR ANALYTICS) ===== */
exports.getDivisions = async (req, res) => {
    try {
        const { className } = req.query; // e.g. IT61
        if (!className) return res.status(400).json({ error: "Class Name required" });

        const divisions = await Student.find({ className }).distinct("division");
        divisions.sort();

        res.json(divisions);
    } catch (err) {
        console.error("Error fetching divisions:", err);
        res.status(500).json({ error: err.message });
    }
};

/* ===== GET DISTINCT SEMESTERS ===== */
exports.getSemesters = async (req, res) => {
    console.log("Fetching distinct semesters");
    try {
        const semesters = await Student.distinct("semester");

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
exports.getAllStudents = async (req, res) => {
    try {
        const students = await Student.find();
        res.json(students);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

/* ===== APPROVE STUDENT ===== */
exports.approveStudent = async (req, res) => {
    try {
        await Student.findByIdAndUpdate(req.params.id, { approved: true });
        res.json({ message: "Student approved" });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};
/* ===== GET STUDENT COUNT BY SEMESTER ===== */
exports.getStudentCount = async (req, res) => {
    try {
        const { semester } = req.params;
        const { division } = req.query;

        // Normalize semester (e.g. "Sem 6" or "IT63" -> "6")
        const normalizedSem = normalizeSemester(semester);

        let query = {};
        query.semester = normalizedSem;

        // If division/class is provided (e.g. "61")
        if (division) {
            const classNum = division.replace(/\D/g, '');
            query.className = classNum;
        }

        // If subDivision is provided (e.g. "A" or "611")
        if (req.query.subDivision) {
            query.division = req.query.subDivision;
        }

        const count = await Student.countDocuments(query);
        res.json({ count });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};
/* ===== UPDATE PROFILE ===== */
exports.updateStudentProfile = async (req, res) => {
    try {
        const { id } = req.params;
        const data = { ...req.body };

        // Enforce numeric class name if provided
        if (data.className) {
            data.className = data.className.replace(/\D/g, '');
        }

        const updated = await Student.findByIdAndUpdate(id, data, { new: true });
        res.json(updated);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
};
