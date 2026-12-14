import { Router } from 'express';
import { ROLES } from '../config/constants.js';
import * as paymentController from '../controllers/paymentController.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Payments
 *   description: Payment order creation, gateway verification, cash confirmation & history
 */

router.post('/webhook', paymentController.webhook);

router.use(authenticate);

router.post('/create', authorizeRoles(ROLES.CUSTOMER), paymentController.createOrder);
router.post('/verify', authorizeRoles(ROLES.CUSTOMER), paymentController.verify);
router.post('/confirm-cash', authorizeRoles(ROLES.DRIVER), paymentController.confirmCash);
router.get('/history', paymentController.getHistory);

export default router;
