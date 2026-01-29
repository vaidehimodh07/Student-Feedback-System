const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
    },
});

exports.sendCredentials = async (email, enrollment, password) => {
    const mailOptions = {
        from: '"College Portal" <no-reply@college.com>',
        to: email,
        subject: "Your Student Portal Credentials",
        html: `
            <h3>Welcome to the Student Portal</h3>
            <p>Your account has been created by the faculty.</p>
            <p><b>Enrollment Number:</b> ${enrollment}</p>
            <p><b>Password:</b> ${password}</p>
            <p>Please log in and change your password immediately.</p>
            <p><a href="http://localhost:5173/student-login">Click here to login</a></p>
        `
    };

    try {
        await transporter.sendMail(mailOptions);
        console.log(`Email sent to ${email}`);
    } catch (err) {
        console.error("Email error:", err);
    }
};
