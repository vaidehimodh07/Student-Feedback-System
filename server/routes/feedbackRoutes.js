import { Hono } from 'hono';
import { toHono } from '../utils/honoAdapter.js';
import {
  getAllDebug,
  createFeedback,
  updateFeedback,
  deleteFeedback,
  getFeedbackForm,
  getFeedbacksBySemester,
  submitFeedback,
  getFeedbackStatus,
  getFacultyFeedbacks,
  getStudentFeedbackStatus,
  getStudentResponses,
  getDistinctSemesters,
  getIndirectAttainmentAggregate,
} from '../controllers/feedbackController.js';

const router = new Hono();

router.get('/debug/all', toHono(getAllDebug));
router.post('/create', toHono(createFeedback));
router.get('/semesters', toHono(getDistinctSemesters));
router.get('/student-responses', toHono(getStudentResponses));
router.get('/student-status', toHono(getStudentFeedbackStatus));
router.put('/update/:feedbackId', toHono(updateFeedback));
router.delete('/delete/:feedbackId', toHono(deleteFeedback));
router.get('/form', toHono(getFeedbackForm));
router.get('/', toHono(getFeedbacksBySemester));
router.post('/submit', toHono(submitFeedback));
router.get('/status', toHono(getFeedbackStatus));
router.get('/faculty/:facultyId', toHono(getFacultyFeedbacks));
router.get('/attainment/aggregate', toHono(getIndirectAttainmentAggregate));

export default router;
