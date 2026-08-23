import { Hono } from 'hono';
import { toHono } from '../utils/honoAdapter.js';
import {
  registerStudent,
  sendOtp,
  loginStudent,
  loginVerify,
  getClasses,
  getSemesters,
  getDivisionsForClass,
  getAllStudents,
  approveStudent,
  getStudentCount,
  updateStudentProfile,
  bulkRegister,
  changePassword,
  setStudentSemester,
} from '../controllers/studentController.js';

const router = new Hono();

router.post('/bulk-register', toHono(bulkRegister));
router.put('/change-password/:id', toHono(changePassword));
router.post('/register', toHono(registerStudent));
router.post('/send-otp', toHono(sendOtp));
router.post('/login', toHono(loginStudent));
router.post('/login-verify', toHono(loginVerify));
router.get('/classes', toHono(getClasses));
router.get('/semesters', toHono(getSemesters));
router.get('/divisions', toHono(getDivisionsForClass));
router.get('/', toHono(getAllStudents));
router.put('/approve/:id', toHono(approveStudent));
router.get('/count/semester/:semester', toHono(getStudentCount));
router.put('/update/:id', toHono(updateStudentProfile));
router.put('/set-semester/:id', toHono(setStudentSemester));

export default router;
