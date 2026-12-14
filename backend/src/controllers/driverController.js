import { DRIVER_VERIFICATION_STATUS } from '../config/constants.js';
import { DriverDocument } from '../models/DriverDocument.js';
import { DriverLocation } from '../models/DriverLocation.js';
import { DriverProfile } from '../models/DriverProfile.js';
import { Ride } from '../models/Ride.js';
import { RideRequest } from '../models/RideRequest.js';
import { User } from '../models/User.js';
import { Vehicle } from '../models/Vehicle.js';
import { getDriverEarningsSummary, requestDriverPayout } from '../services/earningsService.js';
import { findEligibleNearbyDrivers } from '../services/matchingService.js';
import { getSocketIO } from '../services/notificationService.js';
import { storeUploadedFile } from '../services/storageService.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  const driverProfile = await DriverProfile.findOne({ userId: req.user._id }).populate('serviceAreaId', 'name district');
  const vehicle = await Vehicle.findOne({ driverId: req.user._id, isActive: true });
  const documents = await DriverDocument.find({ driverId: req.user._id }).sort({ createdAt: -1 });
  const location = await DriverLocation.findOne({ driverId: req.user._id });

  const now = new Date();
  const soon = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  const expiryReminders = [];
  if (driverProfile?.drivingLicenceExpiry && driverProfile.drivingLicenceExpiry <= soon) {
    expiryReminders.push({
      type: 'DRIVING_LICENCE',
      expiryDate: driverProfile.drivingLicenceExpiry,
      expired: driverProfile.drivingLicenceExpiry < now,
    });
  }
  if (vehicle?.permitExpiry && vehicle.permitExpiry <= soon) {
    expiryReminders.push({
      type: 'VEHICLE_PERMIT',
      expiryDate: vehicle.permitExpiry,
      expired: vehicle.permitExpiry < now,
    });
  }
  if (vehicle?.insuranceExpiry && vehicle.insuranceExpiry <= soon) {
    expiryReminders.push({
      type: 'VEHICLE_INSURANCE',
      expiryDate: vehicle.insuranceExpiry,
      expired: vehicle.insuranceExpiry < now,
    });
  }

  res.json({
    success: true,
    data: { user, driverProfile, vehicle, documents, location, expiryReminders },
  });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const { fullName, bio, residentialAddress, languagesSpoken, payoutDetails, vehicleMakeModel, vehicleColor, preferredLanguage } = req.body;

  const userUpdates = {};
  if (fullName) userUpdates.fullName = fullName.trim();
  if (preferredLanguage) userUpdates.preferredLanguage = preferredLanguage;
  const user = await User.findByIdAndUpdate(req.user._id, { $set: userUpdates }, { new: true });

  const profileUpdates = {};
  if (bio !== undefined) profileUpdates.bio = bio;
  if (residentialAddress) profileUpdates.residentialAddress = residentialAddress;
  if (Array.isArray(languagesSpoken)) profileUpdates.languagesSpoken = languagesSpoken;
  if (payoutDetails && typeof payoutDetails === 'object') {
    profileUpdates.payoutDetails = {
      upiId: payoutDetails.upiId || '',
      accountHolderName: payoutDetails.accountHolderName || '',
      bankName: payoutDetails.bankName || '',
      accountNumberLast4: payoutDetails.accountNumberLast4 || '',
      ifscCode: payoutDetails.ifscCode || '',
    };
  }
  const driverProfile = await DriverProfile.findOneAndUpdate(
    { userId: req.user._id },
    { $set: profileUpdates },
    { new: true }
  );

  if (vehicleMakeModel || vehicleColor) {
    const vUpdates = {};
    if (vehicleMakeModel) vUpdates.makeModel = vehicleMakeModel;
    if (vehicleColor) vUpdates.color = vehicleColor;
    await Vehicle.updateOne({ driverId: req.user._id, isActive: true }, { $set: vUpdates });
  }

  res.json({ success: true, data: { user, driverProfile } });
});

export const toggleAvailability = asyncHandler(async (req, res) => {
  const { isOnline, lat, lng } = req.body;
  const profile = await DriverProfile.findOne({ userId: req.user._id });
  if (!profile) throw new ApiError(404, 'Driver profile not found');

  if (isOnline && profile.verificationStatus !== DRIVER_VERIFICATION_STATUS.APPROVED) {
    throw new ApiError(
      403,
      `Cannot go online while verification status is ${profile.verificationStatus}. Admin approval is required.`
    );
  }

  if (!isOnline && profile.currentActiveRideId) {
    throw new ApiError(400, 'Cannot go offline while you have an active ride in progress');
  }

  profile.isOnline = Boolean(isOnline);
  profile.isAvailable = Boolean(isOnline) && !profile.currentActiveRideId;
  await profile.save();

  if (isOnline && lat !== undefined && lng !== undefined) {
    await DriverLocation.findOneAndUpdate(
      { driverId: req.user._id },
      {
        $set: {
          location: { type: 'Point', coordinates: [Number(lng), Number(lat)] },
          lastUpdatedAt: new Date(),
        },
      },
      { upsert: true, new: true }
    );
  }

  const io = getSocketIO();
  if (io) {
    io.to(`user:${String(req.user._id)}`).emit(isOnline ? 'driver:online' : 'driver:offline', {
      driverId: req.user._id,
      isOnline: profile.isOnline,
      isAvailable: profile.isAvailable,
    });
  }

  res.json({ success: true, data: profile });
});

export const updateLocation = asyncHandler(async (req, res) => {
  const { lat, lng, heading = 0, speedKmh = 0, isSimulated = false } = req.body;
  const loc = await DriverLocation.findOneAndUpdate(
    { driverId: req.user._id },
    {
      $set: {
        location: { type: 'Point', coordinates: [Number(lng), Number(lat)] },
        heading: Number(heading) || 0,
        speedKmh: Number(speedKmh) || 0,
        isSimulated: Boolean(isSimulated),
        lastUpdatedAt: new Date(),
      },
    },
    { upsert: true, new: true }
  );

  const profile = await DriverProfile.findOne({ userId: req.user._id });
  const io = getSocketIO();
  if (io && profile?.currentActiveRideId) {
    io.to(`ride:${String(profile.currentActiveRideId)}`).emit('driver:location-update', {
      rideId: profile.currentActiveRideId,
      driverId: req.user._id,
      lat: Number(lat),
      lng: Number(lng),
      heading: loc.heading,
      speedKmh: loc.speedKmh,
      isSimulated: loc.isSimulated,
      updatedAt: loc.lastUpdatedAt,
    });
  }

  res.json({ success: true, data: loc });
});

export const getNearbyDrivers = asyncHandler(async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const radiusKm = Math.min(15, Number(req.query.radiusKm || 5));

  if (Number.isNaN(lat) || Number.isNaN(lng)) {
    throw new ApiError(400, 'Valid lat and lng query parameters are required');
  }

  const drivers = await findEligibleNearbyDrivers({ lng, lat, radiusKm });
  // Only expose minimal map marker info (no mobile numbers, no addresses)
  const sanitized = drivers.map((d) => ({
    driverId: d.driverId,
    firstName: d.fullName.split(' ')[0],
    averageRating: d.averageRating,
    distanceKm: d.distanceKm,
    etaMinutes: d.etaMinutes,
    coordinates: d.coordinates,
    vehicle: d.vehicle,
  }));

  res.json({ success: true, data: sanitized });
});

export const getEarnings = asyncHandler(async (req, res) => {
  const summary = await getDriverEarningsSummary(req.user._id);
  res.json({ success: true, data: summary });
});

export const createPayoutRequest = asyncHandler(async (req, res) => {
  const result = await requestDriverPayout(req.user._id, req.body);
  res.status(201).json({ success: true, data: result });
});

export const getRides = asyncHandler(async (req, res) => {
  const rides = await Ride.find({ driverId: req.user._id })
    .populate('customerId', 'fullName profilePictureUrl')
    .populate('serviceAreaId', 'name')
    .sort({ createdAt: -1 })
    .limit(50);

  res.json({ success: true, data: rides });
});

export const getPendingRequests = asyncHandler(async (req, res) => {
  const requests = await RideRequest.find({
    driverId: req.user._id,
    status: 'PENDING',
    expiresAt: { $gt: new Date() },
  })
    .populate({
      path: 'rideId',
      populate: { path: 'customerId', select: 'fullName' },
    })
    .sort({ createdAt: -1 });

  res.json({ success: true, data: requests });
});

export const uploadOrResubmitDocument = asyncHandler(async (req, res) => {
  const { documentType, documentNumber, expiryDate, fileUrl } = req.body;
  if (!documentType) throw new ApiError(400, 'documentType is required');

  const stored = await storeUploadedFile(req.file, fileUrl);
  if (!stored.fileUrl) {
    throw new ApiError(400, 'A document file or URL is required');
  }

  const doc = await DriverDocument.findOneAndUpdate(
    { driverId: req.user._id, documentType },
    {
      $set: {
        documentNumber: documentNumber || '',
        fileUrl: stored.fileUrl,
        storageProvider: stored.storageProvider,
        mimeType: stored.mimeType,
        expiryDate: expiryDate ? new Date(expiryDate) : undefined,
        verificationStatus: 'PENDING',
        rejectionReason: '',
      },
    },
    { upsert: true, new: true }
  );

  // If driver was previously rejected, allow re-review by resetting to PENDING_VERIFICATION
  await DriverProfile.updateOne(
    { userId: req.user._id, verificationStatus: DRIVER_VERIFICATION_STATUS.REJECTED },
    { $set: { verificationStatus: DRIVER_VERIFICATION_STATUS.PENDING, rejectionReason: '' } }
  );

  res.status(201).json({ success: true, data: doc });
});
