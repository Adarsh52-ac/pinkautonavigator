import {
  ACTIVE_RIDE_STATUSES,
  DRIVER_VERIFICATION_STATUS,
  PAYMENT_METHODS,
  PAYMENT_STATUS,
  RIDE_STATUS,
  VALID_RIDE_TRANSITIONS,
} from '../config/constants.js';
import { CustomerProfile } from '../models/CustomerProfile.js';
import { DriverProfile } from '../models/DriverProfile.js';
import { Payment } from '../models/Payment.js';
import { PromoCode } from '../models/PromoCode.js';
import { Rating } from '../models/Rating.js';
import { Ride } from '../models/Ride.js';
import { RideRequest } from '../models/RideRequest.js';
import { RideStatusHistory } from '../models/RideStatusHistory.js';
import { User } from '../models/User.js';
import { Vehicle } from '../models/Vehicle.js';
import { ApiError } from '../utils/ApiError.js';
import { generateSecureToken, sha256 } from '../utils/crypto.js';
import { generateNumericOtp } from '../utils/otp.js';
import { calculateFare, getActiveFareSetting } from './fareService.js';
import { calculateRoute, findMatchingServiceArea } from './geoService.js';
import { clearMatchingTimer, dispatchRideMatchingRound } from './matchingService.js';
import { createNotification, getSocketIO } from './notificationService.js';

function assertTransition(currentStatus, nextStatus) {
  const allowed = VALID_RIDE_TRANSITIONS[currentStatus] || [];
  if (!allowed.includes(nextStatus)) {
    throw new ApiError(400, `Invalid ride status transition from ${currentStatus} to ${nextStatus}`);
  }
}

export async function estimateRide({ pickupLat, pickupLng, destinationLat, destinationLng, promoCode = '' }) {
  const serviceArea = await findMatchingServiceArea(pickupLng, pickupLat);
  if (!serviceArea) {
    throw new ApiError(400, 'Pickup location is outside supported PinkRide Goa service areas');
  }

  const route = await calculateRoute(pickupLat, pickupLng, destinationLat, destinationLng);
  const { breakdown, fareConfig } = await calculateFare({
    distanceKm: route.distanceKm,
    durationMin: route.durationMin,
    serviceAreaId: serviceArea._id,
    promoCodeStr: promoCode,
  });

  return {
    serviceArea: {
      id: serviceArea._id,
      name: serviceArea.name,
      district: serviceArea.district,
    },
    route,
    fareBreakdown: breakdown,
    disclaimer: fareConfig.disclaimerNote,
  };
}

export async function bookRide({
  customerId,
  pickupLat,
  pickupLng,
  pickupAddress,
  destinationLat,
  destinationLng,
  destinationAddress,
  paymentMethod = PAYMENT_METHODS.UPI,
  promoCode = '',
  notes = '',
  scheduledRideId = null,
}) {
  const existingActive = await Ride.findOne({
    customerId,
    status: { $in: ACTIVE_RIDE_STATUSES },
  });
  if (existingActive) {
    throw new ApiError(409, `You already have an active ride (${existingActive.rideCode})`);
  }

  const serviceArea = await findMatchingServiceArea(pickupLng, pickupLat);
  if (!serviceArea) {
    throw new ApiError(400, 'Pickup location is outside supported PinkRide Goa service areas');
  }

  const route = await calculateRoute(pickupLat, pickupLng, destinationLat, destinationLng);
  const { breakdown, promoDoc } = await calculateFare({
    distanceKm: route.distanceKm,
    durationMin: route.durationMin,
    serviceAreaId: serviceArea._id,
    promoCodeStr: promoCode,
  });

  if (promoDoc) {
    await PromoCode.updateOne({ _id: promoDoc._id }, { $inc: { usedCount: 1 } });
  }

  const rideOtp = generateNumericOtp(4);
  const shareToken = generateSecureToken(16);

  const ride = await Ride.create({
    rideCode: `PRG-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`,
    customerId,
    serviceAreaId: serviceArea._id,
    pickup: {
      type: 'Point',
      coordinates: [Number(pickupLng), Number(pickupLat)],
      address: pickupAddress,
      areaName: serviceArea.name,
    },
    destination: {
      type: 'Point',
      coordinates: [Number(destinationLng), Number(destinationLat)],
      address: destinationAddress,
    },
    routeGeometry: route.geometry,
    distanceKm: route.distanceKm,
    durationMin: route.durationMin,
    routingProvider: route.provider,
    status: RIDE_STATUS.REQUESTED,
    fareBreakdown: breakdown,
    paymentMethod,
    paymentStatus: PAYMENT_STATUS.PENDING,
    rideOtpHash: sha256(rideOtp),
    rideOtpPlainForCustomer: rideOtp,
    rideOtpExpiresAt: new Date(Date.now() + 60 * 60 * 1000),
    rideOtpAttempts: 0,
    rideOtpMaxAttempts: 5,
    scheduledRideId,
    shareToken,
    shareTokenExpiresAt: new Date(Date.now() + 12 * 60 * 60 * 1000),
    notes,
  });

  await RideStatusHistory.create({
    rideId: ride._id,
    fromStatus: null,
    toStatus: RIDE_STATUS.REQUESTED,
    changedBy: customerId,
    changedByRole: 'customer',
    reason: 'Ride requested by customer',
  });

  const matchingResult = await dispatchRideMatchingRound(ride._id, 0);
  const freshRide = await getRideDetailsForUser(ride._id, customerId, 'customer');

  return {
    ride: freshRide,
    matchingResult,
  };
}

export async function retryRideSearch(rideId, customerId) {
  const ride = await Ride.findById(rideId);
  if (!ride) throw new ApiError(404, 'Ride not found');
  if (String(ride.customerId) !== String(customerId)) {
    throw new ApiError(403, 'Not authorised to retry this ride');
  }
  assertTransition(ride.status, RIDE_STATUS.SEARCHING_DRIVER);

  const matchingResult = await dispatchRideMatchingRound(ride._id, 0);
  const freshRide = await getRideDetailsForUser(ride._id, customerId, 'customer');
  return { ride: freshRide, matchingResult };
}

export async function acceptRide({ rideId, driverId }) {
  // Step 1: Atomically lock the driver so a driver cannot accept two simultaneous rides
  const lockedDriver = await DriverProfile.findOneAndUpdate(
    {
      userId: driverId,
      verificationStatus: DRIVER_VERIFICATION_STATUS.APPROVED,
      isOnline: true,
      isAvailable: true,
      currentActiveRideId: null,
    },
    {
      $set: {
        isAvailable: false,
        currentActiveRideId: rideId,
      },
      $inc: {
        totalRequestsAccepted: 1,
      },
    },
    { new: true }
  );

  if (!lockedDriver) {
    throw new ApiError(409, 'Driver is offline, unverified, or already engaged in an active ride');
  }

  const vehicle = await Vehicle.findOne({ driverId, isActive: true });

  // Step 2: Atomically claim the ride only if it is still unassigned and searching
  const ride = await Ride.findOneAndUpdate(
    {
      _id: rideId,
      driverId: null,
      status: { $in: [RIDE_STATUS.REQUESTED, RIDE_STATUS.SEARCHING_DRIVER] },
    },
    {
      $set: {
        driverId,
        vehicleId: vehicle?._id || null,
        status: RIDE_STATUS.DRIVER_ASSIGNED,
        'timestamps.acceptedAt': new Date(),
      },
    },
    { new: true }
  );

  if (!ride) {
    // Rollback driver lock cleanly
    await DriverProfile.updateOne(
      { userId: driverId, currentActiveRideId: rideId },
      {
        $set: { isAvailable: true, currentActiveRideId: null },
        $inc: { totalRequestsAccepted: -1 },
      }
    );
    throw new ApiError(409, 'Ride was already accepted by another driver or cancelled');
  }

  clearMatchingTimer(rideId);

  // Recalculate acceptance rate
  if (lockedDriver.totalRequestsReceived > 0) {
    const rate = Math.min(
      100,
      Math.round((lockedDriver.totalRequestsAccepted / lockedDriver.totalRequestsReceived) * 100)
    );
    await DriverProfile.updateOne({ _id: lockedDriver._id }, { $set: { acceptanceRate: rate } });
  }

  // Update RideRequest statuses
  await RideRequest.updateOne(
    { rideId: ride._id, driverId },
    { $set: { status: 'ACCEPTED', respondedAt: new Date() } }
  );
  const otherPending = await RideRequest.find({
    rideId: ride._id,
    driverId: { $ne: driverId },
    status: 'PENDING',
  }).select('driverId');

  await RideRequest.updateMany(
    { rideId: ride._id, driverId: { $ne: driverId }, status: 'PENDING' },
    { $set: { status: 'CANCELLED', respondedAt: new Date() } }
  );

  await RideStatusHistory.create({
    rideId: ride._id,
    fromStatus: RIDE_STATUS.SEARCHING_DRIVER,
    toStatus: RIDE_STATUS.DRIVER_ASSIGNED,
    changedBy: driverId,
    changedByRole: 'driver',
    reason: 'Driver accepted ride request',
  });

  const driverUser = await User.findById(driverId).select('fullName mobile profilePictureUrl');
  const io = getSocketIO();

  const driverInfo = {
    id: driverUser._id,
    fullName: driverUser.fullName,
    mobile: driverUser.mobile,
    profilePictureUrl: driverUser.profilePictureUrl,
    averageRating: lockedDriver.averageRating,
    vehicle: vehicle
      ? {
          registrationNumber: vehicle.registrationNumber,
          makeModel: vehicle.makeModel,
          color: vehicle.color,
        }
      : null,
  };

  if (io) {
    io.to(`user:${String(ride.customerId)}`).emit('ride:driver-assigned', {
      rideId: ride._id,
      rideCode: ride.rideCode,
      status: ride.status,
      driver: driverInfo,
    });
    io.to(`ride:${String(ride._id)}`).emit('ride:accepted', {
      rideId: ride._id,
      status: ride.status,
      driver: driverInfo,
    });
    for (const reqDoc of otherPending) {
      io.to(`user:${String(reqDoc.driverId)}`).emit('ride:request-closed', {
        rideId: ride._id,
        reason: 'ACCEPTED_BY_ANOTHER_DRIVER',
      });
    }
  }

  await createNotification({
    userId: ride.customerId,
    type: 'RIDE_ACCEPTED',
    title: 'Driver Assigned!',
    message: `${driverUser.fullName} (${vehicle?.registrationNumber || 'Auto'}) is on the way to your pickup.`,
    data: { rideId: ride._id, rideCode: ride.rideCode },
  });

  return getRideDetailsForUser(ride._id, driverId, 'driver');
}

export async function rejectRide({ rideId, driverId }) {
  const reqDoc = await RideRequest.findOneAndUpdate(
    { rideId, driverId, status: 'PENDING' },
    { $set: { status: 'REJECTED', respondedAt: new Date() } },
    { new: true }
  );

  if (!reqDoc) {
    throw new ApiError(404, 'No pending ride request found for this driver');
  }

  const profile = await DriverProfile.findOne({ userId: driverId });
  if (profile && profile.totalRequestsReceived > 0) {
    const rate = Math.min(
      100,
      Math.round((profile.totalRequestsAccepted / profile.totalRequestsReceived) * 100)
    );
    profile.acceptanceRate = rate;
    await profile.save();
  }

  const io = getSocketIO();
  if (io) {
    io.to(`user:${String(driverId)}`).emit('ride:rejected', { rideId });
  }

  return { rejected: true, rideId };
}

export async function markDriverArriving({ rideId, driverId }) {
  const ride = await Ride.findById(rideId);
  if (!ride) throw new ApiError(404, 'Ride not found');
  if (String(ride.driverId) !== String(driverId)) throw new ApiError(403, 'Not assigned driver');
  assertTransition(ride.status, RIDE_STATUS.DRIVER_ARRIVING);

  const prev = ride.status;
  ride.status = RIDE_STATUS.DRIVER_ARRIVING;
  await ride.save();

  await RideStatusHistory.create({
    rideId: ride._id,
    fromStatus: prev,
    toStatus: RIDE_STATUS.DRIVER_ARRIVING,
    changedBy: driverId,
    changedByRole: 'driver',
  });

  const io = getSocketIO();
  if (io) {
    io.to(`user:${String(ride.customerId)}`).emit('ride:driver-arriving', { rideId: ride._id, status: ride.status });
    io.to(`ride:${String(ride._id)}`).emit('ride:driver-arriving', { rideId: ride._id, status: ride.status });
  }

  await createNotification({
    userId: ride.customerId,
    type: 'DRIVER_ARRIVING',
    title: 'Driver is En Route',
    message: 'Your PinkRide driver is heading towards your pickup point.',
    data: { rideId: ride._id },
  });

  return getRideDetailsForUser(ride._id, driverId, 'driver');
}

export async function markDriverArrived({ rideId, driverId }) {
  const ride = await Ride.findById(rideId);
  if (!ride) throw new ApiError(404, 'Ride not found');
  if (String(ride.driverId) !== String(driverId)) throw new ApiError(403, 'Not assigned driver');
  assertTransition(ride.status, RIDE_STATUS.DRIVER_ARRIVED);

  const prev = ride.status;
  ride.status = RIDE_STATUS.DRIVER_ARRIVED;
  ride.timestamps.arrivedAt = new Date();
  await ride.save();

  await RideStatusHistory.create({
    rideId: ride._id,
    fromStatus: prev,
    toStatus: RIDE_STATUS.DRIVER_ARRIVED,
    changedBy: driverId,
    changedByRole: 'driver',
  });

  const io = getSocketIO();
  if (io) {
    io.to(`user:${String(ride.customerId)}`).emit('ride:driver-arrived', { rideId: ride._id, status: ride.status });
    io.to(`ride:${String(ride._id)}`).emit('ride:driver-arrived', { rideId: ride._id, status: ride.status });
  }

  await createNotification({
    userId: ride.customerId,
    type: 'DRIVER_ARRIVED',
    title: 'Driver Has Arrived',
    message: 'Your PinkRide driver has reached your pickup location. Share your ride-start OTP to begin.',
    data: { rideId: ride._id },
  });

  return getRideDetailsForUser(ride._id, driverId, 'driver');
}

export async function startRide({ rideId, driverId, otp }) {
  const ride = await Ride.findById(rideId).select('+rideOtpHash');
  if (!ride) throw new ApiError(404, 'Ride not found');
  if (String(ride.driverId) !== String(driverId)) throw new ApiError(403, 'Not assigned driver');
  assertTransition(ride.status, RIDE_STATUS.IN_PROGRESS);

  if (!ride.rideOtpExpiresAt || ride.rideOtpExpiresAt < new Date()) {
    throw new ApiError(400, 'Ride-start OTP has expired');
  }
  if (ride.rideOtpAttempts >= ride.rideOtpMaxAttempts) {
    throw new ApiError(429, 'Maximum OTP verification attempts exceeded');
  }

  if (ride.rideOtpHash !== sha256(String(otp || '').trim())) {
    ride.rideOtpAttempts += 1;
    await ride.save();
    const remaining = ride.rideOtpMaxAttempts - ride.rideOtpAttempts;
    throw new ApiError(400, `Incorrect ride-start OTP. ${remaining} attempt(s) remaining.`);
  }

  const prev = ride.status;
  ride.rideOtpVerified = true;
  ride.status = RIDE_STATUS.IN_PROGRESS;
  ride.timestamps.startedAt = new Date();
  await ride.save();

  await RideStatusHistory.create({
    rideId: ride._id,
    fromStatus: prev,
    toStatus: RIDE_STATUS.IN_PROGRESS,
    changedBy: driverId,
    changedByRole: 'driver',
    reason: 'Ride-start OTP verified',
  });

  const io = getSocketIO();
  if (io) {
    io.to(`user:${String(ride.customerId)}`).emit('ride:started', {
      rideId: ride._id,
      status: ride.status,
      startedAt: ride.timestamps.startedAt,
    });
    io.to(`ride:${String(ride._id)}`).emit('ride:started', {
      rideId: ride._id,
      status: ride.status,
    });
  }

  await createNotification({
    userId: ride.customerId,
    type: 'RIDE_STARTED',
    title: 'Ride Started',
    message: `Your trip to ${ride.destination.address} is underway. Have a safe journey!`,
    data: { rideId: ride._id },
  });

  return getRideDetailsForUser(ride._id, driverId, 'driver');
}

export async function completeRide({ rideId, driverId, waitingMinutes = 0 }) {
  const ride = await Ride.findById(rideId);
  if (!ride) throw new ApiError(404, 'Ride not found');
  if (String(ride.driverId) !== String(driverId)) throw new ApiError(403, 'Not assigned driver');
  assertTransition(ride.status, RIDE_STATUS.COMPLETED);

  // Recalculate final fare on backend if waiting time applied
  if (waitingMinutes > 0) {
    const fareCfg = await getActiveFareSetting(ride.serviceAreaId);
    const waitingCharge = Math.round(waitingMinutes * (fareCfg.waitingChargePerMin || 0));
    const newFinal = Math.max(
      fareCfg.minimumFare,
      ride.fareBreakdown.baseFare +
        ride.fareBreakdown.distanceCharge +
        ride.fareBreakdown.timeCharge +
        waitingCharge -
        ride.fareBreakdown.discountAmount
    );
    const commission = Math.round((newFinal * ride.fareBreakdown.platformCommissionPercent) / 100);
    ride.fareBreakdown.waitingCharge = waitingCharge;
    ride.fareBreakdown.finalFare = newFinal;
    ride.fareBreakdown.platformCommissionAmount = commission;
    ride.fareBreakdown.driverEarningAmount = Math.max(0, newFinal - commission);
  }

  const prev = ride.status;
  ride.status = RIDE_STATUS.COMPLETED;
  ride.timestamps.completedAt = new Date();
  await ride.save();

  await DriverProfile.updateOne(
    { userId: driverId },
    {
      $set: { isAvailable: true, currentActiveRideId: null },
      $inc: { totalRidesCompleted: 1 },
    }
  );
  await CustomerProfile.updateOne({ userId: ride.customerId }, { $inc: { totalRides: 1 } });

  await RideStatusHistory.create({
    rideId: ride._id,
    fromStatus: prev,
    toStatus: RIDE_STATUS.COMPLETED,
    changedBy: driverId,
    changedByRole: 'driver',
  });

  const io = getSocketIO();
  if (io) {
    io.to(`user:${String(ride.customerId)}`).emit('ride:completed', {
      rideId: ride._id,
      status: ride.status,
      finalFare: ride.fareBreakdown.finalFare,
      paymentMethod: ride.paymentMethod,
    });
    io.to(`ride:${String(ride._id)}`).emit('ride:completed', {
      rideId: ride._id,
      status: ride.status,
      finalFare: ride.fareBreakdown.finalFare,
    });
  }

  await createNotification({
    userId: ride.customerId,
    type: 'RIDE_COMPLETED',
    title: 'Ride Completed',
    message: `You arrived safely! Total fare: ₹${ride.fareBreakdown.finalFare}.`,
    data: { rideId: ride._id, finalFare: ride.fareBreakdown.finalFare },
  });

  return getRideDetailsForUser(ride._id, driverId, 'driver');
}

export async function cancelRide({ rideId, userId, role, reason = '' }) {
  const ride = await Ride.findById(rideId);
  if (!ride) throw new ApiError(404, 'Ride not found');

  const isCustomer = String(ride.customerId) === String(userId);
  const isDriver = ride.driverId && String(ride.driverId) === String(userId);
  const isAdmin = role === 'admin';

  if (!isCustomer && !isDriver && !isAdmin) {
    throw new ApiError(403, 'Not authorised to cancel this ride');
  }
  if ([RIDE_STATUS.COMPLETED, RIDE_STATUS.CANCELLED].includes(ride.status)) {
    throw new ApiError(400, `Cannot cancel a ride that is already ${ride.status}`);
  }
  if (ride.status === RIDE_STATUS.IN_PROGRESS && !isAdmin) {
    throw new ApiError(400, 'An in-progress ride cannot be cancelled by passenger or driver. Use SOS or complete the trip.');
  }

  let cancellationFee = 0;
  if (isCustomer && [RIDE_STATUS.DRIVER_ARRIVED].includes(ride.status)) {
    const fareCfg = await getActiveFareSetting(ride.serviceAreaId);
    cancellationFee = fareCfg.cancellationFee || 25;
  }

  const prev = ride.status;
  ride.status = RIDE_STATUS.CANCELLED;
  ride.timestamps.cancelledAt = new Date();
  ride.cancellation = {
    cancelledBy: role,
    reason: reason || `Cancelled by ${role}`,
    cancellationFeeApplied: cancellationFee,
  };
  await ride.save();

  clearMatchingTimer(ride._id);
  await RideRequest.updateMany({ rideId: ride._id, status: 'PENDING' }, { status: 'CANCELLED' });

  if (ride.driverId) {
    await DriverProfile.updateOne(
      { userId: ride.driverId, currentActiveRideId: ride._id },
      { $set: { isAvailable: true, currentActiveRideId: null } }
    );
  }

  await RideStatusHistory.create({
    rideId: ride._id,
    fromStatus: prev,
    toStatus: RIDE_STATUS.CANCELLED,
    changedBy: userId,
    changedByRole: role,
    reason: ride.cancellation.reason,
  });

  const io = getSocketIO();
  if (io) {
    io.to(`user:${String(ride.customerId)}`).emit('ride:cancelled', {
      rideId: ride._id,
      cancelledBy: role,
      reason: ride.cancellation.reason,
    });
    if (ride.driverId) {
      io.to(`user:${String(ride.driverId)}`).emit('ride:cancelled', {
        rideId: ride._id,
        cancelledBy: role,
        reason: ride.cancellation.reason,
      });
    }
    io.to(`ride:${String(ride._id)}`).emit('ride:cancelled', {
      rideId: ride._id,
      cancelledBy: role,
      reason: ride.cancellation.reason,
    });
  }

  if (ride.driverId && !isDriver) {
    await createNotification({
      userId: ride.driverId,
      type: 'RIDE_CANCELLED',
      title: 'Ride Cancelled',
      message: `Ride ${ride.rideCode} was cancelled (${ride.cancellation.reason}).`,
      data: { rideId: ride._id },
    });
  }
  if (!isCustomer) {
    await createNotification({
      userId: ride.customerId,
      type: 'RIDE_CANCELLED',
      title: 'Ride Cancelled',
      message: `Ride ${ride.rideCode} was cancelled (${ride.cancellation.reason}).`,
      data: { rideId: ride._id },
    });
  }

  return ride;
}

export async function rateRide({ rideId, raterId, raterRole, score, review = '', tags = [] }) {
  const ride = await Ride.findById(rideId);
  if (!ride) throw new ApiError(404, 'Ride not found');
  if (ride.status !== RIDE_STATUS.COMPLETED) {
    throw new ApiError(400, 'You can only rate completed rides');
  }

  let rateeId;
  if (raterRole === 'customer') {
    if (String(ride.customerId) !== String(raterId)) throw new ApiError(403, 'Not your ride');
    if (!ride.driverId) throw new ApiError(400, 'No driver assigned');
    rateeId = ride.driverId;
  } else if (raterRole === 'driver') {
    if (String(ride.driverId) !== String(raterId)) throw new ApiError(403, 'Not your ride');
    rateeId = ride.customerId;
  } else {
    throw new ApiError(403, 'Invalid rater role');
  }

  const existing = await Rating.findOne({ rideId: ride._id, raterId });
  if (existing) {
    throw new ApiError(409, 'You have already rated this ride');
  }

  const rating = await Rating.create({
    rideId: ride._id,
    raterId,
    rateeId,
    raterRole,
    score: Number(score),
    review,
    tags,
  });

  if (raterRole === 'customer') {
    ride.customerRated = true;
    await ride.save();
    const allDriverRatings = await Rating.find({ rateeId, raterRole: 'customer' });
    const avg =
      allDriverRatings.reduce((acc, r) => acc + r.score, 0) / Math.max(1, allDriverRatings.length);
    await DriverProfile.updateOne(
      { userId: rateeId },
      { $set: { averageRating: Number(avg.toFixed(2)), ratingCount: allDriverRatings.length } }
    );
  } else {
    ride.driverRated = true;
    await ride.save();
    const allCustRatings = await Rating.find({ rateeId, raterRole: 'driver' });
    const avg =
      allCustRatings.reduce((acc, r) => acc + r.score, 0) / Math.max(1, allCustRatings.length);
    await CustomerProfile.updateOne(
      { userId: rateeId },
      { $set: { averageRating: Number(avg.toFixed(2)), ratingCount: allCustRatings.length } }
    );
  }

  return rating;
}

export async function getRideDetailsForUser(rideId, userId, role) {
  const ride = await Ride.findById(rideId)
    .select('+rideOtpPlainForCustomer')
    .populate('customerId', 'fullName mobile profilePictureUrl')
    .populate('driverId', 'fullName mobile profilePictureUrl')
    .populate('vehicleId', 'registrationNumber makeModel color vehiclePhotoUrl')
    .populate('serviceAreaId', 'name district');

  if (!ride) throw new ApiError(404, 'Ride not found');

  const isOwner =
    role === 'admin' ||
    String(ride.customerId?._id || ride.customerId) === String(userId) ||
    String(ride.driverId?._id || ride.driverId) === String(userId);

  if (!isOwner) {
    throw new ApiError(403, 'Not authorised to view this ride');
  }

  const payment = await Payment.findOne({ rideId: ride._id }).sort({ createdAt: -1 });
  const history = await RideStatusHistory.find({ rideId: ride._id }).sort({ createdAt: 1 });
  const driverProfile = ride.driverId
    ? await DriverProfile.findOne({ userId: ride.driverId._id || ride.driverId }).select('averageRating totalRidesCompleted')
    : null;

  const obj = ride.toObject();
  // Only expose the ride-start OTP to the customer (or admin), never to the driver before verification!
  if (role === 'driver') {
    delete obj.rideOtpPlainForCustomer;
  } else {
    obj.rideStartOtp = obj.rideOtpPlainForCustomer;
    delete obj.rideOtpPlainForCustomer;
  }

  return {
    ...obj,
    driverProfile,
    payment,
    statusHistory: history,
  };
}
