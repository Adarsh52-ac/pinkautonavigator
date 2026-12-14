import { body, param } from 'express-validator';
import { PAYMENT_METHODS } from '../config/constants.js';

export const customerRegisterValidator = [
  body('fullName').trim().isLength({ min: 2, max: 100 }).withMessage('Full name must be 2–100 characters'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('mobile').trim().matches(/^[6-9]\d{9}$/).withMessage('Valid 10-digit Indian mobile number is required'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
];

export const driverRegisterValidator = [
  body('fullName').trim().isLength({ min: 2, max: 100 }).withMessage('Full name is required'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
  body('mobile').trim().matches(/^[6-9]\d{9}$/).withMessage('Valid 10-digit Indian mobile number is required'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
  body('residentialAddress').trim().isLength({ min: 5 }).withMessage('Residential address is required'),
  body('drivingLicenceNumber').trim().isLength({ min: 6 }).withMessage('Driving licence number is required'),
  body('drivingLicenceExpiry').isISO8601().withMessage('Valid driving licence expiry date is required'),
  body('vehicleRegistrationNumber').trim().isLength({ min: 5 }).withMessage('Vehicle registration number is required'),
  body('permitNumber').trim().isLength({ min: 3 }).withMessage('Vehicle permit number is required'),
  body('permitExpiry').isISO8601().withMessage('Valid permit expiry date is required'),
  body('insuranceNumber').trim().isLength({ min: 3 }).withMessage('Insurance number is required'),
  body('insuranceExpiry').isISO8601().withMessage('Valid insurance expiry date is required'),
];

export const loginValidator = [
  body('identifier').trim().notEmpty().withMessage('Email or mobile number is required'),
  body('password').notEmpty().withMessage('Password is required'),
];

export const estimateRideValidator = [
  body('pickupLat').isFloat({ min: -90, max: 90 }).withMessage('Valid pickup latitude is required'),
  body('pickupLng').isFloat({ min: -180, max: 180 }).withMessage('Valid pickup longitude is required'),
  body('destinationLat').isFloat({ min: -90, max: 90 }).withMessage('Valid destination latitude is required'),
  body('destinationLng').isFloat({ min: -180, max: 180 }).withMessage('Valid destination longitude is required'),
];

export const bookRideValidator = [
  ...estimateRideValidator,
  body('pickupAddress').trim().isLength({ min: 2 }).withMessage('Pickup address is required'),
  body('destinationAddress').trim().isLength({ min: 2 }).withMessage('Destination address is required'),
  body('paymentMethod').optional().isIn(Object.values(PAYMENT_METHODS)).withMessage('Invalid payment method'),
];

export const startRideValidator = [
  param('id').isMongoId().withMessage('Invalid ride ID'),
  body('otp').trim().isLength({ min: 4, max: 6 }).withMessage('Valid 4-digit ride-start OTP is required'),
];

export const rateRideValidator = [
  param('id').isMongoId().withMessage('Invalid ride ID'),
  body('score').isInt({ min: 1, max: 5 }).withMessage('Rating score must be between 1 and 5'),
  body('review').optional().isString().isLength({ max: 500 }),
];

export const locationUpdateValidator = [
  body('lat').isFloat({ min: -90, max: 90 }).withMessage('Valid latitude is required'),
  body('lng').isFloat({ min: -180, max: 180 }).withMessage('Valid longitude is required'),
];

export const fareUpdateValidator = [
  body('baseFare').isFloat({ min: 0 }).withMessage('Base fare must be >= 0'),
  body('perKmRate').isFloat({ min: 0 }).withMessage('Per km rate must be >= 0'),
  body('perMinRate').isFloat({ min: 0 }).withMessage('Per min rate must be >= 0'),
  body('minimumFare').isFloat({ min: 0 }).withMessage('Minimum fare must be >= 0'),
  body('platformCommissionPercent').isFloat({ min: 0, max: 50 }).withMessage('Commission must be 0–50%'),
];
