import { Router } from 'express';
import * as publicController from '../controllers/publicController.js';

const router = Router();

router.get('/health', publicController.healthCheck);
router.get('/config', publicController.getPublicConfig);
router.get('/places/search', publicController.searchPlaces);
router.post('/contact', publicController.submitContactForm);

export default router;
