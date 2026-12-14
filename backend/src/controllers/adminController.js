import {
  ACCOUNT_STATUS,
  ACTIVE_RIDE_STATUSES,
  DRIVER_VERIFICATION_STATUS,
  PAYMENT_STATUS,
  RIDE_STATUS,
  ROLES,
} from '../config/constants.js';
import { AuditLog } from '../models/AuditLog.js';
import { CustomerProfile } from '../models/CustomerProfile.js';
import { DriverDocument } from '../models/DriverDocument.js';
import { DriverLocation } from '../models/DriverLocation.js';
import { DriverProfile } from '../models/DriverProfile.js';
import { FareSetting } from '../models/FareSetting.js';
import { Payment } from '../models/Payment.js';
import { Payout } from '../models/Payout.js';
import { PromoCode } from '../models/PromoCode.js';
import { Ride } from '../models/Ride.js';
import { ServiceArea } from '../models/ServiceArea.js';
import { SOSReport } from '../models/SOSReport.js';
import { SupportTicket } from '../models/SupportTicket.js';
import { SystemSetting } from '../models/SystemSetting.js';
import { User } from '../models/User.js';
import { Vehicle } from '../models/Vehicle.js';
import { logAudit } from '../services/auditService.js';
import { createNotification } from '../services/notificationService.js';
import { cancelRide } from '../services/rideService.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { toCsv } from '../utils/csv.js';

export const getDashboard = asyncHandler(async (_req, res) => {
  const [
    totalCustomers,
    totalDrivers,
    verifiedDrivers,
    pendingDrivers,
    onlineDrivers,
    activeRides,
    completedRides,
    cancelledRides,
    openComplaints,
    pendingPayouts,
    openSosCount,
  ] = await Promise.all([
    User.countDocuments({ role: ROLES.CUSTOMER, accountStatus: { $ne: ACCOUNT_STATUS.DELETED } }),
    User.countDocuments({ role: ROLES.DRIVER, accountStatus: { $ne: ACCOUNT_STATUS.DELETED } }),
    DriverProfile.countDocuments({ verificationStatus: DRIVER_VERIFICATION_STATUS.APPROVED }),
    DriverProfile.countDocuments({ verificationStatus: DRIVER_VERIFICATION_STATUS.PENDING }),
    DriverProfile.countDocuments({ verificationStatus: DRIVER_VERIFICATION_STATUS.APPROVED, isOnline: true }),
    Ride.countDocuments({ status: { $in: ACTIVE_RIDE_STATUSES } }),
    Ride.countDocuments({ status: RIDE_STATUS.COMPLETED }),
    Ride.countDocuments({ status: RIDE_STATUS.CANCELLED }),
    SupportTicket.countDocuments({ status: { $in: ['OPEN', 'IN_PROGRESS'] } }),
    Payout.countDocuments({ status: 'PENDING' }),
    SOSReport.countDocuments({ status: { $in: ['OPEN', 'ACKNOWLEDGED'] } }),
  ]);

  const revenueAgg = await Ride.aggregate([
    { $match: { status: RIDE_STATUS.COMPLETED } },
    {
      $group: {
        _id: null,
        totalRevenue: { $sum: '$fareBreakdown.finalFare' },
        platformCommission: { $sum: '$fareBreakdown.platformCommissionAmount' },
        driverPayouts: { $sum: '$fareBreakdown.driverEarningAmount' },
      },
    },
  ]);

  const rev = revenueAgg[0] || { totalRevenue: 0, platformCommission: 0, driverPayouts: 0 };

  // Daily bookings & revenue (last 14 days)
  const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
  const dailyStats = await Ride.aggregate([
    { $match: { createdAt: { $gte: fourteenDaysAgo } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        bookings: { $sum: 1 },
        completed: { $sum: { $cond: [{ $eq: ['$status', RIDE_STATUS.COMPLETED] }, 1, 0] } },
        cancelled: { $sum: { $cond: [{ $eq: ['$status', RIDE_STATUS.CANCELLED] }, 1, 0] } },
        revenue: {
          $sum: { $cond: [{ $eq: ['$status', RIDE_STATUS.COMPLETED] }, '$fareBreakdown.finalFare', 0] },
        },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  // Popular pickup service areas
  const popularLocations = await Ride.aggregate([
    {
      $group: {
        _id: '$pickup.areaName',
        rides: { $sum: 1 },
        revenue: { $sum: { $cond: [{ $eq: ['$status', RIDE_STATUS.COMPLETED] }, '$fareBreakdown.finalFare', 0] } },
      },
    },
    { $sort: { rides: -1 } },
    { $limit: 8 },
  ]);

  // Top drivers performance
  const topDriverProfiles = await DriverProfile.find({
    verificationStatus: DRIVER_VERIFICATION_STATUS.APPROVED,
  })
    .populate('userId', 'fullName userCode')
    .sort({ totalRidesCompleted: -1, averageRating: -1 })
    .limit(6);

  const cancellationStats = await Ride.aggregate([
    { $match: { status: RIDE_STATUS.CANCELLED } },
    {
      $group: {
        _id: '$cancellation.cancelledBy',
        count: { $sum: 1 },
      },
    },
  ]);

  res.json({
    success: true,
    data: {
      kpis: {
        totalCustomers,
        totalDrivers,
        verifiedDrivers,
        pendingDrivers,
        onlineDrivers,
        offlineDrivers: Math.max(0, verifiedDrivers - onlineDrivers),
        activeRides,
        completedRides,
        cancelledRides,
        totalRevenue: rev.totalRevenue,
        platformCommission: rev.platformCommission,
        driverPayouts: rev.driverPayouts,
        openComplaints,
        pendingPayouts,
        openSosCount,
      },
      charts: {
        dailyStats: dailyStats.map((d) => ({ date: d._id, ...d })),
        popularLocations: popularLocations.map((p) => ({ area: p._id || 'Goa', rides: p.rides, revenue: p.revenue })),
        driverPerformance: topDriverProfiles.map((dp) => ({
          name: dp.userId?.fullName || 'Driver',
          rides: dp.totalRidesCompleted,
          rating: dp.averageRating,
          earnings: dp.totalEarnings,
        })),
        cancellationStats: cancellationStats.map((c) => ({ by: c._id || 'system', count: c.count })),
      },
    },
  });
});

export const getCustomers = asyncHandler(async (req, res) => {
  const { search = '', status = '' } = req.query;
  const query = { role: ROLES.CUSTOMER };
  if (status) query.accountStatus = status;
  if (search) {
    query.$or = [
      { fullName: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
      { mobile: { $regex: search, $options: 'i' } },
    ];
  }

  const users = await User.find(query).sort({ createdAt: -1 }).limit(100);
  const profiles = await CustomerProfile.find({ userId: { $in: users.map((u) => u._id) } });
  const profileMap = new Map(profiles.map((p) => [String(p.userId), p]));

  res.json({
    success: true,
    data: users.map((u) => ({
      ...u.toJSON(),
      profile: profileMap.get(String(u._id)) || null,
    })),
  });
});

export const getCustomerHistory = asyncHandler(async (req, res) => {
  const rides = await Ride.find({ customerId: req.params.id })
    .populate('driverId', 'fullName mobile')
    .sort({ createdAt: -1 })
    .limit(50);
  res.json({ success: true, data: rides });
});

export const updateUserStatus = asyncHandler(async (req, res) => {
  const { accountStatus, reason = '' } = req.body;
  if (!Object.values(ACCOUNT_STATUS).includes(accountStatus)) {
    throw new ApiError(400, 'Invalid account status');
  }
  const user = await User.findById(req.params.id);
  if (!user) throw new ApiError(404, 'User not found');
  if (user.role === ROLES.ADMIN) throw new ApiError(403, 'Cannot modify another admin account status here');

  user.accountStatus = accountStatus;
  user.suspensionReason = accountStatus === ACCOUNT_STATUS.SUSPENDED ? reason : '';
  await user.save();

  if (user.role === ROLES.DRIVER && accountStatus !== ACCOUNT_STATUS.ACTIVE) {
    await DriverProfile.updateOne(
      { userId: user._id },
      { $set: { isOnline: false, isAvailable: false, verificationStatus: DRIVER_VERIFICATION_STATUS.SUSPENDED } }
    );
  }

  await logAudit({
    actorId: req.user._id,
    actorRole: 'admin',
    action: `USER_STATUS_${accountStatus.toUpperCase()}`,
    targetModel: 'User',
    targetId: user._id,
    details: { reason },
    ipAddress: req.ip,
  });

  res.json({ success: true, data: user });
});

export const getDrivers = asyncHandler(async (req, res) => {
  const { status = '', search = '' } = req.query;
  const userQuery = { role: ROLES.DRIVER };
  if (search) {
    userQuery.$or = [
      { fullName: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
      { mobile: { $regex: search, $options: 'i' } },
    ];
  }

  const users = await User.find(userQuery).sort({ createdAt: -1 });
  const userIds = users.map((u) => u._id);

  const profileQuery = { userId: { $in: userIds } };
  if (status) profileQuery.verificationStatus = status;

  const [profiles, vehicles, documents, locations] = await Promise.all([
    DriverProfile.find(profileQuery).populate('serviceAreaId', 'name'),
    Vehicle.find({ driverId: { $in: userIds } }),
    DriverDocument.find({ driverId: { $in: userIds } }),
    DriverLocation.find({ driverId: { $in: userIds } }),
  ]);

  const userMap = new Map(users.map((u) => [String(u._id), u]));
  const vehicleMap = new Map(vehicles.map((v) => [String(v.driverId), v]));
  const locationMap = new Map(locations.map((l) => [String(l.driverId), l]));

  const docMap = new Map();
  for (const d of documents) {
    const k = String(d.driverId);
    if (!docMap.has(k)) docMap.set(k, []);
    docMap.get(k).push(d);
  }

  const result = profiles.map((p) => {
    const uid = String(p.userId);
    return {
      user: userMap.get(uid),
      driverProfile: p,
      vehicle: vehicleMap.get(uid) || null,
      documents: docMap.get(uid) || [],
      location: locationMap.get(uid) || null,
    };
  });

  res.json({ success: true, data: result });
});

export const approveDriver = asyncHandler(async (req, res) => {
  const driverUserId = req.params.id;
  const profile = await DriverProfile.findOne({ userId: driverUserId });
  if (!profile) throw new ApiError(404, 'Driver profile not found');

  profile.verificationStatus = DRIVER_VERIFICATION_STATUS.APPROVED;
  profile.rejectionReason = '';
  profile.verifiedBy = req.user._id;
  profile.verifiedAt = new Date();
  await profile.save();

  await User.updateOne({ _id: driverUserId }, { $set: { accountStatus: ACCOUNT_STATUS.ACTIVE } });
  await DriverDocument.updateMany(
    { driverId: driverUserId },
    { $set: { verificationStatus: 'APPROVED', reviewedBy: req.user._id, reviewedAt: new Date(), rejectionReason: '' } }
  );

  await createNotification({
    userId: driverUserId,
    type: 'DRIVER_VERIFICATION',
    title: 'Driver Application Approved!',
    message: 'Congratulations! Your PinkRide Goa driver account is verified. You can now go online and accept rides.',
  });

  await logAudit({
    actorId: req.user._id,
    actorRole: 'admin',
    action: 'DRIVER_APPROVED',
    targetModel: 'DriverProfile',
    targetId: driverUserId,
    ipAddress: req.ip,
  });

  res.json({ success: true, data: profile });
});

export const rejectDriver = asyncHandler(async (req, res) => {
  const driverUserId = req.params.id;
  const reason = req.body.reason || 'Documents require resubmission';
  const profile = await DriverProfile.findOne({ userId: driverUserId });
  if (!profile) throw new ApiError(404, 'Driver profile not found');

  profile.verificationStatus = DRIVER_VERIFICATION_STATUS.REJECTED;
  profile.rejectionReason = reason;
  profile.isOnline = false;
  profile.isAvailable = false;
  await profile.save();

  if (req.body.documentType) {
    await DriverDocument.updateOne(
      { driverId: driverUserId, documentType: req.body.documentType },
      { $set: { verificationStatus: 'REJECTED', rejectionReason: reason, reviewedBy: req.user._id, reviewedAt: new Date() } }
    );
  }

  await createNotification({
    userId: driverUserId,
    type: 'DRIVER_VERIFICATION',
    title: 'Driver Application Needs Attention',
    message: `Your application was not approved: ${reason}. Please resubmit the required documents.`,
  });

  await logAudit({
    actorId: req.user._id,
    actorRole: 'admin',
    action: 'DRIVER_REJECTED',
    targetModel: 'DriverProfile',
    targetId: driverUserId,
    details: { reason },
    ipAddress: req.ip,
  });

  res.json({ success: true, data: profile });
});

export const suspendDriver = asyncHandler(async (req, res) => {
  const driverUserId = req.params.id;
  const reason = req.body.reason || 'Suspended by admin';
  const reactivate = Boolean(req.body.reactivate);

  const profile = await DriverProfile.findOne({ userId: driverUserId });
  if (!profile) throw new ApiError(404, 'Driver profile not found');

  if (reactivate) {
    profile.verificationStatus = DRIVER_VERIFICATION_STATUS.APPROVED;
    profile.rejectionReason = '';
    await User.updateOne({ _id: driverUserId }, { $set: { accountStatus: ACCOUNT_STATUS.ACTIVE, suspensionReason: '' } });
  } else {
    profile.verificationStatus = DRIVER_VERIFICATION_STATUS.SUSPENDED;
    profile.isOnline = false;
    profile.isAvailable = false;
    profile.rejectionReason = reason;
    await User.updateOne({ _id: driverUserId }, { $set: { accountStatus: ACCOUNT_STATUS.SUSPENDED, suspensionReason: reason } });
  }
  await profile.save();

  await logAudit({
    actorId: req.user._id,
    actorRole: 'admin',
    action: reactivate ? 'DRIVER_REACTIVATED' : 'DRIVER_SUSPENDED',
    targetModel: 'DriverProfile',
    targetId: driverUserId,
    details: { reason },
    ipAddress: req.ip,
  });

  res.json({ success: true, data: profile });
});

export const getRides = asyncHandler(async (req, res) => {
  const { status = '', area = '', from = '', to = '' } = req.query;
  const query = {};
  if (status) query.status = status;
  if (area) query['pickup.areaName'] = { $regex: area, $options: 'i' };
  if (from || to) {
    query.createdAt = {};
    if (from) query.createdAt.$gte = new Date(from);
    if (to) query.createdAt.$lte = new Date(to);
  }

  const rides = await Ride.find(query)
    .populate('customerId', 'fullName mobile')
    .populate('driverId', 'fullName mobile')
    .populate('vehicleId', 'registrationNumber')
    .populate('serviceAreaId', 'name')
    .sort({ createdAt: -1 })
    .limit(100);

  const activeDriverLocations = await DriverLocation.find().populate('driverId', 'fullName');

  res.json({ success: true, data: { rides, activeDriverLocations } });
});

export const interveneRide = asyncHandler(async (req, res) => {
  const { action, reason = 'Admin operational intervention' } = req.body;
  if (action === 'CANCEL') {
    const ride = await cancelRide({ rideId: req.params.id, userId: req.user._id, role: 'admin', reason });
    await logAudit({
      actorId: req.user._id,
      actorRole: 'admin',
      action: 'ADMIN_RIDE_CANCELLED',
      targetModel: 'Ride',
      targetId: req.params.id,
      details: { reason },
      ipAddress: req.ip,
    });
    return res.json({ success: true, data: ride });
  }
  throw new ApiError(400, 'Unsupported intervention action');
});

export const getFares = asyncHandler(async (_req, res) => {
  const fares = await FareSetting.find({ isActive: true }).populate('serviceAreaId', 'name').sort({ serviceAreaId: 1 });
  res.json({ success: true, data: fares });
});

export const updateFares = asyncHandler(async (req, res) => {
  const { serviceAreaId = null, name, baseFare, perKmRate, perMinRate, minimumFare, waitingChargePerMin = 2, cancellationFee = 25, platformCommissionPercent } = req.body;

  const filter = { serviceAreaId: serviceAreaId || null, isActive: true };
  const prev = await FareSetting.findOne(filter).sort({ version: -1 });
  const nextVersion = (prev?.version || 0) + 1;

  if (prev) {
    await FareSetting.updateMany(filter, { $set: { isActive: false } });
  }

  const fare = await FareSetting.create({
    serviceAreaId: serviceAreaId || null,
    name: name || (serviceAreaId ? 'Service Area Fare' : 'Goa Standard Fare'),
    baseFare: Number(baseFare),
    perKmRate: Number(perKmRate),
    perMinRate: Number(perMinRate),
    minimumFare: Number(minimumFare),
    waitingChargePerMin: Number(waitingChargePerMin),
    cancellationFee: Number(cancellationFee),
    platformCommissionPercent: Number(platformCommissionPercent),
    version: nextVersion,
    isActive: true,
    updatedBy: req.user._id,
  });

  await logAudit({
    actorId: req.user._id,
    actorRole: 'admin',
    action: 'FARE_SETTINGS_UPDATED',
    targetModel: 'FareSetting',
    targetId: fare._id,
    details: { version: nextVersion, baseFare, perKmRate, perMinRate, minimumFare, platformCommissionPercent },
    ipAddress: req.ip,
  });

  res.json({ success: true, data: fare });
});

export const getPayments = asyncHandler(async (_req, res) => {
  const payments = await Payment.find()
    .populate('rideId', 'rideCode pickup destination')
    .populate('customerId', 'fullName mobile')
    .populate('driverId', 'fullName')
    .sort({ createdAt: -1 })
    .limit(100);
  res.json({ success: true, data: payments });
});

export const refundPayment = asyncHandler(async (req, res) => {
  const payment = await Payment.findById(req.params.id);
  if (!payment) throw new ApiError(404, 'Payment not found');
  if (payment.status !== PAYMENT_STATUS.PAID) {
    throw new ApiError(400, 'Only paid transactions can be refunded');
  }

  payment.status = PAYMENT_STATUS.REFUNDED;
  payment.refundAmount = Number(req.body.amount || payment.amount);
  payment.refundReason = req.body.reason || 'Admin approved refund';
  payment.refundedAt = new Date();
  await payment.save();

  await Ride.updateOne({ _id: payment.rideId }, { $set: { paymentStatus: PAYMENT_STATUS.REFUNDED } });

  await logAudit({
    actorId: req.user._id,
    actorRole: 'admin',
    action: 'PAYMENT_REFUNDED',
    targetModel: 'Payment',
    targetId: payment._id,
    details: { amount: payment.refundAmount, reason: payment.refundReason },
    ipAddress: req.ip,
  });

  res.json({ success: true, data: payment });
});

export const getReports = asyncHandler(async (req, res) => {
  const { format = 'json', type = 'rides' } = req.query;

  if (type === 'payments') {
    const payments = await Payment.find()
      .populate('rideId', 'rideCode')
      .populate('customerId', 'fullName')
      .populate('driverId', 'fullName')
      .sort({ createdAt: -1 })
      .limit(500);

    if (format === 'csv') {
      const csv = toCsv(payments, [
        { label: 'Payment Code', key: 'paymentCode' },
        { label: 'Ride Code', value: (r) => r.rideId?.rideCode || '' },
        { label: 'Customer', value: (r) => r.customerId?.fullName || '' },
        { label: 'Driver', value: (r) => r.driverId?.fullName || '' },
        { label: 'Method', key: 'method' },
        { label: 'Amount (INR)', key: 'amount' },
        { label: 'Commission (INR)', key: 'platformCommissionAmount' },
        { label: 'Driver Earning (INR)', key: 'driverEarningAmount' },
        { label: 'Status', key: 'status' },
        { label: 'Date', value: (r) => new Date(r.createdAt).toISOString() },
      ]);
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename="pinkride-financial-report.csv"');
      return res.send(csv);
    }
    return res.json({ success: true, data: payments });
  }

  const rides = await Ride.find()
    .populate('customerId', 'fullName')
    .populate('driverId', 'fullName')
    .sort({ createdAt: -1 })
    .limit(500);

  if (format === 'csv') {
    const csv = toCsv(rides, [
      { label: 'Ride Code', key: 'rideCode' },
      { label: 'Status', key: 'status' },
      { label: 'Pickup', value: (r) => r.pickup?.address || '' },
      { label: 'Destination', value: (r) => r.destination?.address || '' },
      { label: 'Distance (km)', key: 'distanceKm' },
      { label: 'Fare (INR)', value: (r) => r.fareBreakdown?.finalFare || 0 },
      { label: 'Payment Method', key: 'paymentMethod' },
      { label: 'Payment Status', key: 'paymentStatus' },
      { label: 'Customer', value: (r) => r.customerId?.fullName || '' },
      { label: 'Driver', value: (r) => r.driverId?.fullName || '' },
      { label: 'Created At', value: (r) => new Date(r.createdAt).toISOString() },
    ]);
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="pinkride-rides-report.csv"');
    return res.send(csv);
  }

  return res.json({ success: true, data: rides });
});

export const manageServiceArea = asyncHandler(async (req, res) => {
  const { name, district = 'North Goa', lat, lng, radiusKm = 10, description = '' } = req.body;
  if (!name || lat === undefined || lng === undefined) {
    throw new ApiError(400, 'Name, lat, and lng are required');
  }

  const area = await ServiceArea.create({
    name: name.trim(),
    district,
    center: { type: 'Point', coordinates: [Number(lng), Number(lat)] },
    radiusKm: Number(radiusKm),
    description,
    isActive: true,
  });

  await logAudit({
    actorId: req.user._id,
    actorRole: 'admin',
    action: 'SERVICE_AREA_CREATED',
    targetModel: 'ServiceArea',
    targetId: area._id,
    details: { name: area.name },
    ipAddress: req.ip,
  });

  res.status(201).json({ success: true, data: area });
});

export const deleteServiceArea = asyncHandler(async (req, res) => {
  const deleted = await ServiceArea.findByIdAndDelete(req.params.id);
  if (!deleted) throw new ApiError(404, 'Service area not found');

  await logAudit({
    actorId: req.user._id,
    actorRole: 'admin',
    action: 'SERVICE_AREA_DELETED',
    targetModel: 'ServiceArea',
    targetId: req.params.id,
    details: { name: deleted.name },
    ipAddress: req.ip,
  });

  res.json({ success: true, message: `Service area ${deleted.name} removed` });
});

export const getPayouts = asyncHandler(async (_req, res) => {
  const payouts = await Payout.find().populate('driverId', 'fullName mobile').sort({ createdAt: -1 });
  res.json({ success: true, data: payouts });
});

export const processPayout = asyncHandler(async (req, res) => {
  const { status, transactionReference = '', notes = '' } = req.body;
  const payout = await Payout.findById(req.params.id);
  if (!payout) throw new ApiError(404, 'Payout request not found');

  if (status === 'REJECTED' && payout.status === 'PENDING') {
    await DriverProfile.updateOne({ userId: payout.driverId }, { $inc: { availableBalance: payout.amount } });
  }

  payout.status = status;
  payout.transactionReference = transactionReference;
  payout.notes = notes;
  payout.processedBy = req.user._id;
  payout.processedAt = new Date();
  await payout.save();

  await createNotification({
    userId: payout.driverId,
    type: 'PAYMENT',
    title: `Payout ${status}`,
    message: `Your withdrawal request of ₹${payout.amount} (${payout.payoutCode}) is ${status}.`,
  });

  res.json({ success: true, data: payout });
});

export const getPromos = asyncHandler(async (_req, res) => {
  const promos = await PromoCode.find().sort({ createdAt: -1 });
  res.json({ success: true, data: promos });
});

export const createPromo = asyncHandler(async (req, res) => {
  const promo = await PromoCode.create({ ...req.body, createdBy: req.user._id });
  res.status(201).json({ success: true, data: promo });
});

export const togglePromo = asyncHandler(async (req, res) => {
  const promo = await PromoCode.findById(req.params.id);
  if (!promo) throw new ApiError(404, 'Promo not found');
  promo.isActive = !promo.isActive;
  await promo.save();
  res.json({ success: true, data: promo });
});

export const getSupportTickets = asyncHandler(async (_req, res) => {
  const tickets = await SupportTicket.find()
    .populate('userId', 'fullName email mobile role')
    .sort({ createdAt: -1 })
    .limit(100);
  res.json({ success: true, data: tickets });
});

export const resolveSupportTicket = asyncHandler(async (req, res) => {
  const ticket = await SupportTicket.findByIdAndUpdate(
    req.params.id,
    {
      $set: {
        status: req.body.status || 'RESOLVED',
        adminResponse: req.body.adminResponse || '',
        handledBy: req.user._id,
        resolvedAt: new Date(),
      },
    },
    { new: true }
  );
  if (!ticket) throw new ApiError(404, 'Ticket not found');
  res.json({ success: true, data: ticket });
});

export const getSosReports = asyncHandler(async (_req, res) => {
  const reports = await SOSReport.find()
    .populate('userId', 'fullName mobile role')
    .populate('rideId', 'rideCode pickup destination status')
    .sort({ createdAt: -1 })
    .limit(100);
  res.json({ success: true, data: reports });
});

export const updateSosReport = asyncHandler(async (req, res) => {
  const report = await SOSReport.findByIdAndUpdate(
    req.params.id,
    {
      $set: {
        status: req.body.status || 'RESOLVED',
        resolutionNotes: req.body.resolutionNotes || '',
        resolvedBy: req.user._id,
        resolvedAt: new Date(),
      },
    },
    { new: true }
  );
  if (!report) throw new ApiError(404, 'SOS report not found');
  res.json({ success: true, data: report });
});

export const broadcastNotification = asyncHandler(async (req, res) => {
  const { targetRole = 'all', title, message, type = 'PROMO' } = req.body;
  if (!title || !message) throw new ApiError(400, 'Title and message are required');

  const query = { accountStatus: ACCOUNT_STATUS.ACTIVE };
  if (targetRole === 'customer' || targetRole === 'driver') {
    query.role = targetRole;
  }
  const users = await User.find(query).select('_id');

  for (const u of users) {
    await createNotification({ userId: u._id, type, title, message });
  }

  res.status(201).json({ success: true, data: { sentCount: users.length } });
});

export const getSystemSettings = asyncHandler(async (_req, res) => {
  const settings = await SystemSetting.find().sort({ key: 1 });
  res.json({ success: true, data: settings });
});

export const upsertSystemSetting = asyncHandler(async (req, res) => {
  const { key, value, description = '' } = req.body;
  if (!key) throw new ApiError(400, 'Setting key is required');
  const setting = await SystemSetting.findOneAndUpdate(
    { key },
    { $set: { value, description, updatedBy: req.user._id } },
    { upsert: true, new: true }
  );
  res.json({ success: true, data: setting });
});

export const getAuditLogs = asyncHandler(async (_req, res) => {
  const logs = await AuditLog.find()
    .populate('actorId', 'fullName email role')
    .sort({ createdAt: -1 })
    .limit(150);
  res.json({ success: true, data: logs });
});
