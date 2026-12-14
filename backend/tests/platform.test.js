import http from 'http';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { io as ioClient } from 'socket.io-client';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { DEFAULT_FARE_CONFIG, INITIAL_GOA_SERVICE_AREAS, ROLES } from '../src/config/constants.js';
import { FareSetting } from '../src/models/FareSetting.js';
import { ServiceArea } from '../src/models/ServiceArea.js';
import { User } from '../src/models/User.js';
import { dispatchRideMatchingRound } from '../src/services/matchingService.js';
import { initSocketServer } from '../src/sockets/index.js';

let mongod;
let app;
let server;
let baseUrl;

let adminToken;
let customerToken;
let driver1Token;
let driver2Token;
let driver1Id;
let driver2Id;
let activeRideId;
let rideStartOtp;

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());

  await ServiceArea.insertMany(
    INITIAL_GOA_SERVICE_AREAS.map((a) => ({
      name: a.name,
      district: a.district,
      center: { type: 'Point', coordinates: a.center },
      radiusKm: a.radiusKm,
      isActive: true,
    }))
  );

  await FareSetting.create({
    ...DEFAULT_FARE_CONFIG,
    serviceAreaId: null,
    isActive: true,
  });

  const adminHash = await User.hashPassword('Admin@12345');
  await User.create({
    userCode: 'ADM-TEST-1',
    fullName: 'Test Admin',
    email: 'admin@test.in',
    mobile: '9822000001',
    passwordHash: adminHash,
    role: ROLES.ADMIN,
    isMobileVerified: true,
  });

  app = createApp();
  server = http.createServer(app);
  initSocketServer(server);
  await new Promise((resolve) => server.listen(0, resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

afterAll(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

describe('PinkRide Goa Full-Stack API & Socket.IO Test Suite', () => {
  it('1. Rejects unauthorised API access and attempted role manipulation', async () => {
    const unauth = await request(app).get('/api/customers/profile');
    expect(unauth.status).toBe(401);

    const roleCheat = await request(app).post('/api/auth/register/customer').send({
      fullName: 'Hacker',
      email: 'hack@test.in',
      mobile: '9822000099',
      password: 'Password@123',
      role: 'admin',
    });
    expect(roleCheat.status).toBe(403);
  });

  it('2. Registers customer and logs in via email & mobile', async () => {
    const regRes = await request(app).post('/api/auth/register/customer').send({
      fullName: 'Aarti Goa',
      email: 'aarti@test.in',
      mobile: '9822200011',
      password: 'Password@123',
      emergencyContactName: 'Mom',
      emergencyContactPhone: '9822900011',
    });
    expect(regRes.status).toBe(201);
    expect(regRes.body.data.user.role).toBe('customer');
    customerToken = regRes.body.data.accessToken;

    const loginMobile = await request(app).post('/api/auth/login').send({
      identifier: '9822200011',
      password: 'Password@123',
    });
    expect(loginMobile.status).toBe(200);
    expect(loginMobile.body.data.accessToken).toBeTruthy();
  });

  it('3. Registers two drivers and blocks them from going online before admin approval', async () => {
    const d1 = await request(app).post('/api/auth/register/driver').send({
      fullName: 'Sunita Driver',
      email: 'sunita@test.in',
      mobile: '9822100011',
      password: 'Password@123',
      residentialAddress: 'Panaji, Goa',
      drivingLicenceNumber: 'GA072022001',
      drivingLicenceExpiry: '2028-12-31',
      vehicleRegistrationNumber: 'GA07T1001',
      permitNumber: 'PRM-1001',
      permitExpiry: '2028-12-31',
      insuranceNumber: 'INS-1001',
      insuranceExpiry: '2028-12-31',
      drivingLicenceDocUrl: '/uploads/dl1.png',
    });
    expect(d1.status).toBe(201);
    expect(d1.body.data.driverProfile.verificationStatus).toBe('PENDING_VERIFICATION');
    driver1Token = d1.body.data.accessToken;
    driver1Id = d1.body.data.user._id;

    const d2 = await request(app).post('/api/auth/register/driver').send({
      fullName: 'Kavita Driver',
      email: 'kavita@test.in',
      mobile: '9822100012',
      password: 'Password@123',
      residentialAddress: 'Panaji, Goa',
      drivingLicenceNumber: 'GA072022002',
      drivingLicenceExpiry: '2028-12-31',
      vehicleRegistrationNumber: 'GA07T1002',
      permitNumber: 'PRM-1002',
      permitExpiry: '2028-12-31',
      insuranceNumber: 'INS-1002',
      insuranceExpiry: '2028-12-31',
    });
    expect(d2.status).toBe(201);
    driver2Token = d2.body.data.accessToken;
    driver2Id = d2.body.data.user._id;

    const onlineBlocked = await request(app)
      .patch('/api/drivers/availability')
      .set('Authorization', `Bearer ${driver1Token}`)
      .send({ isOnline: true, lat: 15.4909, lng: 73.8278 });
    expect(onlineBlocked.status).toBe(403);
  });

  it('4. Admin logs in, approves both drivers, and drivers go online & update locations', async () => {
    const adminLogin = await request(app).post('/api/auth/login').send({
      identifier: 'admin@test.in',
      password: 'Admin@12345',
    });
    expect(adminLogin.status).toBe(200);
    adminToken = adminLogin.body.data.accessToken;

    // Customer cannot access admin routes
    const custAdminAttempt = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(custAdminAttempt.status).toBe(403);

    const app1 = await request(app)
      .patch(`/api/admin/drivers/${driver1Id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(app1.status).toBe(200);
    expect(app1.body.data.verificationStatus).toBe('APPROVED');

    const app2 = await request(app)
      .patch(`/api/admin/drivers/${driver2Id}/approve`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(app2.status).toBe(200);

    const on1 = await request(app)
      .patch('/api/drivers/availability')
      .set('Authorization', `Bearer ${driver1Token}`)
      .send({ isOnline: true, lat: 15.4912, lng: 73.8281 });
    expect(on1.status).toBe(200);
    expect(on1.body.data.isOnline).toBe(true);

    const on2 = await request(app)
      .patch('/api/drivers/availability')
      .set('Authorization', `Bearer ${driver2Token}`)
      .send({ isOnline: true, lat: 15.4920, lng: 73.8290 });
    expect(on2.status).toBe(200);
  });

  it('5. Finds nearby drivers and estimates fare accurately; rejects outside-Goa pickup', async () => {
    const nearby = await request(app)
      .get('/api/drivers/nearby?lat=15.4909&lng=73.8278&radiusKm=5')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(nearby.status).toBe(200);
    expect(nearby.body.data.length).toBe(2);

    const outsideRes = await request(app)
      .post('/api/rides/estimate')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        pickupLat: 19.0760,
        pickupLng: 72.8777, // Mumbai (outside Goa)
        destinationLat: 19.08,
        destinationLng: 72.88,
      });
    expect(outsideRes.status).toBe(400);

    const est = await request(app)
      .post('/api/rides/estimate')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        pickupLat: 15.4909,
        pickupLng: 73.8278,
        destinationLat: 15.4822,
        destinationLng: 73.8075,
      });
    expect(est.status).toBe(200);
    expect(est.body.data.fareBreakdown.baseFare).toBe(30);
    expect(est.body.data.fareBreakdown.estimatedFare).toBeGreaterThanOrEqual(50);
  });

  it('6. Customer books ride, concurrent driver acceptance allows only one driver', async () => {
    const bookRes = await request(app)
      .post('/api/rides/book')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        pickupLat: 15.4909,
        pickupLng: 73.8278,
        pickupAddress: 'Panaji KTC Stand, Goa',
        destinationLat: 15.4822,
        destinationLng: 73.8075,
        destinationAddress: 'Miramar Beach, Goa',
        paymentMethod: 'UPI',
      });
    expect(bookRes.status).toBe(201);
    activeRideId = bookRes.body.data.ride._id;
    rideStartOtp = bookRes.body.data.ride.rideStartOtp;
    expect(rideStartOtp).toMatch(/^\d{4}$/);
    expect(bookRes.body.data.matchingResult.dispatched).toBe(2);

    // Concurrent race: both drivers try accepting at the exact same moment
    const [r1, r2] = await Promise.all([
      request(app).post(`/api/rides/${activeRideId}/accept`).set('Authorization', `Bearer ${driver1Token}`),
      request(app).post(`/api/rides/${activeRideId}/accept`).set('Authorization', `Bearer ${driver2Token}`),
    ]);
    const statuses = [r1.status, r2.status].sort();
    expect(statuses).toEqual([200, 409]);

    // Identify which driver won
    if (r2.status === 200) {
      const tmp = driver1Token;
      driver1Token = driver2Token;
      driver2Token = tmp;
    }
  });

  it('7. Socket.IO authenticated connection broadcasts live driver location and restores active ride on reconnect', async () => {
    const custSocket = ioClient(baseUrl, { auth: { token: customerToken }, transports: ['websocket'] });
    const drvSocket = ioClient(baseUrl, { auth: { token: driver1Token }, transports: ['websocket'] });

    const restoredPromise = new Promise((resolve) => {
      custSocket.on('ride:state-restored', (data) => resolve(data));
    });

    const locationPromise = new Promise((resolve) => {
      custSocket.on('driver:location-update', (data) => resolve(data));
    });

    const restored = await restoredPromise;
    expect(String(restored.rideId)).toBe(String(activeRideId));

    drvSocket.emit('driver:location-update', { lat: 15.4901, lng: 73.8240, heading: 90, speedKmh: 20, isSimulated: true });
    const locUpdate = await locationPromise;
    expect(locUpdate.lat).toBe(15.4901);

    custSocket.disconnect();
    drvSocket.disconnect();
  });

  it('8. Complete ride lifecycle: arrive -> reject wrong OTP -> verify correct OTP -> complete -> payment -> rating -> earnings', async () => {
    const arriveRes = await request(app)
      .post(`/api/rides/${activeRideId}/arrive`)
      .set('Authorization', `Bearer ${driver1Token}`);
    expect(arriveRes.status).toBe(200);
    expect(arriveRes.body.data.status).toBe('DRIVER_ARRIVED');

    // Wrong OTP rejected
    const badOtp = await request(app)
      .post(`/api/rides/${activeRideId}/start`)
      .set('Authorization', `Bearer ${driver1Token}`)
      .send({ otp: '0000' === rideStartOtp ? '1111' : '0000' });
    expect(badOtp.status).toBe(400);

    // Correct OTP starts ride
    const goodOtp = await request(app)
      .post(`/api/rides/${activeRideId}/start`)
      .set('Authorization', `Bearer ${driver1Token}`)
      .send({ otp: rideStartOtp });
    expect(goodOtp.status).toBe(200);
    expect(goodOtp.body.data.status).toBe('IN_PROGRESS');

    // Complete ride
    const completeRes = await request(app)
      .post(`/api/rides/${activeRideId}/complete`)
      .set('Authorization', `Bearer ${driver1Token}`)
      .send({});
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.status).toBe('COMPLETED');
    const finalFare = completeRes.body.data.fareBreakdown.finalFare;

    // Payment order creation + server verification
    const orderRes = await request(app)
      .post('/api/payments/create')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ rideId: activeRideId, method: 'UPI' });
    expect(orderRes.status).toBe(201);
    const { gatewayOrderId, sandboxVerificationToken } = orderRes.body.data;

    // Tampered signature must fail
    const badPay = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ orderId: gatewayOrderId, paymentId: 'PAY-1', signature: 'tampered' });
    expect(badPay.status).toBe(400);

    // Create fresh order and verify properly
    const orderRes2 = await request(app)
      .post('/api/payments/create')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ rideId: activeRideId, method: 'UPI' });
    const verifyRes = await request(app)
      .post('/api/payments/verify')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        orderId: orderRes2.body.data.gatewayOrderId,
        paymentId: 'SBX-PAY-123',
        signature: orderRes2.body.data.sandboxVerificationToken,
      });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.payment.status).toBe('PAID');

    // Driver earnings updated
    const earnRes = await request(app)
      .get('/api/drivers/earnings')
      .set('Authorization', `Bearer ${driver1Token}`);
    expect(earnRes.status).toBe(200);
    expect(earnRes.body.data.total).toBeGreaterThan(0);
    expect(earnRes.body.data.total).toBeLessThan(finalFare);

    // Rating submission
    const rateRes = await request(app)
      .post(`/api/rides/${activeRideId}/rate`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ score: 5, review: 'Great safe ride!' });
    expect(rateRes.status).toBe(201);

    // Real-time notifications persisted
    const notifRes = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(notifRes.status).toBe(200);
    expect(notifRes.body.data.notifications.length).toBeGreaterThan(0);
  });

  it('9. Handles ride cancellation and no-driver-found edge cases', async () => {
    // Take both drivers offline
    await request(app).patch('/api/drivers/availability').set('Authorization', `Bearer ${driver1Token}`).send({ isOnline: false });
    await request(app).patch('/api/drivers/availability').set('Authorization', `Bearer ${driver2Token}`).send({ isOnline: false });

    const bookNoDriver = await request(app)
      .post('/api/rides/book')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        pickupLat: 15.4909,
        pickupLng: 73.8278,
        pickupAddress: 'Panaji',
        destinationLat: 15.4822,
        destinationLng: 73.8075,
        destinationAddress: 'Miramar',
      });
    expect(bookNoDriver.status).toBe(201);
    const noDrvRideId = bookNoDriver.body.data.ride._id;

    // Trigger exhausting radius rounds -> NO_DRIVER_FOUND
    const exhaust = await dispatchRideMatchingRound(noDrvRideId, 99);
    expect(exhaust.status).toBe('NO_DRIVER_FOUND');

    const cancelRes = await request(app)
      .post(`/api/rides/${noDrvRideId}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ reason: 'Testing cancellation' });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.status).toBe('CANCELLED');
  });
});
