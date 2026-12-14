import { Router } from 'express';
import * as safetyController from '../controllers/safetyController.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Safety
 *   description: SOS emergency alerts, emergency contacts, trip sharing & support tickets
 */

router.get('/shared-trip/:token', safetyController.getSharedTrip);

router.use(authenticate);

router.get('/emergency-contacts', safetyController.getEmergencyContacts);
router.post('/emergency-contacts', safetyController.addEmergencyContact);
router.delete('/emergency-contacts/:id', safetyController.deleteEmergencyContact);
router.post('/sos', safetyController.triggerSOS);
router.get('/support-tickets', safetyController.getMySupportTickets);
router.post('/support-tickets', safetyController.createSupportTicket);

export default router;
