import mongoose from 'mongoose';

const serviceAreaSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    district: {
      type: String,
      enum: ['North Goa', 'South Goa'],
      default: 'North Goa',
    },
    center: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [lng, lat]
        required: true,
      },
    },
    radiusKm: {
      type: Number,
      required: true,
      min: 1,
      max: 50,
      default: 10,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    description: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

serviceAreaSchema.index({ center: '2dsphere' });

export const ServiceArea = mongoose.model('ServiceArea', serviceAreaSchema);
