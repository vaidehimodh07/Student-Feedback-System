const express = require("express");
const router = express.Router();
const {
  registerFaculty,
  loginFaculty,
  loginVerifyFaculty,
  updateFacultyProfile
} = require("../controllers/facultyController");

router.post("/register", registerFaculty);
router.post("/login", loginFaculty);
router.post("/login-verify", loginVerifyFaculty);
router.put("/update/:id", updateFacultyProfile);

module.exports = router;
