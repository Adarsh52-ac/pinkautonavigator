import { env } from '../config/env.js';
import { ACCOUNT_STATUS, DRIVER_VERIFICATION_STATUS, RIDE_STATUS } from '../config/constants.js';
import { DriverLocation } from '../models/DriverLocation.js';
import { DriverProfile } from '../models/DriverProfile.js';
import { Ride } from '../models/Ride.js';
import { RideRequest } from '../models/RideRequest.js';
import { RideStatusHistory } from '../models/RideStatusHistory.js';
import { User } from '../models/User.js';
import { Vehicle } from '../models/Vehicle.js';
import { createNotification, getSocketIO } from './notificationService.js';

const activeMatchTimers = new Map();

export function clearMatchingTimer(rideId) {
  const key = String(rideId);
  const timer = activeMatchTimers.get(key);
  if (timer) {
    clearTimeout(timer);
    activeMatchTimers.delete(key);
  }
}

export function clearAllMatchingTimers() {
  for (const timer of activeMatchTimers.values()) {
    clearTimeout(timer);
  }
  activeMatchTimers.clear();
}

export async function findEligibleNearbyDrivers({ lng, lat, radiusKm, excludeDriverIds = [] }) {
  const freshnessCutoff = new Date(Date.now() - env.locationFreshnessSec * 1000);

  const nearbyLocations = await DriverLocation.aggregate([
    {
      $geoNear: {
        near: { type: 'Point', coordinates: [Number(lng), Number(lat)] },
        distanceField: 'distanceMeters',
        maxDistance: radiusKm * 1000,
        spherical: true,
        query: {
          lastUpdatedAt: { $gte: freshnessCutoff },
          ...(excludeDriverIds.length > 0 ? { driverId: { $nin: excludeDriverIds } } : {}),
        },
      },
    },
    { $limit: 30 },
  ]);

  if (!nearbyLocations.length) return [];

  const driverIds = nearbyLocations.map((d) => d.driverId);
  const profiles = await DriverProfile.find({
    userId: { $in: driverIds },
    verificationStatus: DRIVER_VERIFICATION_STATUS.APPROVED,
    isOnline: true,
    isAvailable: true,
    currentActiveRideId: null,
  });

  const users = await User.find({
    _id: { $in: profiles.map((p) => p.userId) },
    accountStatus: ACCOUNT_STATUS.ACTIVE,
  }).select('fullName profilePictureUrl');

  const vehicles = await Vehicle.find({
    driverId: { $in: profiles.map((p) => p.userId) },
    isActive: true,
  }).select('driverId registrationNumber makeModel color');

  const profileMap = new Map(profiles.map((p) => [String(p.userId), p]));
  const userMap = new Map(users.map((u) => [String(u._id), u]));
  const vehicleMap = new Map(vehicles.map((v) => [String(v.driverId), v]));

  const eligible = [];
  for (const loc of nearbyLocations) {
    const idStr = String(loc.driverId);
    const profile = profileMap.get(idStr);
    const user = userMap.get(idStr);
    if (!profile || !user) continue;

    const vehicle = vehicleMap.get(idStr);
    const distanceKm = Number((loc.distanceMeters / 1000).toFixed(2));
    eligible.push({
      driverId: loc.driverId,
      fullName: user.fullName,
      profilePictureUrl: user.profilePictureUrl,
      averageRating: profile.averageRating,
      acceptanceRate: profile.acceptanceRate,
      distanceKm,
      etaMinutes: Math.max(2, Math.round((distanceKm / 20) * 60)),
      coordinates: loc.location.coordinates,
      vehicle: vehicle
        ? {
            registrationNumber: vehicle.registrationNumber,
            makeModel: vehicle.makeModel,
            color: vehicle.color,
          }
        : null,
    });
  }

  eligible.sort((a, b) => a.distanceKm - b.distanceKm || b.averageRating - a.averageRating);
  return eligible;
}

export async function dispatchRideMatchingRound(rideId, radiusIndex = 0) {
  const radii = env.matchRadiiKm.length ? env.matchRadiiKm : [3, 5, 10];
  const ride = await Ride.findById(rideId).populate('customerId', 'fullName averageRating');

  if (!ride || ![RIDE_STATUS.REQUESTED, RIDE_STATUS.SEARCHING_DRIVER].includes(ride.status)) {
    clearMatchingTimer(rideId);
    return { dispatched: 0, status: ride?.status || 'NOT_FOUND' };
  }

  if (radiusIndex >= radii.length) {
    ride.status = RIDE_STATUS.NO_DRIVER_FOUND;
    await ride.save();
    await RideRequest.updateMany({ rideId: ride._id, status: 'PENDING' }, { status: 'EXPIRED' });
    await RideStatusHistory.create({
      rideId: ride._id,
      fromStatus: RIDE_STATUS.SEARCHING_DRIVER,
      toStatus: RIDE_STATUS.NO_DRIVER_FOUND,
      changedByRole: 'system',
      reason: 'No available driver accepted within search radii',
    });

    const io = getSocketIO();
    if (io) {
      io.to(`user:${String(ride.customerId._id || ride.customerId)}`).emit('ride:no-driver-found', {
        rideId: ride._id,
        rideCode: ride.rideCode,
      });
      io.to(`ride:${String(ride._id)}`).emit('ride:no-driver-found', {
        rideId: ride._id,
        rideCode: ride.rideCode,
      });
    }

    await createNotification({
      userId: ride.customerId._id || ride.customerId,
      type: 'NO_DRIVER_FOUND',
      title: 'No Drivers Available Nearby',
      message: 'All PinkRide drivers near your pickup are currently busy. You can retry your search.',
      data: { rideId: ride._id, rideCode: ride.rideCode },
    });

    clearMatchingTimer(rideId);
    return { dispatched: 0, status: RIDE_STATUS.NO_DRIVER_FOUND };
  }

  const radiusKm = radii[radiusIndex];
  const previousStatus = ride.status;
  ride.status = RIDE_STATUS.SEARCHING_DRIVER;
  ride.currentSearchRadiusKm = radiusKm;
  await ride.save();

  if (previousStatus === RIDE_STATUS.REQUESTED) {
    await RideStatusHistory.create({
      rideId: ride._id,
      fromStatus: RIDE_STATUS.REQUESTED,
      toStatus: RIDE_STATUS.SEARCHING_DRIVER,
      changedByRole: 'system',
      reason: `Searching drivers within ${radiusKm} km`,
    });
  }

  const previousRequests = await RideRequest.find({ rideId: ride._id }).select('driverId status');
  const rejectedDriverIds = previousRequests
    .filter((r) => r.status === 'REJECTED')
    .map((r) => r.driverId);

  const [lng, lat] = ride.pickup.coordinates;
  const drivers = await findEligibleNearbyDrivers({
    lng,
    lat,
    radiusKm,
    excludeDriverIds: rejectedDriverIds,
  });

  const windowMs = env.driverResponseWindowSec * 1000;
  const expiresAt = new Date(Date.now() + windowMs);
  const io = getSocketIO();

  let dispatchedCount = 0;
  for (const drv of drivers) {
    await RideRequest.findOneAndUpdate(
      { rideId: ride._id, driverId: drv.driverId },
      {
        $set: {
          radiusKm,
          distanceToPickupKm: drv.distanceKm,
          status: 'PENDING',
          expiresAt,
        },
      },
      { upsert: true, new: true }
    );

    await DriverProfile.updateOne(
      { userId: drv.driverId },
      { $inc: { totalRequestsReceived: 1 } }
    );

    if (io) {
      io.to(`user:${String(drv.driverId)}`).emit('ride:requested', {
        rideId: ride._id,
        rideCode: ride.rideCode,
        pickup: ride.pickup,
        destination: ride.destination,
        distanceKm: ride.distanceKm,
        durationMin: ride.durationMin,
        estimatedFare: ride.fareBreakdown.estimatedFare,
        driverEarningAmount: ride.fareBreakdown.driverEarningAmount,
        paymentMethod: ride.paymentMethod,
        distanceToPickupKm: drv.distanceKm,
        expiresAt,
        responseWindowSec: env.driverResponseWindowSec,
        customerName: ride.customerId?.fullName || 'Passenger',
      });
    }

    await createNotification({
      userId: drv.driverId,
      type: 'RIDE_REQUEST',
      title: 'New Ride Request Nearby!',
      message: `Pickup at ${ride.pickup.address} (${drv.distanceKm} km away) — Est. Earning ₹${ride.fareBreakdown.driverEarningAmount}`,
      data: { rideId: ride._id, rideCode: ride.rideCode, expiresAt },
    });

    dispatchedCount++;
  }

  // Schedule next radius expansion if not accepted within response window (skipped auto-timer in unit tests unless explicitly triggered)
  if (env.nodeEnv !== 'test') {
    clearMatchingTimer(rideId);
    const delayMs = dispatchedCount > 0 ? windowMs : 3500;
    const timer = setTimeout(() => {
      dispatchRideMatchingRound(rideId, radiusIndex + 1).catch((err) =>
        console.error('[Matching Timer Error]', err.message)
      );
    }, delayMs);
    activeMatchTimers.set(String(rideId), timer);
  }

  return { dispatched: dispatchedCount, radiusKm, status: ride.status };
}
