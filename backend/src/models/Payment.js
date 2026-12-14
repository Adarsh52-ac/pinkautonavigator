import mongoose from 'mongoose';
import { PAYMENT_METHODS, PAYMENT_STATUS } from '../config/constants.js';

const paymentSchema = new mongoose.Schema(
  {
    paymentCode: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    rideId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ride',
      required: true,
      index: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    driverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      default: 'INR',
    },
    method: {
      type: String,
      enum: Object.values(PAYMENT_METHODS),
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(PAYMENT_STATUS),
      default: PAYMENT_STATUS.PENDING,
      index: true,
    },
    gatewayMode: {
      type: String,
      enum: ['sandbox', 'razorpay', 'cash'],
      default: 'sandbox',
    },
    gatewayOrderId: {
      type: String,
      index: true,
      sparse: true,
    },
    gatewayPaymentId: {
      type: String,
      sparse: true,
    },
    transactionId: {
      type: String,
      index: true,
      sparse: true,
    },
    platformCommissionAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    driverEarningAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    refundAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    refundReason: {
      type: String,
      default: '',
    },
    refundedAt: {
      type: Date,
    },
    paidAt: {
      type: Date,
    },
    receiptNumber: {
      type: String,
      default: '',
    },
    failureReason: {
      type: String,
      default: '',
    },
    verifiedByWebhook: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

export const Payment = mongoose.model('Payment', paymentSchema);
