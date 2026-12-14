import mongoose from 'mongoose';

const fareSettingSchema = new mongoose.Schema(
  {
    serviceAreaId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ServiceArea',
      default: null,
      index: true,
    },
    name: {
      type: String,
      default: 'Goa Standard Fare',
      trim: true,
    },
    baseFare: {
      type: Number,
      required: true,
      min: 0,
      default: 30,
    },
    perKmRate: {
      type: Number,
      required: true,
      min: 0,
      default: 15,
    },
    perMinRate: {
      type: Number,
      required: true,
      min: 0,
      default: 1,
    },
    minimumFare: {
      type: Number,
      required: true,
      min: 0,
      default: 50,
    },
    waitingChargePerMin: {
      type: Number,
      required: true,
      min: 0,
      default: 2,
    },
    cancellationFee: {
      type: Number,
      required: true,
      min: 0,
      default: 25,
    },
    platformCommissionPercent: {
      type: Number,
      required: true,
      min: 0,
      max: 50,
      default: 12,
    },
    nightSurgeMultiplier: {
      type: Number,
      min: 1,
      max: 3,
      default: 1,
    },
    version: {
      type: Number,
      required: true,
      default: 1,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    disclaimerNote: {
      type: String,
      default: 'Configurable PinkRide Goa platform fare rates (not official government tariff unless independently verified).',
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

export const FareSetting = mongoose.model('FareSetting', fareSettingSchema);
