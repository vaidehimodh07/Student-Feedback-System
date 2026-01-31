const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const studentSchema = new mongoose.Schema(
  {
    enrollment: { type: String, required: true, unique: true },
    name: String,
    email: { type: String, unique: true, sparse: true }, // Sparse allows multiple students to have no email
    contact: String,
    address: String,
    semester: String,
    className: String,
    division: String,
    admissionYear: String, // e.g., "2023-24"
    password: String,

    // approved field removed (Automatic approval via OTP)
  },
  {
    timestamps: true,
    toJSON: {
      transform: (doc, ret) => {
        delete ret.password;
        return ret;
      }
    }
  }
);

// Encrypt password using bcrypt
studentSchema.pre("save", async function (next) {
  if (!this.isModified("password")) {
    next();
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
});

module.exports = mongoose.model("Student", studentSchema);
