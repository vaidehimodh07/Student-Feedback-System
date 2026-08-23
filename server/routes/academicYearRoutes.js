import { Hono } from 'hono';
import { toHono } from '../utils/honoAdapter.js';
import {
    getAcademicYears,
    createAcademicYear,
    setCurrentYear,
    previewPromotion,
} from '../controllers/academicYearController.js';

const router = new Hono();

router.get('/', toHono(getAcademicYears));
router.post('/', toHono(createAcademicYear));
router.get('/preview-promotion', toHono(previewPromotion));
router.put('/:id/set-current', toHono(setCurrentYear));

export default router;
