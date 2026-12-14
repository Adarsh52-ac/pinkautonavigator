import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { env } from '../config/env.js';
import { ACCOUNT_STATUS, DOCUMENT_TYPES, DRIVER_VERIFICATION_STATUS, ROLES } from '../config/constants.js';
import { User } from '../models/User.js';
import { CustomerProfile } from '../models/CustomerProfile.js';
import { DriverProfile } from '../models/DriverProfile.js';
import { Vehicle } from '../models/Vehicle.js';
import { DriverDocument } from '../models/DriverDocument.js';
import { EmergencyContact } from '../models/EmergencyContact.js';
import { createNotification } from './notificationService.js';
import { sendSms } from './smsService.js';
import { logAudit } from './auditService.js';
import { ApiError } from '../utils/ApiError.js';
import { generateSecureToken, sha256 } from '../utils/crypto.js';
import { generateNumericOtp } from '../utils/otp.js';

function signAccessToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      userCode: user.userCode,
    },
    env.jwtAccessSecret,
    { expiresIn: env.jwtAccessExpiresIn }
  );
}

function signRefreshToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      tokenType: 'refresh',
      jti: uuidv4(),
    },
    env.jwtRefreshSecret,
    { expiresIn: env.jwtRefreshExpiresIn }
  );
}

export async function issueTokens(user) {
  const accessToken = signAccessToken(user);
  const refreshToken = signRefreshToken(user);
  user.refreshTokenHash = sha256(refreshToken);
  user.lastLoginAt = new Date();
  await user.save();
  return { accessToken, refreshToken };
}

export async function registerCustomer(payload) {
  const email = payload.email.trim().toLowerCase();
  const mobile = payload.mobile.trim();

  const existing = await User.findOne({ $or: [{ email }, { mobile }] });
  if (existing) {
    throw new ApiError(409, 'An account with this email or mobile number already exists');
  }

  const passwordHash = await User.hashPassword(payload.password);
  const otp = generateNumericOtp(6);

  const user = await User.create({
    userCode: `CUST-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`,
    fullName: payload.fullName.trim(),
    email,
    mobile,
    passwordHash,
    role: ROLES.CUSTOMER,
    profilePictureUrl: payload.profilePictureUrl || '',
    preferredLanguage: payload.preferredLanguage || 'en',
    mobileOtpHash: sha256(otp),
    mobileOtpExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
    isMobileVerified: false,
  });

  await CustomerProfile.create({
    userId: user._id,
    defaultEmergencyContactName: payload.emergencyContactName || '',
    defaultEmergencyContactPhone: payload.emergencyContactPhone || '',
  });

  if (payload.emergencyContactName && payload.emergencyContactPhone) {
    await EmergencyContact.create({
      userId: user._id,
      name: payload.emergencyContactName.trim(),
      phone: payload.emergencyContactPhone.trim(),
      relationship: 'Emergency Contact',
      isPrimary: true,
    });
  }

  await sendSms({
    to: mobile,
    message: `Welcome to PinkRide Goa! Your verification OTP is ${otp}. Valid for 10 minutes.`,
  });

  await createNotification({
    userId: user._id,
    type: 'REGISTRATION',
    title: 'Welcome to PinkRide Goa!',
    message: 'Your passenger account has been created. Enjoy safe rides across Goa.',
  });

  const tokens = await issueTokens(user);
  return {
    user: user.toJSON(),
    ...tokens,
    ...(env.nodeEnv !== 'production' ? { devOtp: otp } : {}),
  };
}

export async function registerDriver(payload, files = {}) {
  const email = payload.email.trim().toLowerCase();
  const mobile = payload.mobile.trim();
  const regNumber = payload.vehicleRegistrationNumber.trim().toUpperCase();

  const existingUser = await User.findOne({ $or: [{ email }, { mobile }] });
  if (existingUser) {
    throw new ApiError(409, 'An account with this email or mobile number already exists');
  }
  const existingVehicle = await Vehicle.findOne({ registrationNumber: regNumber });
  if (existingVehicle) {
    throw new ApiError(409, 'A vehicle with this registration number is already registered');
  }

  const passwordHash = await User.hashPassword(payload.password);
  const otp = generateNumericOtp(6);

  const profilePhotoFile = files.profilePhoto?.[0];
  const profilePictureUrl = profilePhotoFile
    ? `/uploads/${profilePhotoFile.filename}`
    : payload.profilePictureUrl || '';

  const user = await User.create({
    userCode: `DRV-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`,
    fullName: payload.fullName.trim(),
    email,
    mobile,
    passwordHash,
    role: ROLES.DRIVER,
    profilePictureUrl,
    preferredLanguage: payload.preferredLanguage || 'en',
    mobileOtpHash: sha256(otp),
    mobileOtpExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
    isMobileVerified: false,
  });

  const driverProfile = await DriverProfile.create({
    userId: user._id,
    residentialAddress: payload.residentialAddress.trim(),
    drivingLicenceNumber: payload.drivingLicenceNumber.trim().toUpperCase(),
    drivingLicenceExpiry: new Date(payload.drivingLicenceExpiry),
    verificationStatus: DRIVER_VERIFICATION_STATUS.PENDING,
    serviceAreaId: payload.serviceAreaId || undefined,
    payoutDetails: {
      upiId: payload.upiId || '',
      accountHolderName: payload.accountHolderName || payload.fullName.trim(),
      bankName: payload.bankName || '',
      accountNumberLast4: payload.accountNumber ? payload.accountNumber.slice(-4) : '',
      ifscCode: payload.ifscCode || '',
    },
  });

  const vehiclePhotoFile = files.vehiclePhoto?.[0];
  const vehicle = await Vehicle.create({
    driverId: user._id,
    registrationNumber: regNumber,
    makeModel: payload.vehicleMakeModel || 'Bajaj RE Compact',
    color: payload.vehicleColor || 'Pink & Violet',
    permitNumber: payload.permitNumber.trim().toUpperCase(),
    permitExpiry: new Date(payload.permitExpiry),
    insuranceNumber: payload.insuranceNumber.trim().toUpperCase(),
    insuranceExpiry: new Date(payload.insuranceExpiry),
    vehiclePhotoUrl: vehiclePhotoFile ? `/uploads/${vehiclePhotoFile.filename}` : payload.vehiclePhotoUrl || '',
  });

  const docEntries = [
    {
      type: DOCUMENT_TYPES.DRIVING_LICENCE,
      file: files.drivingLicenceDoc?.[0],
      url: payload.drivingLicenceDocUrl,
      number: payload.drivingLicenceNumber,
      expiry: payload.drivingLicenceExpiry,
    },
    {
      type: DOCUMENT_TYPES.VEHICLE_RC,
      file: files.vehicleRcDoc?.[0],
      url: payload.vehicleRcDocUrl,
      number: regNumber,
      expiry: null,
    },
    {
      type: DOCUMENT_TYPES.VEHICLE_PERMIT,
      file: files.vehiclePermitDoc?.[0],
      url: payload.vehiclePermitDocUrl,
      number: payload.permitNumber,
      expiry: payload.permitExpiry,
    },
    {
      type: DOCUMENT_TYPES.VEHICLE_INSURANCE,
      file: files.vehicleInsuranceDoc?.[0],
      url: payload.vehicleInsuranceDocUrl,
      number: payload.insuranceNumber,
      expiry: payload.insuranceExpiry,
    },
  ];

  for (const d of docEntries) {
    const fileUrl = d.file ? `/uploads/${d.file.filename}` : d.url;
    if (fileUrl) {
      await DriverDocument.create({
        driverId: user._id,
        documentType: d.type,
        documentNumber: d.number || '',
        fileUrl,
        mimeType: d.file?.mimetype || 'application/pdf',
        expiryDate: d.expiry ? new Date(d.expiry) : undefined,
        verificationStatus: 'PENDING',
      });
    }
  }

  await sendSms({
    to: mobile,
    message: `PinkRide Goa Driver Application received! Verification OTP: ${otp}.`,
  });

  await createNotification({
    userId: user._id,
    type: 'DRIVER_APPLICATION',
    title: 'Driver Application Submitted',
    message: 'Thank you for applying to PinkRide Goa. Your documents are pending admin verification.',
  });

  const admins = await User.find({ role: ROLES.ADMIN, accountStatus: ACCOUNT_STATUS.ACTIVE }).select('_id');
  for (const admin of admins) {
    await createNotification({
      userId: admin._id,
      type: 'DRIVER_APPLICATION',
      title: 'New Driver Application',
      message: `${user.fullName} (${regNumber}) submitted a driver verification application.`,
      data: { driverId: user._id },
    });
  }

  const tokens = await issueTokens(user);
  return {
    user: user.toJSON(),
    driverProfile,
    vehicle,
    ...tokens,
    ...(env.nodeEnv !== 'production' ? { devOtp: otp } : {}),
  };
}

export async function loginUser({ identifier, password }) {
  const cleanId = identifier.trim();
  const query = cleanId.includes('@')
    ? { email: cleanId.toLowerCase() }
    : { mobile: cleanId };

  const user = await User.findOne(query).select('+passwordHash');
  if (!user) {
    throw new ApiError(401, 'Invalid credentials');
  }
  if (user.accountStatus === ACCOUNT_STATUS.SUSPENDED) {
    throw new ApiError(403, `Account suspended: ${user.suspensionReason || 'Contact PinkRide Goa support'}`);
  }
  if (user.accountStatus === ACCOUNT_STATUS.DELETED) {
    throw new ApiError(403, 'Account is deactivated');
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid credentials');
  }

  const tokens = await issueTokens(user);
  let extra = {};
  if (user.role === ROLES.DRIVER) {
    extra.driverProfile = await DriverProfile.findOne({ userId: user._id });
  } else if (user.role === ROLES.CUSTOMER) {
    extra.customerProfile = await CustomerProfile.findOne({ userId: user._id });
  }

  await logAudit({
    actorId: user._id,
    actorRole: user.role,
    action: 'USER_LOGIN',
    targetModel: 'User',
    targetId: user._id,
  });

  return {
    user: user.toJSON(),
    ...extra,
    ...tokens,
  };
}

export async function refreshSession(refreshToken) {
  if (!refreshToken) {
    throw new ApiError(401, 'Refresh token is required');
  }

  let decoded;
  try {
    decoded = jwt.verify(refreshToken, env.jwtRefreshSecret);
  } catch {
    throw new ApiError(401, 'Refresh token expired or invalid');
  }

  const user = await User.findById(decoded.sub).select('+refreshTokenHash');
  if (!user || user.refreshTokenHash !== sha256(refreshToken)) {
    throw new ApiError(401, 'Refresh token is revoked or invalid');
  }
  if (user.accountStatus !== ACCOUNT_STATUS.ACTIVE) {
    throw new ApiError(403, 'Account is not active');
  }

  const tokens = await issueTokens(user);
  return { user: user.toJSON(), ...tokens };
}

export async function logoutUser(userId) {
  await User.findByIdAndUpdate(userId, { $unset: { refreshTokenHash: 1 } });
}

export async function sendMobileVerificationOtp(userId) {
  const user = await User.findById(userId);
  if (!user) throw new ApiError(404, 'User not found');
  const otp = generateNumericOtp(6);
  user.mobileOtpHash = sha256(otp);
  user.mobileOtpExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
  await user.save();

  await sendSms({
    to: user.mobile,
    message: `PinkRide Goa OTP: ${otp}. Expires in 10 minutes.`,
  });

  return {
    sent: true,
    ...(env.nodeEnv !== 'production' ? { devOtp: otp } : {}),
  };
}

export async function verifyMobileOtp(userId, otp) {
  const user = await User.findById(userId).select('+mobileOtpHash +mobileOtpExpiresAt');
  if (!user) throw new ApiError(404, 'User not found');
  if (!user.mobileOtpHash || !user.mobileOtpExpiresAt || user.mobileOtpExpiresAt < new Date()) {
    throw new ApiError(400, 'OTP expired. Please request a new OTP.');
  }
  if (user.mobileOtpHash !== sha256(otp.trim())) {
    throw new ApiError(400, 'Invalid OTP code');
  }

  user.isMobileVerified = true;
  user.mobileOtpHash = undefined;
  user.mobileOtpExpiresAt = undefined;
  await user.save();

  return { verified: true, user: user.toJSON() };
}

export async function requestPasswordReset(identifier) {
  const cleanId = identifier.trim();
  const user = await User.findOne(
    cleanId.includes('@') ? { email: cleanId.toLowerCase() } : { mobile: cleanId }
  );
  if (!user) {
    return { requested: true };
  }

  const resetToken = generateSecureToken(24);
  user.passwordResetTokenHash = sha256(resetToken);
  user.passwordResetExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
  await user.save();

  await sendSms({
    to: user.mobile,
    message: `PinkRide Goa password reset code: ${resetToken.slice(0, 12)}...`,
  });

  return {
    requested: true,
    ...(env.nodeEnv !== 'production' ? { devResetToken: resetToken } : {}),
  };
}

export async function resetPassword({ token, newPassword }) {
  const user = await User.findOne({
    passwordResetTokenHash: sha256(token.trim()),
    passwordResetExpiresAt: { $gt: new Date() },
  }).select('+passwordHash');

  if (!user) {
    throw new ApiError(400, 'Password reset token is invalid or expired');
  }

  user.passwordHash = await User.hashPassword(newPassword);
  user.passwordResetTokenHash = undefined;
  user.passwordResetExpiresAt = undefined;
  user.refreshTokenHash = undefined;
  await user.save();

  await logAudit({
    actorId: user._id,
    actorRole: user.role,
    action: 'PASSWORD_RESET',
    targetModel: 'User',
    targetId: user._id,
  });

  return { reset: true };
}
