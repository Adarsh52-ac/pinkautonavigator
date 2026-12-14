import { Router } from 'express';
import { ROLES } from '../config/constants.js';
import * as driverController from '../controllers/driverController.js';
import { authenticate, authorizeRoles, preventRoleManipulation } from '../middleware/auth.js';
import { uploadDocument } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { locationUpdateValidator } from '../validators/index.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Drivers
 *   description: Driver verification, availability, live location, earnings & documents
 */

router.get('/nearby', authenticate, driverController.getNearbyDrivers);

router.use(authenticate, authorizeRoles(ROLES.DRIVER));

router.get('/profile', driverController.getProfile);
router.put('/profile', preventRoleManipulation, driverController.updateProfile);
router.patch('/availability', driverController.toggleAvailability);
router.put('/location', locationUpdateValidator, validate, driverController.updateLocation);
router.get('/earnings', driverController.getEarnings);
router.post('/payouts', driverController.createPayoutRequest);
router.get('/rides', driverController.getRides);
router.get('/requests/pending', driverController.getPendingRequests);
router.post('/documents', uploadDocument.single('file'), driverController.uploadOrResubmitDocument);

export default router;
