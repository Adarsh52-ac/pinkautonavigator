import mongoose from 'mongoose';

const payoutSchema = new mongoose.Schema(
  {
    payoutCode: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    driverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 1,
    },
    method: {
      type: String,
      enum: ['UPI', 'BANK_TRANSFER'],
      default: 'UPI',
    },
    destinationSummary: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'REJECTED'],
      default: 'PENDING',
      index: true,
    },
    transactionReference: {
      type: String,
      default: '',
    },
    processedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    processedAt: {
      type: Date,
    },
    notes: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

export const Payout = mongoose.model('Payout', payoutSchema);
