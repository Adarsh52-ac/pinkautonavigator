import mongoose from 'mongoose';
import { RIDE_STATUS } from '../config/constants.js';

const rideStatusHistorySchema = new mongoose.Schema(
  {
    rideId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ride',
      required: true,
      index: true,
    },
    fromStatus: {
      type: String,
      enum: [...Object.values(RIDE_STATUS), null],
      default: null,
    },
    toStatus: {
      type: String,
      enum: Object.values(RIDE_STATUS),
      required: true,
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    changedByRole: {
      type: String,
      enum: ['customer', 'driver', 'admin', 'system'],
      default: 'system',
    },
    reason: {
      type: String,
      default: '',
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

rideStatusHistorySchema.index({ rideId: 1, createdAt: 1 });

export const RideStatusHistory = mongoose.model('RideStatusHistory', rideStatusHistorySchema);
