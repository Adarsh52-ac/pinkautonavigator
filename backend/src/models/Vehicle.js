import mongoose from 'mongoose';

const vehicleSchema = new mongoose.Schema(
  {
    driverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    registrationNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    vehicleType: {
      type: String,
      default: 'AUTO_RICKSHAW',
      enum: ['AUTO_RICKSHAW', 'E_RICKSHAW'],
    },
    makeModel: {
      type: String,
      default: 'Bajaj RE Pink Edition',
      trim: true,
    },
    color: {
      type: String,
      default: 'Pink & Violet',
      trim: true,
    },
    seatingCapacity: {
      type: Number,
      default: 3,
      min: 1,
      max: 4,
    },
    permitNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    permitExpiry: {
      type: Date,
      required: true,
    },
    insuranceNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },
    insuranceExpiry: {
      type: Date,
      required: true,
    },
    fitnessExpiry: {
      type: Date,
    },
    vehiclePhotoUrl: {
      type: String,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

export const Vehicle = mongoose.model('Vehicle', vehicleSchema);
