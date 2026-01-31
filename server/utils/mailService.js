const nodemailer = require("nodemailer");
require("dotenv").config(); // Ensure env vars are loaded

// Check for required env variables
if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    console.error("FATAL ERROR: EMAIL_USER or EMAIL_PASS is missing in environment variables.");
}

const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
    },
});

// Verify connection configuration
transporter.verify(function (error, success) {
    if (error) {
        console.error("SMTP Connection Error:", error);
    } else {
        console.log("SMTP Server is ready to take our messages");
    }
});

exports.sendCredentials = async (email, enrollment, password) => {
    if (!email) {
        console.warn(`Skipping email for ${enrollment}: No email address provided.`);
        return;
    }

    const mailOptions = {
        from: `"College Portal" <${process.env.EMAIL_USER}>`,
        to: email,
        subject: "Your Student Portal Credentials",
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
                <h2 style="color: #4f46e5;">Welcome to the College Portal</h2>
                <p>Hello,</p>
                <p>Your student account has been successfully created. Please use the following credentials to login:</p>
                
                <div style="background-color: #f3f4f6; padding: 15px; border-radius: 8px; margin: 20px 0;">
                    <p style="margin: 5px 0;"><b>Enrollment Number:</b> ${enrollment}</p>
                    <p style="margin: 5px 0;"><b>Password:</b> ${password}</p>
                </div>
                
                <p>For security reasons, please change your password immediately after logging in.</p>
                
                <p style="margin-top: 20px;">
                    <a href="http://localhost:5173/student-login" 
                       style="background-color: #4f46e5; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px; display: inline-block;">
                        Login to Portal
                    </a>
                </p>
                <p style="color: #6b7280; font-size: 12px; margin-top: 30px;">This is an automated message. Please do not reply.</p>
            </div>
        `
    };

    try {
        const info = await transporter.sendMail(mailOptions);
        console.log(`[EMAIL SUCCESS] Sent to ${email} | MessageId: ${info.messageId}`);
        return info;
    } catch (err) {
        console.error(`[EMAIL FAILED] Could not send to ${email}:`, err.message);
        throw err; // Propagate error so controller knows it failed
    }
};
