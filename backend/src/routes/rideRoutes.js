import { Router } from 'express';
import { ROLES } from '../config/constants.js';
import * as rideController from '../controllers/rideController.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  bookRideValidator,
  estimateRideValidator,
  rateRideValidator,
  startRideValidator,
} from '../validators/index.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Rides
 *   description: Ride estimation, booking, real-time matching, lifecycle & ratings
 */

router.use(authenticate);

router.post('/estimate', estimateRideValidator, validate, rideController.estimate);
router.post('/book', authorizeRoles(ROLES.CUSTOMER), bookRideValidator, validate, rideController.book);
router.get('/active', rideController.getActiveRide);
router.get('/:id', rideController.getRideById);
router.post('/:id/retry', authorizeRoles(ROLES.CUSTOMER), rideController.retrySearch);
router.post('/:id/accept', authorizeRoles(ROLES.DRIVER), rideController.accept);
router.post('/:id/reject', authorizeRoles(ROLES.DRIVER), rideController.reject);
router.post('/:id/arriving', authorizeRoles(ROLES.DRIVER), rideController.arriving);
router.post('/:id/arrive', authorizeRoles(ROLES.DRIVER), rideController.arrive);
router.post('/:id/start', authorizeRoles(ROLES.DRIVER), startRideValidator, validate, rideController.start);
router.post('/:id/complete', authorizeRoles(ROLES.DRIVER), rideController.complete);
router.post('/:id/cancel', rideController.cancel);
router.post('/:id/rate', rateRideValidator, validate, rideController.rate);

export default router;
