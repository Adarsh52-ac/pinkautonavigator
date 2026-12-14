import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';
import { ACCOUNT_STATUS, ACTIVE_RIDE_STATUSES, DRIVER_VERIFICATION_STATUS, ROLES } from '../config/constants.js';
import { env } from '../config/env.js';
import { DriverLocation } from '../models/DriverLocation.js';
import { DriverProfile } from '../models/DriverProfile.js';
import { Ride } from '../models/Ride.js';
import { User } from '../models/User.js';
import { setSocketIO } from '../services/notificationService.js';

export function initSocketServer(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: env.corsOrigins,
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers.authorization || '').replace(/^Bearer\s+/i, '');

      if (!token) {
        return next(new Error('Authentication required'));
      }

      const decoded = jwt.verify(token, env.jwtAccessSecret);
      const user = await User.findById(decoded.sub);
      if (!user || user.accountStatus !== ACCOUNT_STATUS.ACTIVE) {
        return next(new Error('Invalid or inactive user'));
      }

      socket.user = {
        id: String(user._id),
        role: user.role,
        fullName: user.fullName,
      };
      return next();
    } catch {
      return next(new Error('Invalid or expired socket token'));
    }
  });

  io.on('connection', async (socket) => {
    const { id: userId, role } = socket.user;
    socket.join(`user:${userId}`);

    if (role === ROLES.ADMIN) {
      socket.join('role:admin');
    }

    // Restore active ride room on connect/reconnect
    try {
      const activeRide = await Ride.findOne({
        ...(role === ROLES.DRIVER ? { driverId: userId } : { customerId: userId }),
        status: { $in: ACTIVE_RIDE_STATUSES },
      });
      if (activeRide) {
        socket.join(`ride:${String(activeRide._id)}`);
        socket.emit('ride:state-restored', {
          rideId: activeRide._id,
          rideCode: activeRide.rideCode,
          status: activeRide.status,
        });
      }
    } catch {
      // Ignore restore errors on initial socket connect
    }

    socket.on('ride:join', async ({ rideId }) => {
      if (!rideId) return;
      const ride = await Ride.findById(rideId).select('customerId driverId');
      if (!ride) return;
      const isAllowed =
        role === ROLES.ADMIN ||
        String(ride.customerId) === userId ||
        String(ride.driverId) === userId;

      if (isAllowed) {
        socket.join(`ride:${String(rideId)}`);
      }
    });

    socket.on('driver:online', async (payload = {}) => {
      if (role !== ROLES.DRIVER) return;
      const profile = await DriverProfile.findOne({ userId });
      if (!profile || profile.verificationStatus !== DRIVER_VERIFICATION_STATUS.APPROVED) return;

      profile.isOnline = true;
      profile.isAvailable = !profile.currentActiveRideId;
      await profile.save();

      if (payload.lat !== undefined && payload.lng !== undefined) {
        await DriverLocation.findOneAndUpdate(
          { driverId: userId },
          {
            $set: {
              location: { type: 'Point', coordinates: [Number(payload.lng), Number(payload.lat)] },
              lastUpdatedAt: new Date(),
            },
          },
          { upsert: true }
        );
      }
      socket.emit('driver:online', { driverId: userId, isOnline: true });
    });

    socket.on('driver:offline', async () => {
      if (role !== ROLES.DRIVER) return;
      const profile = await DriverProfile.findOne({ userId });
      if (!profile || profile.currentActiveRideId) return;

      profile.isOnline = false;
      profile.isAvailable = false;
      await profile.save();
      socket.emit('driver:offline', { driverId: userId, isOnline: false });
    });

    socket.on('driver:location-update', async (payload = {}) => {
      if (role !== ROLES.DRIVER) return;
      const { lat, lng, heading = 0, speedKmh = 0, isSimulated = false } = payload;
      if (typeof lat !== 'number' || typeof lng !== 'number') return;

      const now = new Date();
      await DriverLocation.findOneAndUpdate(
        { driverId: userId },
        {
          $set: {
            location: { type: 'Point', coordinates: [lng, lat] },
            heading,
            speedKmh,
            isSimulated,
            lastUpdatedAt: now,
          },
        },
        { upsert: true }
      );

      const profile = await DriverProfile.findOne({ userId });
      if (profile?.currentActiveRideId) {
        io.to(`ride:${String(profile.currentActiveRideId)}`).emit('driver:location-update', {
          rideId: profile.currentActiveRideId,
          driverId: userId,
          lat,
          lng,
          heading,
          speedKmh,
          isSimulated,
          updatedAt: now,
        });
      }
    });

    socket.on('disconnect', () => {
      // Driver status persists in DB; stale location freshness handles abandoned connections
    });
  });

  setSocketIO(io);
  return io;
}
