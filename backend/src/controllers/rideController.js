import { ACTIVE_RIDE_STATUSES } from '../config/constants.js';
import { Ride } from '../models/Ride.js';
import * as rideService from '../services/rideService.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const estimate = asyncHandler(async (req, res) => {
  const result = await rideService.estimateRide(req.body);
  res.json({ success: true, data: result });
});

export const book = asyncHandler(async (req, res) => {
  const result = await rideService.bookRide({
    customerId: req.user._id,
    ...req.body,
  });
  res.status(201).json({ success: true, data: result });
});

export const getActiveRide = asyncHandler(async (req, res) => {
  const query =
    req.user.role === 'driver'
      ? { driverId: req.user._id, status: { $in: ACTIVE_RIDE_STATUSES } }
      : { customerId: req.user._id, status: { $in: ACTIVE_RIDE_STATUSES } };

  const ride = await Ride.findOne(query).sort({ createdAt: -1 });
  if (!ride) {
    return res.json({ success: true, data: null });
  }
  const details = await rideService.getRideDetailsForUser(ride._id, req.user._id, req.user.role);
  return res.json({ success: true, data: details });
});

export const getRideById = asyncHandler(async (req, res) => {
  const details = await rideService.getRideDetailsForUser(req.params.id, req.user._id, req.user.role);
  res.json({ success: true, data: details });
});

export const retrySearch = asyncHandler(async (req, res) => {
  const result = await rideService.retryRideSearch(req.params.id, req.user._id);
  res.json({ success: true, data: result });
});

export const accept = asyncHandler(async (req, res) => {
  const ride = await rideService.acceptRide({
    rideId: req.params.id,
    driverId: req.user._id,
  });
  res.json({ success: true, data: ride });
});

export const reject = asyncHandler(async (req, res) => {
  const result = await rideService.rejectRide({
    rideId: req.params.id,
    driverId: req.user._id,
  });
  res.json({ success: true, data: result });
});

export const arrive = asyncHandler(async (req, res) => {
  const ride = await rideService.markDriverArrived({
    rideId: req.params.id,
    driverId: req.user._id,
  });
  res.json({ success: true, data: ride });
});

export const arriving = asyncHandler(async (req, res) => {
  const ride = await rideService.markDriverArriving({
    rideId: req.params.id,
    driverId: req.user._id,
  });
  res.json({ success: true, data: ride });
});

export const start = asyncHandler(async (req, res) => {
  const ride = await rideService.startRide({
    rideId: req.params.id,
    driverId: req.user._id,
    otp: req.body.otp,
  });
  res.json({ success: true, data: ride });
});

export const complete = asyncHandler(async (req, res) => {
  const ride = await rideService.completeRide({
    rideId: req.params.id,
    driverId: req.user._id,
    waitingMinutes: Number(req.body.waitingMinutes || 0),
  });
  res.json({ success: true, data: ride });
});

export const cancel = asyncHandler(async (req, res) => {
  const ride = await rideService.cancelRide({
    rideId: req.params.id,
    userId: req.user._id,
    role: req.user.role,
    reason: req.body.reason || '',
  });
  res.json({ success: true, data: ride });
});

export const rate = asyncHandler(async (req, res) => {
  const rating = await rideService.rateRide({
    rideId: req.params.id,
    raterId: req.user._id,
    raterRole: req.user.role,
    score: req.body.score,
    review: req.body.review || '',
    tags: req.body.tags || [],
  });
  res.status(201).json({ success: true, data: rating });
});
