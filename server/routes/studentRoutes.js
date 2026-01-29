const express = require("express");
const router = express.Router();
const {
  registerStudent,
  sendOtp,
  loginStudent,
  loginVerify,
  getClasses,
  getSemesters,
  getDivisions,
  getAllStudents,
  approveStudent,
  getStudentCount,
  updateStudentProfile,
  bulkRegister,
  changePassword
} = require("../controllers/studentController");

router.post("/bulk-register", bulkRegister);
router.put("/change-password/:id", changePassword);
router.post("/register", registerStudent);
router.post("/send-otp", sendOtp);
router.post("/login", loginStudent);
router.post("/login-verify", loginVerify);
router.get("/classes", getClasses);
router.get("/semesters", getSemesters);
router.get("/divisions", getDivisions);
router.get("/", getAllStudents);
router.put("/approve/:id", approveStudent);
router.get("/count/semester/:semester", getStudentCount);
router.put("/update/:id", updateStudentProfile);

module.exports = router;
