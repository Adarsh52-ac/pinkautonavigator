import { Router } from 'express';
import { ROLES } from '../config/constants.js';
import * as adminController from '../controllers/adminController.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { fareUpdateValidator } from '../validators/index.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Admin
 *   description: Admin management APIs (customers, drivers, rides, fares, finances, safety & audit logs)
 */

router.use(authenticate, authorizeRoles(ROLES.ADMIN));

router.get('/dashboard', adminController.getDashboard);

router.get('/customers', adminController.getCustomers);
router.get('/customers/:id/rides', adminController.getCustomerHistory);
router.patch('/users/:id/status', adminController.updateUserStatus);

router.get('/drivers', adminController.getDrivers);
router.patch('/drivers/:id/approve', adminController.approveDriver);
router.patch('/drivers/:id/reject', adminController.rejectDriver);
router.patch('/drivers/:id/suspend', adminController.suspendDriver);

router.get('/rides', adminController.getRides);
router.post('/rides/:id/intervene', adminController.interveneRide);

router.get('/fares', adminController.getFares);
router.put('/fares', fareUpdateValidator, validate, adminController.updateFares);

router.get('/payments', adminController.getPayments);
router.post('/payments/:id/refund', adminController.refundPayment);
router.get('/reports', adminController.getReports);

router.post('/service-areas', adminController.manageServiceArea);
router.delete('/service-areas/:id', adminController.deleteServiceArea);

router.get('/payouts', adminController.getPayouts);
router.patch('/payouts/:id', adminController.processPayout);

router.get('/promos', adminController.getPromos);
router.post('/promos', adminController.createPromo);
router.patch('/promos/:id/toggle', adminController.togglePromo);

router.get('/support-tickets', adminController.getSupportTickets);
router.patch('/support-tickets/:id', adminController.resolveSupportTicket);

router.get('/sos-reports', adminController.getSosReports);
router.patch('/sos-reports/:id', adminController.updateSosReport);

router.post('/notifications/broadcast', adminController.broadcastNotification);
router.get('/settings', adminController.getSystemSettings);
router.put('/settings', adminController.upsertSystemSetting);
router.get('/audit-logs', adminController.getAuditLogs);

export default router;
