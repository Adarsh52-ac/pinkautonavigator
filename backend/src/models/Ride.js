import mongoose from 'mongoose';
import { PAYMENT_METHODS, PAYMENT_STATUS, RIDE_STATUS } from '../config/constants.js';

const pointSubSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ['Point'],
      default: 'Point',
    },
    coordinates: {
      type: [Number], // [lng, lat]
      required: true,
    },
    address: {
      type: String,
      required: true,
      trim: true,
    },
    areaName: {
      type: String,
      default: '',
    },
  },
  { _id: false }
);

const rideSchema = new mongoose.Schema(
  {
    rideCode: {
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
    driverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    vehicleId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Vehicle',
      default: null,
    },
    serviceAreaId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ServiceArea',
      required: true,
    },
    pickup: {
      type: pointSubSchema,
      required: true,
    },
    destination: {
      type: pointSubSchema,
      required: true,
    },
    routeGeometry: {
      type: [[Number]], // array of [lat, lng] or [lng, lat] for polyline
      default: [],
    },
    distanceKm: {
      type: Number,
      required: true,
      min: 0,
    },
    durationMin: {
      type: Number,
      required: true,
      min: 0,
    },
    routingProvider: {
      type: String,
      default: 'osrm',
    },
    status: {
      type: String,
      enum: Object.values(RIDE_STATUS),
      default: RIDE_STATUS.REQUESTED,
      index: true,
    },
    fareBreakdown: {
      baseFare: { type: Number, required: true },
      distanceCharge: { type: Number, required: true },
      timeCharge: { type: Number, required: true },
      waitingCharge: { type: Number, default: 0 },
      additionalCharges: { type: Number, default: 0 },
      discountAmount: { type: Number, default: 0 },
      promoCode: { type: String, default: '' },
      minimumFareApplied: { type: Boolean, default: false },
      estimatedFare: { type: Number, required: true },
      finalFare: { type: Number, required: true },
      platformCommissionPercent: { type: Number, required: true },
      platformCommissionAmount: { type: Number, required: true },
      driverEarningAmount: { type: Number, required: true },
      fareVersion: { type: Number, required: true },
    },
    paymentMethod: {
      type: String,
      enum: Object.values(PAYMENT_METHODS),
      default: PAYMENT_METHODS.UPI,
    },
    paymentStatus: {
      type: String,
      enum: Object.values(PAYMENT_STATUS),
      default: PAYMENT_STATUS.PENDING,
      index: true,
    },
    rideOtpHash: {
      type: String,
      select: false,
    },
    rideOtpPlainForCustomer: {
      type: String,
      select: false,
    },
    rideOtpExpiresAt: {
      type: Date,
    },
    rideOtpAttempts: {
      type: Number,
      default: 0,
    },
    rideOtpMaxAttempts: {
      type: Number,
      default: 5,
    },
    rideOtpVerified: {
      type: Boolean,
      default: false,
    },
    currentSearchRadiusKm: {
      type: Number,
      default: 3,
    },
    scheduledRideId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ScheduledRide',
      default: null,
    },
    shareToken: {
      type: String,
      index: true,
      sparse: true,
    },
    shareTokenExpiresAt: {
      type: Date,
    },
    cancellation: {
      cancelledBy: { type: String, enum: ['customer', 'driver', 'admin', 'system', null], default: null },
      reason: { type: String, default: '' },
      cancellationFeeApplied: { type: Number, default: 0 },
    },
    timestamps: {
      requestedAt: { type: Date, default: Date.now },
      acceptedAt: { type: Date },
      arrivedAt: { type: Date },
      startedAt: { type: Date },
      completedAt: { type: Date },
      cancelledAt: { type: Date },
    },
    customerRated: {
      type: Boolean,
      default: false,
    },
    driverRated: {
      type: Boolean,
      default: false,
    },
    notes: {
      type: String,
      maxlength: 300,
      default: '',
    },
  },
  { timestamps: true }
);

rideSchema.index({ customerId: 1, createdAt: -1 });
rideSchema.index({ driverId: 1, createdAt: -1 });
rideSchema.index({ status: 1, createdAt: -1 });

export const Ride = mongoose.model('Ride', rideSchema);
