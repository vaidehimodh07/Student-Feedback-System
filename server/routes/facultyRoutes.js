import { Hono } from 'hono';
import { toHono } from '../utils/honoAdapter.js';
import {
  registerFaculty,
  loginFaculty,
  loginVerifyFaculty,
  updateFacultyProfile,
  getFacultyEngagementTracker,
} from '../controllers/facultyController.js';

const router = new Hono();

router.post('/register', toHono(registerFaculty));
router.post('/login', toHono(loginFaculty));
router.post('/login-verify', toHono(loginVerifyFaculty));
router.put('/update/:id', toHono(updateFacultyProfile));
router.get('/tracker/:facultyId', toHono(getFacultyEngagementTracker));

export default router;
