import { Payment } from '../models/Payment.js';
import * as paymentService from '../services/paymentService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const createOrder = asyncHandler(async (req, res) => {
  const result = await paymentService.createPaymentOrder({
    rideId: req.body.rideId,
    customerId: req.user._id,
    method: req.body.method,
  });
  res.status(201).json({ success: true, data: result });
});

export const verify = asyncHandler(async (req, res) => {
  const result = await paymentService.verifyPayment({
    orderId: req.body.orderId,
    paymentId: req.body.paymentId,
    signature: req.body.signature,
    userId: req.user._id,
  });
  res.json({ success: true, data: result });
});

export const confirmCash = asyncHandler(async (req, res) => {
  const result = await paymentService.confirmCashCollection({
    rideId: req.body.rideId,
    driverId: req.user._id,
  });
  res.json({ success: true, data: result });
});

export const webhook = asyncHandler(async (req, res) => {
  const signature = req.headers['x-razorpay-signature'] || req.headers['x-pinkride-signature'] || '';
  const result = await paymentService.processPaymentWebhook({
    rawBody: req.rawBody,
    signature,
    payload: req.body,
  });
  res.json({ success: true, data: result });
});

export const getHistory = asyncHandler(async (req, res) => {
  const filter = req.user.role === 'driver' ? { driverId: req.user._id } : { customerId: req.user._id };
  const payments = await Payment.find(filter)
    .populate('rideId', 'rideCode pickup destination distanceKm createdAt')
    .sort({ createdAt: -1 })
    .limit(50);

  res.json({ success: true, data: payments });
});
