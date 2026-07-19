import { Hono } from 'hono';
import { toHono } from '../utils/honoAdapter.js';
import {
  createQuiz,
  getQuizzesBySemester,
  getFacultyQuizzes,
  submitQuiz,
  getQuizResults,
  updateQuiz,
  deleteQuiz,
} from '../controllers/quizController.js';

const router = new Hono();

router.post('/create', toHono(createQuiz));
router.get('/', toHono(getQuizzesBySemester));
router.get('/faculty/:facultyId', toHono(getFacultyQuizzes));
router.post('/submit', toHono(submitQuiz));
router.get('/results/:quizId', toHono(getQuizResults));
router.put('/update/:id', toHono(updateQuiz));
router.delete('/delete/:id', toHono(deleteQuiz));

export default router;
