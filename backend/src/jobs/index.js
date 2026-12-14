import { DriverProfile } from '../models/DriverProfile.js';
import { ScheduledRide } from '../models/ScheduledRide.js';
import { Vehicle } from '../models/Vehicle.js';
import { createNotification } from '../services/notificationService.js';
import { bookRide } from '../services/rideService.js';

let scheduledTimer = null;
let expiryTimer = null;

export async function processDueScheduledRides() {
  const windowTime = new Date(Date.now() + 5 * 60 * 1000);
  const dueRides = await ScheduledRide.find({
    status: 'SCHEDULED',
    scheduledFor: { $lte: windowTime },
  }).limit(10);

  for (const sr of dueRides) {
    try {
      const result = await bookRide({
        customerId: sr.customerId,
        pickupLat: sr.pickup.coordinates[1],
        pickupLng: sr.pickup.coordinates[0],
        pickupAddress: sr.pickup.address,
        destinationLat: sr.destination.coordinates[1],
        destinationLng: sr.destination.coordinates[0],
        destinationAddress: sr.destination.address,
        paymentMethod: sr.paymentMethod,
        promoCode: sr.promoCode,
        scheduledRideId: sr._id,
      });

      sr.status = 'DISPATCHED';
      sr.dispatchedRideId = result.ride._id;
      await sr.save();
    } catch {
      sr.status = 'FAILED';
      await sr.save();
    }
  }
}

export async function checkExpiringDriverDocuments() {
  const soon = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  const [expiringLicences, expiringVehicles] = await Promise.all([
    DriverProfile.find({ drivingLicenceExpiry: { $lte: soon } }).select('userId drivingLicenceExpiry'),
    Vehicle.find({
      $or: [{ permitExpiry: { $lte: soon } }, { insuranceExpiry: { $lte: soon } }],
    }).select('driverId permitExpiry insuranceExpiry'),
  ]);

  for (const dp of expiringLicences) {
    await createNotification({
      userId: dp.userId,
      type: 'DOCUMENT_EXPIRY',
      title: 'Driving Licence Expiring Soon',
      message: `Your driving licence expires on ${new Date(dp.drivingLicenceExpiry).toLocaleDateString('en-IN')}. Please update it to keep driving.`,
    });
  }

  for (const v of expiringVehicles) {
    await createNotification({
      userId: v.driverId,
      type: 'DOCUMENT_EXPIRY',
      title: 'Vehicle Permit / Insurance Reminder',
      message: 'One of your vehicle documents is expiring within 14 days. Please upload renewed documents.',
    });
  }
}

export function startBackgroundJobs() {
  if (process.env.NODE_ENV === 'test') return;
  scheduledTimer = setInterval(() => {
    processDueScheduledRides().catch((err) => console.error('[ScheduledRidesJob]', err.message));
  }, 60 * 1000);

  expiryTimer = setInterval(() => {
    checkExpiringDriverDocuments().catch((err) => console.error('[ExpiryCheckJob]', err.message));
  }, 12 * 60 * 60 * 1000);
}

export function stopBackgroundJobs() {
  if (scheduledTimer) clearInterval(scheduledTimer);
  if (expiryTimer) clearInterval(expiryTimer);
}
