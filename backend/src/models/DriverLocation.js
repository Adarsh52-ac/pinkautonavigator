import mongoose from 'mongoose';

const driverLocationSchema = new mongoose.Schema(
  {
    driverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
        required: true,
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        required: true,
        validate: {
          validator: (v) =>
            Array.isArray(v) &&
            v.length === 2 &&
            v[0] >= -180 &&
            v[0] <= 180 &&
            v[1] >= -90 &&
            v[1] <= 90,
          message: 'Coordinates must be [longitude, latitude]',
        },
      },
    },
    heading: {
      type: Number,
      default: 0,
      min: 0,
      max: 360,
    },
    speedKmh: {
      type: Number,
      default: 0,
      min: 0,
    },
    isSimulated: {
      type: Boolean,
      default: false,
    },
    lastUpdatedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  { timestamps: true }
);

driverLocationSchema.index({ location: '2dsphere' });

export const DriverLocation = mongoose.model('DriverLocation', driverLocationSchema);
