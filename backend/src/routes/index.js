import { Router } from 'express';
import adminRoutes from './adminRoutes.js';
import authRoutes from './authRoutes.js';
import customerRoutes from './customerRoutes.js';
import driverRoutes from './driverRoutes.js';
import notificationRoutes from './notificationRoutes.js';
import paymentRoutes from './paymentRoutes.js';
import publicRoutes from './publicRoutes.js';
import rideRoutes from './rideRoutes.js';
import safetyRoutes from './safetyRoutes.js';

const router = Router();

router.use('/public', publicRoutes);
router.use('/auth', authRoutes);
router.use('/customers', customerRoutes);
router.use('/drivers', driverRoutes);
router.use('/rides', rideRoutes);
router.use('/payments', paymentRoutes);
router.use('/admin', adminRoutes);
router.use('/safety', safetyRoutes);
router.use('/notifications', notificationRoutes);

export default router;
