import { PAYMENT_METHODS } from '../config/constants.js';
import { DriverEarning } from '../models/DriverEarning.js';
import { DriverProfile } from '../models/DriverProfile.js';
import { Payout } from '../models/Payout.js';
import { ApiError } from '../utils/ApiError.js';

export async function recordDriverEarning({ ride, payment = null }) {
  const existing = await DriverEarning.findOne({ rideId: ride._id });
  if (existing) return existing;

  const isCash = ride.paymentMethod === PAYMENT_METHODS.CASH;
  const earning = await DriverEarning.create({
    driverId: ride.driverId,
    rideId: ride._id,
    paymentId: payment?._id || null,
    grossFare: ride.fareBreakdown.finalFare,
    platformCommission: ride.fareBreakdown.platformCommissionAmount,
    netEarning: ride.fareBreakdown.driverEarningAmount,
    paymentMethod: ride.paymentMethod,
    settlementStatus: isCash ? 'COLLECTED_IN_CASH' : 'AVAILABLE',
    earnedAt: new Date(),
  });

  await DriverProfile.updateOne(
    { userId: ride.driverId },
    {
      $inc: {
        totalEarnings: ride.fareBreakdown.driverEarningAmount,
        availableBalance: isCash ? 0 : ride.fareBreakdown.driverEarningAmount,
      },
    }
  );

  return earning;
}

export async function getDriverEarningsSummary(driverId) {
  const now = new Date();
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);

  const startOfWeek = new Date(now);
  startOfWeek.setDate(now.getDate() - now.getDay());
  startOfWeek.setHours(0, 0, 0, 0);

  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const earnings = await DriverEarning.find({ driverId })
    .populate('rideId', 'rideCode pickup destination distanceKm createdAt paymentMethod')
    .sort({ earnedAt: -1 });

  let today = 0;
  let weekly = 0;
  let monthly = 0;
  let total = 0;
  let commissionPaid = 0;

  for (const e of earnings) {
    const dt = new Date(e.earnedAt);
    total += e.netEarning;
    commissionPaid += e.platformCommission;
    if (dt >= startOfDay) today += e.netEarning;
    if (dt >= startOfWeek) weekly += e.netEarning;
    if (dt >= startOfMonth) monthly += e.netEarning;
  }

  const profile = await DriverProfile.findOne({ userId: driverId });
  const payouts = await Payout.find({ driverId }).sort({ createdAt: -1 }).limit(20);

  return {
    today,
    weekly,
    monthly,
    total,
    commissionPaid,
    availableBalance: profile?.availableBalance || 0,
    payoutDetails: profile?.payoutDetails || {},
    earnings,
    payouts,
  };
}

export async function requestDriverPayout(driverId, { amount, method = 'UPI' }) {
  const profile = await DriverProfile.findOne({ userId: driverId });
  if (!profile) throw new ApiError(404, 'Driver profile not found');

  const reqAmount = Number(amount);
  if (!reqAmount || reqAmount < 100) {
    throw new ApiError(400, 'Minimum withdrawal amount is ₹100');
  }
  if (profile.availableBalance < reqAmount) {
    throw new ApiError(400, 'Insufficient available balance for withdrawal');
  }

  const destinationSummary =
    method === 'UPI'
      ? profile.payoutDetails?.upiId || 'Registered UPI'
      : `${profile.payoutDetails?.bankName || 'Bank'} ****${profile.payoutDetails?.accountNumberLast4 || '0000'}`;

  const updated = await DriverProfile.findOneAndUpdate(
    { userId: driverId, availableBalance: { $gte: reqAmount } },
    { $inc: { availableBalance: -reqAmount } },
    { new: true }
  );

  if (!updated) {
    throw new ApiError(400, 'Insufficient balance');
  }

  const payout = await Payout.create({
    payoutCode: `PAYOUT-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`,
    driverId,
    amount: reqAmount,
    method,
    destinationSummary,
    status: 'PENDING',
  });

  return { payout, availableBalance: updated.availableBalance };
}
