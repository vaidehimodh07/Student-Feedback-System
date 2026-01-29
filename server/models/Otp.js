const mongoose = require("mongoose");

const otpSchema = new mongoose.Schema({
    contact: { type: String, required: true },
    otp: { type: String, required: true },
    createdAt: { type: Date, default: Date.now, index: { expires: 300 } } // Auto-delete after 5 mins
});

module.exports = mongoose.model("Otp", otpSchema);
