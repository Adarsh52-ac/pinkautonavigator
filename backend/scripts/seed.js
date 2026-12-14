import {
  DEFAULT_FARE_CONFIG,
  DOCUMENT_TYPES,
  DRIVER_VERIFICATION_STATUS,
  INITIAL_GOA_SERVICE_AREAS,
  PAYMENT_METHODS,
  PAYMENT_STATUS,
  RIDE_STATUS,
  ROLES,
} from '../src/config/constants.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import {
  AuditLog,
  CustomerProfile,
  DriverDocument,
  DriverEarning,
  DriverLocation,
  DriverProfile,
  EmergencyContact,
  FareSetting,
  Notification,
  Payment,
  Payout,
  PromoCode,
  Rating,
  Ride,
  RideStatusHistory,
  SavedLocation,
  ServiceArea,
  SupportTicket,
  SystemSetting,
  User,
  Vehicle,
} from '../src/models/index.js';
import { sha256 } from '../src/utils/crypto.js';

const DEMO_DRIVERS = [
  { name: 'Sunita Naik', area: 'Panaji', lat: 15.4909, lng: 73.8278, status: DRIVER_VERIFICATION_STATUS.APPROVED, online: true },
  { name: 'Priya Shirodkar', area: 'Mapusa', lat: 15.5915, lng: 73.8131, status: DRIVER_VERIFICATION_STATUS.APPROVED, online: true },
  { name: 'Kavita Fernandes', area: 'Margao', lat: 15.2832, lng: 73.9581, status: DRIVER_VERIFICATION_STATUS.APPROVED, online: true },
  { name: 'Meera Dessai', area: 'Vasco da Gama', lat: 15.3982, lng: 73.8113, status: DRIVER_VERIFICATION_STATUS.APPROVED, online: true },
  { name: 'Anjali Sawant', area: 'Porvorim', lat: 15.5419, lng: 73.8256, status: DRIVER_VERIFICATION_STATUS.APPROVED, online: true },
  { name: 'Rekha Kamat', area: 'Calangute', lat: 15.5440, lng: 73.7634, status: DRIVER_VERIFICATION_STATUS.APPROVED, online: true },
  { name: 'Deepa Gaonkar', area: 'Candolim', lat: 15.5181, lng: 73.7647, status: DRIVER_VERIFICATION_STATUS.APPROVED, online: true },
  { name: 'Smita Parsekar', area: 'Ponda', lat: 15.4024, lng: 74.0124, status: DRIVER_VERIFICATION_STATUS.APPROVED, online: false },
  { name: 'Neha Kerkar', area: 'Bicholim', lat: 15.5974, lng: 73.9499, status: DRIVER_VERIFICATION_STATUS.PENDING, online: false },
  { name: 'Pooja Rane', area: 'Pernem', lat: 15.7219, lng: 73.7973, status: DRIVER_VERIFICATION_STATUS.PENDING, online: false },
];

const DEMO_CUSTOMERS = [
  'Aarti Prabhu',
  'Roshni Dsouza',
  'Sneha Kulkarni',
  'Nidhi Verlekar',
  'Tanvi Sardessai',
  'Maya Rodrigues',
  'Divya Nadkarni',
  'Shruti Pai',
  'Komal Bhandari',
  'Aditi Joshi',
];

async function seed() {
  if (env.isProd && !process.argv.includes('--force-demo')) {
    console.error('Refusing to seed demo data in production without --force-demo.');
    process.exit(1);
  }

  await connectDB();

  // Clear existing data cleanly for idempotent demo seeding
  await Promise.all([
    User.deleteMany({}),
    CustomerProfile.deleteMany({}),
    DriverProfile.deleteMany({}),
    Vehicle.deleteMany({}),
    DriverDocument.deleteMany({}),
    DriverLocation.deleteMany({}),
    Ride.deleteMany({}),
    RideStatusHistory.deleteMany({}),
    Payment.deleteMany({}),
    FareSetting.deleteMany({}),
    Rating.deleteMany({}),
    Notification.deleteMany({}),
    EmergencyContact.deleteMany({}),
    SupportTicket.deleteMany({}),
    PromoCode.deleteMany({}),
    ServiceArea.deleteMany({}),
    DriverEarning.deleteMany({}),
    Payout.deleteMany({}),
    AuditLog.deleteMany({}),
    SavedLocation.deleteMany({}),
    SystemSetting.deleteMany({}),
  ]);

  // 1. Service Areas
  const areas = await ServiceArea.insertMany(
    INITIAL_GOA_SERVICE_AREAS.map((a) => ({
      name: a.name,
      district: a.district,
      center: { type: 'Point', coordinates: a.center },
      radiusKm: a.radiusKm,
      isActive: true,
      description: `PinkRide Goa auto-rickshaw zone covering ${a.name} and surrounding neighbourhoods.`,
    }))
  );
  const areaByName = new Map(areas.map((a) => [a.name, a]));

  // 2. Fare Settings
  await FareSetting.create({
    ...DEFAULT_FARE_CONFIG,
    serviceAreaId: null,
    name: 'Goa Standard Fare',
    isActive: true,
  });

  // 3. Admin Account
  const adminHash = await User.hashPassword('Admin@12345');
  const admin = await User.create({
    userCode: 'ADM-00001',
    fullName: 'Priyanka Goa Admin',
    email: 'admin@pinkridegoa.in',
    mobile: '9822000000',
    passwordHash: adminHash,
    role: ROLES.ADMIN,
    isMobileVerified: true,
  });

  // 4. Promo Codes
  await PromoCode.insertMany([
    {
      code: 'PINKGOA20',
      description: '20% off up to ₹40 on your PinkRide Goa trip (Demo Offer)',
      discountType: 'PERCENTAGE',
      discountValue: 20,
      maxDiscountAmount: 40,
      minRideFare: 50,
      validUntil: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000),
      isActive: true,
      createdBy: admin._id,
    },
    {
      code: 'WOMENPOWER',
      description: 'Flat ₹25 off on rides above ₹80',
      discountType: 'FLAT',
      discountValue: 25,
      maxDiscountAmount: 25,
      minRideFare: 80,
      validUntil: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000),
      isActive: true,
      createdBy: admin._id,
    },
  ]);

  // 5. 10 Drivers
  const driverHash = await User.hashPassword('Driver@12345');
  const drivers = [];
  for (let i = 0; i < DEMO_DRIVERS.length; i++) {
    const d = DEMO_DRIVERS[i];
    const num = i + 1;
    const areaDoc = areaByName.get(d.area) || areas[0];

    const user = await User.create({
      userCode: `DRV-100${num}`,
      fullName: d.name,
      email: `driver${num}@pinkridegoa.in`,
      mobile: `98221000${String(num).padStart(2, '0')}`,
      passwordHash: driverHash,
      role: ROLES.DRIVER,
      isMobileVerified: true,
      preferredLanguage: num % 2 === 0 ? 'kok' : 'en',
    });

    const profile = await DriverProfile.create({
      userId: user._id,
      residentialAddress: `House No. ${10 + num}, Near Main Market, ${d.area}, Goa`,
      drivingLicenceNumber: `GA072022000${100 + num}`,
      drivingLicenceExpiry: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
      verificationStatus: d.status,
      verifiedBy: d.status === DRIVER_VERIFICATION_STATUS.APPROVED ? admin._id : undefined,
      verifiedAt: d.status === DRIVER_VERIFICATION_STATUS.APPROVED ? new Date() : undefined,
      isOnline: d.online,
      isAvailable: d.online,
      serviceAreaId: areaDoc._id,
      payoutDetails: {
        upiId: `driver${num}@upi`,
        accountHolderName: d.name,
        bankName: 'Bank of India Goa',
        accountNumberLast4: `${4100 + num}`,
        ifscCode: 'BKID0001012',
      },
      totalRidesCompleted: d.status === DRIVER_VERIFICATION_STATUS.APPROVED ? 12 + num * 3 : 0,
      totalRequestsReceived: d.status === DRIVER_VERIFICATION_STATUS.APPROVED ? 15 + num * 3 : 0,
      totalRequestsAccepted: d.status === DRIVER_VERIFICATION_STATUS.APPROVED ? 14 + num * 3 : 0,
      acceptanceRate: 94,
      averageRating: Number((4.7 + (num % 3) * 0.1).toFixed(1)),
      ratingCount: 10 + num,
      totalEarnings: d.status === DRIVER_VERIFICATION_STATUS.APPROVED ? (12 + num) * 110 : 0,
      availableBalance: d.status === DRIVER_VERIFICATION_STATUS.APPROVED ? 650 + num * 40 : 0,
    });

    const vehicle = await Vehicle.create({
      driverId: user._id,
      registrationNumber: `GA07T${3000 + num}`,
      makeModel: 'Bajaj RE Compact Pink Edition',
      color: 'Pink & Violet',
      permitNumber: `GA-PERMIT-${800 + num}`,
      permitExpiry: new Date(Date.now() + 300 * 24 * 60 * 60 * 1000),
      insuranceNumber: `GA-INS-${9000 + num}`,
      insuranceExpiry: new Date(Date.now() + 240 * 24 * 60 * 60 * 1000),
    });

    const docStatus = d.status === DRIVER_VERIFICATION_STATUS.APPROVED ? 'APPROVED' : 'PENDING';
    await DriverDocument.insertMany([
      {
        driverId: user._id,
        documentType: DOCUMENT_TYPES.DRIVING_LICENCE,
        documentNumber: profile.drivingLicenceNumber,
        fileUrl: '/uploads/demo-licence.png',
        verificationStatus: docStatus,
        expiryDate: profile.drivingLicenceExpiry,
      },
      {
        driverId: user._id,
        documentType: DOCUMENT_TYPES.VEHICLE_RC,
        documentNumber: vehicle.registrationNumber,
        fileUrl: '/uploads/demo-rc.png',
        verificationStatus: docStatus,
      },
      {
        driverId: user._id,
        documentType: DOCUMENT_TYPES.VEHICLE_PERMIT,
        documentNumber: vehicle.permitNumber,
        fileUrl: '/uploads/demo-permit.png',
        verificationStatus: docStatus,
        expiryDate: vehicle.permitExpiry,
      },
      {
        driverId: user._id,
        documentType: DOCUMENT_TYPES.VEHICLE_INSURANCE,
        documentNumber: vehicle.insuranceNumber,
        fileUrl: '/uploads/demo-insurance.png',
        verificationStatus: docStatus,
        expiryDate: vehicle.insuranceExpiry,
      },
    ]);

    if (d.status === DRIVER_VERIFICATION_STATUS.APPROVED) {
      await DriverLocation.create({
        driverId: user._id,
        location: { type: 'Point', coordinates: [d.lng, d.lat] },
        heading: 45,
        speedKmh: d.online ? 18 : 0,
        isSimulated: true,
        lastUpdatedAt: new Date(),
      });
    }

    drivers.push({ user, profile, vehicle, areaDoc, coords: [d.lng, d.lat] });
  }

  // 6. 10 Customers
  const custHash = await User.hashPassword('Customer@12345');
  const customers = [];
  for (let i = 0; i < DEMO_CUSTOMERS.length; i++) {
    const num = i + 1;
    const name = DEMO_CUSTOMERS[i];
    const user = await User.create({
      userCode: `CUST-200${num}`,
      fullName: name,
      email: `customer${num}@pinkridegoa.in`,
      mobile: `98222000${String(num).padStart(2, '0')}`,
      passwordHash: custHash,
      role: ROLES.CUSTOMER,
      isMobileVerified: true,
    });

    await CustomerProfile.create({
      userId: user._id,
      defaultEmergencyContactName: 'Family Contact',
      defaultEmergencyContactPhone: `98229000${String(num).padStart(2, '0')}`,
      preferredPaymentMethod: PAYMENT_METHODS.UPI,
      totalRides: 2,
    });

    await EmergencyContact.create({
      userId: user._id,
      name: 'Family Safety Contact',
      phone: `98229000${String(num).padStart(2, '0')}`,
      relationship: 'Family',
      isPrimary: true,
    });

    await SavedLocation.create([
      {
        customerId: user._id,
        label: 'Home (Panaji)',
        category: 'HOME',
        address: 'Altinho, Panaji, Goa 403001',
        location: { type: 'Point', coordinates: [73.8225, 15.4955] },
      },
      {
        customerId: user._id,
        label: 'Work (Porvorim)',
        category: 'WORK',
        address: 'Alto Porvorim, Goa 403521',
        location: { type: 'Point', coordinates: [73.8256, 15.5356] },
      },
    ]);

    customers.push(user);
  }

  // 7. Sample Rides, Payments, Earnings, Ratings, Notifications
  for (let i = 0; i < 8; i++) {
    const cust = customers[i];
    const drv = drivers[i % 7]; // approved drivers
    const daysAgo = i % 5;
    const rideTime = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000 - 3600 * 1000);
    const isCancelled = i === 7;
    const distanceKm = 4.2 + (i % 4) * 1.3;
    const durationMin = Math.round(distanceKm * 3.1);
    const baseFare = 30;
    const distanceCharge = Math.round(distanceKm * 15);
    const timeCharge = Math.round(durationMin * 1);
    const finalFare = Math.max(50, baseFare + distanceCharge + timeCharge);
    const commission = Math.round(finalFare * 0.12);
    const driverEarning = finalFare - commission;

    const ride = await Ride.create({
      rideCode: `PRG-SEED-0${i + 1}`,
      customerId: cust._id,
      driverId: drv.user._id,
      vehicleId: drv.vehicle._id,
      serviceAreaId: drv.areaDoc._id,
      pickup: {
        type: 'Point',
        coordinates: drv.coords,
        address: `${drv.areaDoc.name} Central Stand, Goa`,
        areaName: drv.areaDoc.name,
      },
      destination: {
        type: 'Point',
        coordinates: [drv.coords[0] + 0.02, drv.coords[1] + 0.015],
        address: `Miramar / Beach Road, ${drv.areaDoc.name}, Goa`,
      },
      routeGeometry: [
        [drv.coords[1], drv.coords[0]],
        [drv.coords[1] + 0.008, drv.coords[0] + 0.01],
        [drv.coords[1] + 0.015, drv.coords[0] + 0.02],
      ],
      distanceKm,
      durationMin,
      status: isCancelled ? RIDE_STATUS.CANCELLED : RIDE_STATUS.COMPLETED,
      fareBreakdown: {
        baseFare,
        distanceCharge,
        timeCharge,
        waitingCharge: 0,
        additionalCharges: 0,
        discountAmount: 0,
        promoCode: '',
        minimumFareApplied: false,
        estimatedFare: finalFare,
        finalFare,
        platformCommissionPercent: 12,
        platformCommissionAmount: commission,
        driverEarningAmount: driverEarning,
        fareVersion: 1,
      },
      paymentMethod: i % 3 === 0 ? PAYMENT_METHODS.CASH : PAYMENT_METHODS.UPI,
      paymentStatus: isCancelled ? PAYMENT_STATUS.PENDING : PAYMENT_STATUS.PAID,
      rideOtpHash: sha256('1234'),
      rideOtpVerified: !isCancelled,
      timestamps: {
        requestedAt: rideTime,
        acceptedAt: new Date(rideTime.getTime() + 30000),
        arrivedAt: new Date(rideTime.getTime() + 180000),
        startedAt: isCancelled ? undefined : new Date(rideTime.getTime() + 240000),
        completedAt: isCancelled ? undefined : new Date(rideTime.getTime() + 900000),
        cancelledAt: isCancelled ? new Date(rideTime.getTime() + 120000) : undefined,
      },
      cancellation: isCancelled ? { cancelledBy: 'customer', reason: 'Change of plans' } : {},
      customerRated: !isCancelled,
      createdAt: rideTime,
    });

    await RideStatusHistory.create({
      rideId: ride._id,
      fromStatus: RIDE_STATUS.REQUESTED,
      toStatus: ride.status,
      changedByRole: 'system',
    });

    if (!isCancelled) {
      const payment = await Payment.create({
        paymentCode: `PAY-SEED-0${i + 1}`,
        rideId: ride._id,
        customerId: cust._id,
        driverId: drv.user._id,
        amount: finalFare,
        method: ride.paymentMethod,
        status: PAYMENT_STATUS.PAID,
        gatewayMode: ride.paymentMethod === 'CASH' ? 'cash' : 'sandbox',
        gatewayOrderId: `SEED-ORD-${i + 1}`,
        transactionId: `SEED-TXN-${1000 + i}`,
        receiptNumber: `PRG-RCPT-00${i + 1}`,
        platformCommissionAmount: commission,
        driverEarningAmount: driverEarning,
        paidAt: ride.timestamps.completedAt,
      });

      await DriverEarning.create({
        driverId: drv.user._id,
        rideId: ride._id,
        paymentId: payment._id,
        grossFare: finalFare,
        platformCommission: commission,
        netEarning: driverEarning,
        paymentMethod: ride.paymentMethod,
        settlementStatus: ride.paymentMethod === 'CASH' ? 'COLLECTED_IN_CASH' : 'AVAILABLE',
        earnedAt: ride.timestamps.completedAt,
      });

      await Rating.create({
        rideId: ride._id,
        raterId: cust._id,
        rateeId: drv.user._id,
        raterRole: 'customer',
        score: 5,
        review: 'Safe, friendly, and punctual PinkRide Goa journey!',
        tags: ['Safe Driving', 'Polite', 'Clean Auto'],
      });
    }
  }

  // Sample Payout & Support Ticket & Notifications
  await Payout.create({
    payoutCode: 'PAYOUT-SEED-01',
    driverId: drivers[0].user._id,
    amount: 450,
    method: 'UPI',
    destinationSummary: 'driver1@upi',
    status: 'PENDING',
  });

  await SupportTicket.create({
    ticketCode: 'TKT-SEED-01',
    userId: customers[0]._id,
    contactName: customers[0].fullName,
    contactEmail: customers[0].email,
    userRole: 'customer',
    category: 'FEEDBACK',
    subject: 'Love the women driver initiative in Panaji!',
    description: 'Booked an evening ride from Miramar to Panaji Bus Stand. Felt completely safe.',
    status: 'OPEN',
  });

  await Notification.insertMany([
    {
      userId: customers[0]._id,
      type: 'PROMO',
      title: 'Welcome to PinkRide Goa!',
      message: 'Use demo promo code PINKGOA20 for 20% off your first ride across Goa.',
    },
    {
      userId: drivers[0].user._id,
      type: 'DRIVER_VERIFICATION',
      title: 'Verified Woman Driver Partner',
      message: 'Your documents are verified. Toggle Online whenever you are ready to accept rides.',
    },
  ]);

  await SystemSetting.create({
    key: 'landing_content',
    value: {
      heroHeadline: 'Safe Rides Across Goa, Driven by Empowered Women.',
      heroSubtext:
        'Book verified women auto-rickshaw drivers across Panaji, Mapusa, Margao, Calangute, and 11+ Goa hubs with live tracking and SOS protection.',
    },
    description: 'Editable landing page hero content',
    updatedBy: admin._id,
  });

  console.log('PinkRide Goa demo seed complete!');
  console.log('Admin:    admin@pinkridegoa.in / Admin@12345');
  console.log('Driver:   driver1@pinkridegoa.in / Driver@12345 (Panaji, Approved & Online)');
  console.log('Customer: customer1@pinkridegoa.in / Customer@12345');

  await disconnectDB();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
