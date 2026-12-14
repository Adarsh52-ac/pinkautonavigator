import { CustomerProfile } from '../models/CustomerProfile.js';
import { Payment } from '../models/Payment.js';
import { Ride } from '../models/Ride.js';
import { SavedLocation } from '../models/SavedLocation.js';
import { ScheduledRide } from '../models/ScheduledRide.js';
import { SupportTicket } from '../models/SupportTicket.js';
import { User } from '../models/User.js';
import { calculateFare } from '../services/fareService.js';
import { calculateRoute, findMatchingServiceArea } from '../services/geoService.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  const profile = await CustomerProfile.findOne({ userId: req.user._id });
  res.json({ success: true, data: { user, profile } });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const { fullName, preferredLanguage, profilePictureUrl, defaultEmergencyContactName, defaultEmergencyContactPhone, preferredPaymentMethod } = req.body;

  const userUpdates = {};
  if (fullName) userUpdates.fullName = fullName.trim();
  if (preferredLanguage) userUpdates.preferredLanguage = preferredLanguage;
  if (profilePictureUrl !== undefined) userUpdates.profilePictureUrl = profilePictureUrl;

  const user = await User.findByIdAndUpdate(req.user._id, { $set: userUpdates }, { new: true });

  const profileUpdates = {};
  if (defaultEmergencyContactName !== undefined) profileUpdates.defaultEmergencyContactName = defaultEmergencyContactName;
  if (defaultEmergencyContactPhone !== undefined) profileUpdates.defaultEmergencyContactPhone = defaultEmergencyContactPhone;
  if (preferredPaymentMethod) profileUpdates.preferredPaymentMethod = preferredPaymentMethod;

  const profile = await CustomerProfile.findOneAndUpdate(
    { userId: req.user._id },
    { $set: profileUpdates },
    { new: true, upsert: true }
  );

  res.json({ success: true, data: { user, profile } });
});

export const getRides = asyncHandler(async (req, res) => {
  const rides = await Ride.find({ customerId: req.user._id })
    .populate('driverId', 'fullName mobile profilePictureUrl')
    .populate('vehicleId', 'registrationNumber makeModel color')
    .populate('serviceAreaId', 'name')
    .sort({ createdAt: -1 })
    .limit(50);

  res.json({ success: true, data: rides });
});

export const getPayments = asyncHandler(async (req, res) => {
  const payments = await Payment.find({ customerId: req.user._id })
    .populate('rideId', 'rideCode pickup destination distanceKm createdAt')
    .sort({ createdAt: -1 })
    .limit(50);
  res.json({ success: true, data: payments });
});

export const getSavedLocations = asyncHandler(async (req, res) => {
  const locations = await SavedLocation.find({ customerId: req.user._id }).sort({ createdAt: -1 });
  res.json({ success: true, data: locations });
});

export const addSavedLocation = asyncHandler(async (req, res) => {
  const { label, category = 'FAVOURITE', address, lat, lng } = req.body;
  if (!label || !address || lat === undefined || lng === undefined) {
    throw new ApiError(400, 'Label, address, lat and lng are required');
  }

  const location = await SavedLocation.create({
    customerId: req.user._id,
    label: label.trim(),
    category,
    address: address.trim(),
    location: { type: 'Point', coordinates: [Number(lng), Number(lat)] },
  });

  res.status(201).json({ success: true, data: location });
});

export const deleteSavedLocation = asyncHandler(async (req, res) => {
  const deleted = await SavedLocation.findOneAndDelete({
    _id: req.params.id,
    customerId: req.user._id,
  });
  if (!deleted) throw new ApiError(404, 'Saved location not found');
  res.json({ success: true, message: 'Saved location removed' });
});

export const getScheduledRides = asyncHandler(async (req, res) => {
  const items = await ScheduledRide.find({ customerId: req.user._id }).sort({ scheduledFor: 1 });
  res.json({ success: true, data: items });
});

export const createScheduledRide = asyncHandler(async (req, res) => {
  const { pickupLat, pickupLng, pickupAddress, destinationLat, destinationLng, destinationAddress, scheduledFor, paymentMethod = 'UPI', promoCode = '' } = req.body;
  const scheduledDate = new Date(scheduledFor);
  if (Number.isNaN(scheduledDate.getTime()) || scheduledDate <= new Date()) {
    throw new ApiError(400, 'Scheduled time must be in the future');
  }

  const serviceArea = await findMatchingServiceArea(pickupLng, pickupLat);
  if (!serviceArea) {
    throw new ApiError(400, 'Pickup location is outside supported Goa service areas');
  }

  const route = await calculateRoute(pickupLat, pickupLng, destinationLat, destinationLng);
  const { breakdown } = await calculateFare({
    distanceKm: route.distanceKm,
    durationMin: route.durationMin,
    serviceAreaId: serviceArea._id,
    promoCodeStr: promoCode,
  });

  const item = await ScheduledRide.create({
    scheduleCode: `SCH-${Date.now().toString().slice(-6)}`,
    customerId: req.user._id,
    serviceAreaId: serviceArea._id,
    pickup: { coordinates: [Number(pickupLng), Number(pickupLat)], address: pickupAddress },
    destination: { coordinates: [Number(destinationLng), Number(destinationAddress)], address: destinationAddress },
    scheduledFor: scheduledDate,
    paymentMethod,
    estimatedFare: breakdown.estimatedFare,
    promoCode: breakdown.promoCode,
  });

  res.status(201).json({ success: true, data: item });
});

export const cancelScheduledRide = asyncHandler(async (req, res) => {
  const item = await ScheduledRide.findOneAndUpdate(
    { _id: req.params.id, customerId: req.user._id, status: 'SCHEDULED' },
    { $set: { status: 'CANCELLED' } },
    { new: true }
  );
  if (!item) throw new ApiError(404, 'Scheduled ride not found');
  res.json({ success: true, data: item });
});

export const requestAccountDeletion = asyncHandler(async (req, res) => {
  await User.findByIdAndUpdate(req.user._id, { $set: { deletionRequestedAt: new Date() } });
  const ticket = await SupportTicket.create({
    ticketCode: `DEL-${Date.now().toString().slice(-6)}`,
    userId: req.user._id,
    userRole: 'customer',
    category: 'ACCOUNT_DELETION',
    subject: 'Customer Account Deletion Request',
    description: req.body.reason || 'Customer requested account deletion.',
    priority: 'HIGH',
  });
  res.status(201).json({ success: true, data: ticket });
});
