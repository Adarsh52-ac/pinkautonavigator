import { Router } from 'express';
import { ROLES } from '../config/constants.js';
import * as customerController from '../controllers/customerController.js';
import { authenticate, authorizeRoles, preventRoleManipulation } from '../middleware/auth.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Customers
 *   description: Customer profile, rides, payments, saved locations & scheduled rides
 */

router.use(authenticate, authorizeRoles(ROLES.CUSTOMER));

router.get('/profile', customerController.getProfile);
router.put('/profile', preventRoleManipulation, customerController.updateProfile);
router.get('/rides', customerController.getRides);
router.get('/payments', customerController.getPayments);
router.get('/saved-locations', customerController.getSavedLocations);
router.post('/saved-locations', customerController.addSavedLocation);
router.delete('/saved-locations/:id', customerController.deleteSavedLocation);
router.get('/scheduled-rides', customerController.getScheduledRides);
router.post('/scheduled-rides', customerController.createScheduledRide);
router.patch('/scheduled-rides/:id/cancel', customerController.cancelScheduledRide);
router.post('/account-deletion-request', customerController.requestAccountDeletion);

export default router;
