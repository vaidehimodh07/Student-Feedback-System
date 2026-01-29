const Faculty = require("../models/Faculty");
const otpService = require("../utils/otpService");
const bcrypt = require("bcryptjs");
const { createNotification } = require("./notificationController");

/* ===== REGISTER (PUBLIC) ===== */
exports.registerFaculty = async (req, res) => {
    try {
        const { facultyId, email } = req.body;
        console.log("=== REGISTRATION ATTEMPT ===");
        console.log("Payload:", req.body);

        // Check if faculty already exists
        const existingFaculty = await Faculty.findOne({ $or: [{ facultyId }, { email }] });
        if (existingFaculty) {
            console.log("Registration Failed: Duplicate FacultyID or Email");
            return res.status(400).json({ error: "Faculty with this ID or Email already exists" });
        }

        const faculty = new Faculty(req.body);
        await faculty.save();
        console.log("Registration Success:", facultyId);

        await createNotification({
            recipientType: "faculty",
            recipientId: faculty._id,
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
exports.loginFaculty = async (req, res) => {
    try {
        const { facultyId, password } = req.body;
        console.log("=== LOGIN ATTEMPT ===");
        console.log("Faculty ID:", facultyId);

        const faculty = await Faculty.findOne({ facultyId });
        if (!faculty) {
            console.log("Login Failed: Faculty not found");
            return res.status(401).json({ message: "Faculty not found" });
        }

        // Secure Password Check
        const isMatch = await bcrypt.compare(password, faculty.password);
        if (!isMatch) {
            console.log("Login Failed: Invalid password");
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
exports.loginVerifyFaculty = async (req, res) => {
    try {
        const { facultyId, otp } = req.body;
        console.log("=== OTP VERIFICATION ===");
        console.log("Faculty ID:", facultyId);

        const faculty = await Faculty.findOne({ facultyId });
        if (!faculty) return res.status(401).json({ message: "Faculty not found" });

        const isValid = await otpService.verifyOtp(faculty.email, otp);
        if (!isValid) return res.status(400).json({ message: "Invalid OTP" });

        console.log("Login Success:", facultyId);
        res.json(faculty);

        await createNotification({
            recipientType: "faculty",
            recipientId: faculty._id,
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
exports.updateFacultyProfile = async (req, res) => {
    try {
        const { id } = req.params;
        const updated = await Faculty.findByIdAndUpdate(id, req.body, { new: true });
        res.json(updated);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
};
