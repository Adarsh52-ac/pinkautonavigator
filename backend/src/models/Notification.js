import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      required: true,
      enum: [
        'REGISTRATION',
        'DRIVER_APPLICATION',
        'DRIVER_VERIFICATION',
        'RIDE_REQUEST',
        'RIDE_ACCEPTED',
        'DRIVER_ARRIVING',
        'DRIVER_ARRIVED',
        'RIDE_STARTED',
        'RIDE_COMPLETED',
        'RIDE_CANCELLED',
        'NO_DRIVER_FOUND',
        'PAYMENT',
        'PROMO',
        'DOCUMENT_EXPIRY',
        'SOS',
        'SYSTEM',
      ],
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    readAt: {
      type: Date,
    },
    data: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    channelsSent: {
      type: [String],
      default: ['in_app'],
    },
  },
  { timestamps: true }
);

notificationSchema.index({ userId: 1, createdAt: -1 });

export const Notification = mongoose.model('Notification', notificationSchema);
