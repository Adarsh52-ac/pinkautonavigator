import mongoose from 'mongoose';

const driverEarningSchema = new mongoose.Schema(
  {
    driverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    rideId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ride',
      required: true,
      unique: true,
      index: true,
    },
    paymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Payment',
      default: null,
    },
    grossFare: {
      type: Number,
      required: true,
      min: 0,
    },
    platformCommission: {
      type: Number,
      required: true,
      min: 0,
    },
    netEarning: {
      type: Number,
      required: true,
      min: 0,
    },
    paymentMethod: {
      type: String,
      enum: ['CASH', 'UPI', 'ONLINE'],
      required: true,
    },
    settlementStatus: {
      type: String,
      enum: ['PENDING', 'AVAILABLE', 'PAID_OUT', 'COLLECTED_IN_CASH'],
      default: 'AVAILABLE',
      index: true,
    },
    earnedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  { timestamps: true }
);

export const DriverEarning = mongoose.model('DriverEarning', driverEarningSchema);
