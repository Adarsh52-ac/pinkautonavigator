import mongoose from 'mongoose';

const customerProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    defaultEmergencyContactName: {
      type: String,
      trim: true,
      default: '',
    },
    defaultEmergencyContactPhone: {
      type: String,
      trim: true,
      default: '',
    },
    preferredPaymentMethod: {
      type: String,
      enum: ['CASH', 'UPI', 'ONLINE'],
      default: 'UPI',
    },
    totalRides: {
      type: Number,
      default: 0,
      min: 0,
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
  },
  { timestamps: true }
);

export const CustomerProfile = mongoose.model('CustomerProfile', customerProfileSchema);
