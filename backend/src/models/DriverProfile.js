import mongoose from 'mongoose';
import { DRIVER_VERIFICATION_STATUS } from '../config/constants.js';

const driverProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    residentialAddress: {
      type: String,
      required: true,
      trim: true,
    },
    drivingLicenceNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    drivingLicenceExpiry: {
      type: Date,
      required: true,
    },
    verificationStatus: {
      type: String,
      enum: Object.values(DRIVER_VERIFICATION_STATUS),
      default: DRIVER_VERIFICATION_STATUS.PENDING,
      index: true,
    },
    rejectionReason: {
      type: String,
      default: '',
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    verifiedAt: {
      type: Date,
    },
    isOnline: {
      type: Boolean,
      default: false,
      index: true,
    },
    isAvailable: {
      type: Boolean,
      default: false,
      index: true,
    },
    currentActiveRideId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ride',
      default: null,
      index: true,
    },
    serviceAreaId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ServiceArea',
    },
    payoutDetails: {
      upiId: { type: String, trim: true, default: '' },
      accountHolderName: { type: String, trim: true, default: '' },
      bankName: { type: String, trim: true, default: '' },
      accountNumberLast4: { type: String, trim: true, default: '' },
      ifscCode: { type: String, trim: true, uppercase: true, default: '' },
    },
    totalRidesCompleted: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalRequestsReceived: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalRequestsAccepted: {
      type: Number,
      default: 0,
      min: 0,
    },
    acceptanceRate: {
      type: Number,
      default: 100,
      min: 0,
      max: 100,
    },
    averageRating: {
      type: Number,
      default: 5.0,
      min: 1,
      max: 5,
    },
    ratingCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalEarnings: {
      type: Number,
      default: 0,
      min: 0,
    },
    availableBalance: {
      type: Number,
      default: 0,
      min: 0,
    },
    bio: {
      type: String,
      maxlength: 300,
      default: 'Verified PinkRide Goa Woman Driver Partner',
    },
    languagesSpoken: {
      type: [String],
      default: ['English', 'Konkani', 'Hindi'],
    },
  },
  { timestamps: true }
);

driverProfileSchema.index({ verificationStatus: 1, isOnline: 1, isAvailable: 1 });

export const DriverProfile = mongoose.model('DriverProfile', driverProfileSchema);
