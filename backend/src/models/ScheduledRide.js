import mongoose from 'mongoose';
import { PAYMENT_METHODS } from '../config/constants.js';

const scheduledRideSchema = new mongoose.Schema(
  {
    scheduleCode: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    serviceAreaId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ServiceArea',
      required: true,
    },
    pickup: {
      coordinates: { type: [Number], required: true },
      address: { type: String, required: true },
    },
    destination: {
      coordinates: { type: [Number], required: true },
      address: { type: String, required: true },
    },
    scheduledFor: {
      type: Date,
      required: true,
      index: true,
    },
    paymentMethod: {
      type: String,
      enum: Object.values(PAYMENT_METHODS),
      default: PAYMENT_METHODS.UPI,
    },
    estimatedFare: {
      type: Number,
      required: true,
    },
    promoCode: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['SCHEDULED', 'DISPATCHED', 'CANCELLED', 'FAILED'],
      default: 'SCHEDULED',
      index: true,
    },
    dispatchedRideId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ride',
      default: null,
    },
  },
  { timestamps: true }
);

export const ScheduledRide = mongoose.model('ScheduledRide', scheduledRideSchema);
