import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { ServiceArea } from '../models/ServiceArea.js';
import { SupportTicket } from '../models/SupportTicket.js';
import { SystemSetting } from '../models/SystemSetting.js';
import { getActiveFareSetting } from '../services/fareService.js';
import { searchGoaPlaces } from '../services/geoService.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const healthCheck = asyncHandler(async (_req, res) => {
  const dbState = mongoose.connection.readyState; // 1 = connected
  res.status(dbState === 1 ? 200 : 503).json({
    success: dbState === 1,
    service: 'PinkRide Goa API',
    status: dbState === 1 ? 'healthy' : 'degraded',
    database: dbState === 1 ? 'connected' : 'disconnected',
    timezone: env.tz,
    timestamp: new Date().toISOString(),
  });
});

export const getPublicConfig = asyncHandler(async (_req, res) => {
  const [areas, fare, siteContent] = await Promise.all([
    ServiceArea.find({ isActive: true }).sort({ name: 1 }),
    getActiveFareSetting(),
    SystemSetting.findOne({ key: 'landing_content' }),
  ]);

  res.json({
    success: true,
    data: {
      demoMode: env.demoMode,
      enableGpsSimulation: env.enableGpsSimulation,
      paymentMode: env.paymentMode,
      emergencyHelplineNumber: env.emergencyHelplineNumber,
      serviceAreas: areas,
      fareRates: {
        baseFare: fare.baseFare,
        perKmRate: fare.perKmRate,
        perMinRate: fare.perMinRate,
        minimumFare: fare.minimumFare,
        disclaimerNote: fare.disclaimerNote,
      },
      landingContent: siteContent?.value || null,
    },
  });
});

export const searchPlaces = asyncHandler(async (req, res) => {
  const results = await searchGoaPlaces(req.query.q || '');
  res.json({ success: true, data: results });
});

export const submitContactForm = asyncHandler(async (req, res) => {
  const { name, email, subject, message } = req.body;
  if (!name || !email || !message) {
    throw new ApiError(400, 'Name, email, and message are required');
  }

  const ticket = await SupportTicket.create({
    ticketCode: `CNT-${Date.now().toString().slice(-6)}`,
    contactName: name.trim(),
    contactEmail: email.trim().toLowerCase(),
    userRole: 'guest',
    category: 'CONTACT_US',
    subject: (subject || 'Website Contact Inquiry').trim(),
    description: message.trim(),
    priority: 'LOW',
  });

  res.status(201).json({
    success: true,
    data: {
      ticketCode: ticket.ticketCode,
      message: 'Thank you for contacting PinkRide Goa! Our team will respond shortly.',
    },
  });
});
