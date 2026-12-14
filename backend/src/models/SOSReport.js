import mongoose from 'mongoose';

const sosReportSchema = new mongoose.Schema(
  {
    sosCode: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    userRole: {
      type: String,
      enum: ['customer', 'driver'],
      required: true,
    },
    rideId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ride',
      default: null,
      index: true,
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number], // [lng, lat]
        default: [73.8278, 15.4909],
      },
      address: {
        type: String,
        default: '',
      },
    },
    description: {
      type: String,
      default: 'Emergency SOS triggered by user',
      trim: true,
    },
    status: {
      type: String,
      enum: ['OPEN', 'ACKNOWLEDGED', 'RESOLVED', 'FALSE_ALARM'],
      default: 'OPEN',
      index: true,
    },
    actionsTaken: {
      adminNotified: { type: Boolean, default: true },
      emergencyContactsNotifiedCount: { type: Number, default: 0 },
      webhookDispatched: { type: Boolean, default: false },
      helplineDialPresented: { type: String, default: '112' },
    },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    resolutionNotes: {
      type: String,
      default: '',
    },
    resolvedAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

export const SOSReport = mongoose.model('SOSReport', sosReportSchema);
