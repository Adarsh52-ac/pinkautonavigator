import { Router } from 'express';
import * as authController from '../controllers/authController.js';
import { authenticate, preventRoleManipulation } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimiter.js';
import { uploadDocument } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import {
  customerRegisterValidator,
  driverRegisterValidator,
  loginValidator,
} from '../validators/index.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Auth
 *   description: Authentication & registration APIs
 */

/**
 * @swagger
 * /auth/register/customer:
 *   post:
 *     summary: Register a new customer
 *     tags: [Auth]
 *     security: []
 *     responses:
 *       201:
 *         description: Customer registered successfully
 */
router.post(
  '/register/customer',
  authLimiter,
  preventRoleManipulation,
  customerRegisterValidator,
  validate,
  authController.registerCustomer
);

/**
 * @swagger
 * /auth/register/driver:
 *   post:
 *     summary: Register a new woman auto-rickshaw driver
 *     tags: [Auth]
 *     security: []
 *     responses:
 *       201:
 *         description: Driver application submitted
 */
router.post(
  '/register/driver',
  authLimiter,
  uploadDocument.fields([
    { name: 'profilePhoto', maxCount: 1 },
    { name: 'vehiclePhoto', maxCount: 1 },
    { name: 'drivingLicenceDoc', maxCount: 1 },
    { name: 'vehicleRcDoc', maxCount: 1 },
    { name: 'vehiclePermitDoc', maxCount: 1 },
    { name: 'vehicleInsuranceDoc', maxCount: 1 },
  ]),
  preventRoleManipulation,
  driverRegisterValidator,
  validate,
  authController.registerDriver
);

/**
 * @swagger
 * /auth/login:
 *   post:
 *     summary: Login with email or mobile number and password
 *     tags: [Auth]
 *     security: []
 *     responses:
 *       200:
 *         description: Login successful
 */
router.post('/login', authLimiter, loginValidator, validate, authController.login);
router.post('/refresh', authController.refresh);
router.post('/logout', authenticate, authController.logout);
router.post('/otp/send', authenticate, authController.sendOtp);
router.post('/otp/verify', authenticate, authController.verifyOtp);
router.post('/forgot-password', authLimiter, authController.forgotPassword);
router.post('/reset-password', authLimiter, authController.resetPassword);
router.get('/me', authenticate, authController.me);

export default router;
