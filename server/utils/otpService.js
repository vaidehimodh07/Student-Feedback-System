const Otp = require("../models/Otp");

const nodemailer = require("nodemailer");

// Create Transporter (Using Gmail as example, or Ethereal for dev)
// For Gmail, you need App Password if 2FA is on.
// For now, we'll try to use a generic setup or log credentials need.
const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
    },
});

exports.generateOtp = async (contact) => {
    // Generate 6 digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    // Save to DB (We use 'contact' field to store email or phone)
    await Otp.create({ contact, otp });

    // LOG for Dev
    console.log(`=========================================`);
    console.log(`📧 EMAIL OTP for ${contact}: ${otp}`);
    console.log(`=========================================`);

    // Send via Nodemailer
    // NOTE: You must configure the auth above for this to actually work.
    const mailOptions = {
        from: '"College Portal" <no-reply@college.com>',
        to: contact,
        subject: "Your OTP Code",
        text: `Your OTP code is ${otp}. It is valid for 5 minutes.`
    };

    try {
        await transporter.sendMail(mailOptions);
        console.log("Email sent successfully");
        // UNCOMMENT ABOVE LINES AFTER CONFIGURING CREDENTIALS
    } catch (err) {
        console.error("Email send error:", err);
    }

    return otp;
};

exports.verifyOtp = async (contact, otp) => {
    const record = await Otp.findOne({ contact, otp });
    if (!record) return false;

    // Delete OTP after use so it can't be reused immediately
    await Otp.deleteOne({ _id: record._id });
    return true;
};
