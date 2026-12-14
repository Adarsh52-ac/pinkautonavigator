import mongoose from 'mongoose';

const rideRequestSchema = new mongoose.Schema(
  {
    rideId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ride',
      required: true,
      index: true,
    },
    driverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    radiusKm: {
      type: Number,
      required: true,
    },
    distanceToPickupKm: {
      type: Number,
      required: true,
    },
    status: {
      type: String,
      enum: ['PENDING', 'ACCEPTED', 'REJECTED', 'EXPIRED', 'CANCELLED'],
      default: 'PENDING',
      index: true,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
    respondedAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

rideRequestSchema.index({ rideId: 1, driverId: 1 }, { unique: true });

export const RideRequest = mongoose.model('RideRequest', rideRequestSchema);
