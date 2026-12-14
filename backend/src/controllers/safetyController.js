import { env } from '../config/env.js';
import { ACCOUNT_STATUS, ROLES } from '../config/constants.js';
import { EmergencyContact } from '../models/EmergencyContact.js';
import { Ride } from '../models/Ride.js';
import { SOSReport } from '../models/SOSReport.js';
import { SupportTicket } from '../models/SupportTicket.js';
import { User } from '../models/User.js';
import { createNotification, getSocketIO } from '../services/notificationService.js';
import { sendSms } from '../services/smsService.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getEmergencyContacts = asyncHandler(async (req, res) => {
  const contacts = await EmergencyContact.find({ userId: req.user._id }).sort({ isPrimary: -1, createdAt: -1 });
  res.json({ success: true, data: contacts });
});

export const addEmergencyContact = asyncHandler(async (req, res) => {
  const { name, phone, relationship = 'Family', isPrimary = false } = req.body;
  if (!name || !phone) throw new ApiError(400, 'Name and phone are required');

  const contact = await EmergencyContact.create({
    userId: req.user._id,
    name: name.trim(),
    phone: phone.trim(),
    relationship,
    isPrimary: Boolean(isPrimary),
  });
  res.status(201).json({ success: true, data: contact });
});

export const deleteEmergencyContact = asyncHandler(async (req, res) => {
  const deleted = await EmergencyContact.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
  if (!deleted) throw new ApiError(404, 'Emergency contact not found');
  res.json({ success: true, message: 'Emergency contact removed' });
});

export const triggerSOS = asyncHandler(async (req, res) => {
  const { rideId = null, lat = 15.4909, lng = 73.8278, address = 'Goa', description = '' } = req.body;

  let ride = null;
  if (rideId) {
    ride = await Ride.findById(rideId);
  }

  const contacts = await EmergencyContact.find({ userId: req.user._id });
  let contactsNotifiedCount = 0;

  for (const c of contacts) {
    await sendSms({
      to: c.phone,
      message: `URGENT SOS from ${req.user.fullName} on PinkRide Goa! Location: ${address} (${lat}, ${lng}).${
        ride ? ` Ride ${ride.rideCode}` : ''
      }`,
    });
    contactsNotifiedCount++;
  }

  let webhookDispatched = false;
  if (env.sosWebhookUrl) {
    try {
      await fetch(env.sosWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: req.user._id,
          userName: req.user.fullName,
          mobile: req.user.mobile,
          rideId: ride?._id || null,
          lat,
          lng,
          address,
          timestamp: new Date().toISOString(),
        }),
      });
      webhookDispatched = true;
    } catch {
      webhookDispatched = false;
    }
  }

  const report = await SOSReport.create({
    sosCode: `SOS-${Date.now().toString().slice(-6)}`,
    userId: req.user._id,
    userRole: req.user.role === ROLES.DRIVER ? 'driver' : 'customer',
    rideId: ride?._id || null,
    location: {
      type: 'Point',
      coordinates: [Number(lng), Number(lat)],
      address,
    },
    description: description || 'Emergency SOS triggered from PinkRide Goa app',
    actionsTaken: {
      adminNotified: true,
      emergencyContactsNotifiedCount: contactsNotifiedCount,
      webhookDispatched,
      helplineDialPresented: env.emergencyHelplineNumber,
    },
  });

  const admins = await User.find({ role: ROLES.ADMIN, accountStatus: ACCOUNT_STATUS.ACTIVE }).select('_id');
  const io = getSocketIO();

  for (const admin of admins) {
    await createNotification({
      userId: admin._id,
      type: 'SOS',
      title: `URGENT SOS Alert (${report.sosCode})`,
      message: `${req.user.fullName} (${req.user.mobile}) triggered SOS at ${address}.`,
      data: { sosId: report._id, rideId: ride?._id || null, lat, lng },
    });
    if (io) {
      io.to(`user:${String(admin._id)}`).emit('sos:triggered', {
        sosCode: report.sosCode,
        userName: req.user.fullName,
        mobile: req.user.mobile,
        address,
        lat,
        lng,
        rideCode: ride?.rideCode || null,
      });
    }
  }

  res.status(201).json({
    success: true,
    data: {
      report,
      emergencyHelpline: env.emergencyHelplineNumber,
      note: 'PinkRide Safety Team and your saved emergency contacts have been alerted. Use the 112 button to call emergency services directly from your phone.',
    },
  });
});

export const getSharedTrip = asyncHandler(async (req, res) => {
  const { token } = req.params;
  const ride = await Ride.findOne({
    shareToken: token,
    shareTokenExpiresAt: { $gt: new Date() },
  })
    .populate('customerId', 'fullName')
    .populate('driverId', 'fullName')
    .populate('vehicleId', 'registrationNumber makeModel color');

  if (!ride) {
    throw new ApiError(404, 'Trip share link is invalid or has expired');
  }

  res.json({
    success: true,
    data: {
      rideCode: ride.rideCode,
      status: ride.status,
      pickup: ride.pickup,
      destination: ride.destination,
      routeGeometry: ride.routeGeometry,
      customerFirstName: ride.customerId?.fullName?.split(' ')[0] || 'Passenger',
      driver: ride.driverId ? { fullName: ride.driverId.fullName } : null,
      vehicle: ride.vehicleId || null,
      timestamps: ride.timestamps,
      expiresAt: ride.shareTokenExpiresAt,
    },
  });
});

export const createSupportTicket = asyncHandler(async (req, res) => {
  const { rideId = null, category = 'GENERAL', subject, description, priority = 'MEDIUM' } = req.body;
  if (!subject || !description) {
    throw new ApiError(400, 'Subject and description are required');
  }

  const ticket = await SupportTicket.create({
    ticketCode: `TKT-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`,
    userId: req.user._id,
    contactName: req.user.fullName,
    contactEmail: req.user.email,
    userRole: req.user.role === ROLES.DRIVER ? 'driver' : 'customer',
    rideId: rideId || null,
    category,
    subject: subject.trim(),
    description: description.trim(),
    priority,
  });

  res.status(201).json({ success: true, data: ticket });
});

export const getMySupportTickets = asyncHandler(async (req, res) => {
  const tickets = await SupportTicket.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(30);
  res.json({ success: true, data: tickets });
});
