import { asyncHandler } from '../utils/asyncHandler.js';
import * as authService from '../services/authService.js';
import { User } from '../models/User.js';
import { DriverProfile } from '../models/DriverProfile.js';
import { CustomerProfile } from '../models/CustomerProfile.js';

export const registerCustomer = asyncHandler(async (req, res) => {
  const result = await authService.registerCustomer(req.body);
  res.status(201).json({ success: true, data: result });
});

export const registerDriver = asyncHandler(async (req, res) => {
  const result = await authService.registerDriver(req.body, req.files || {});
  res.status(201).json({ success: true, data: result });
});

export const login = asyncHandler(async (req, res) => {
  const result = await authService.loginUser(req.body);
  res.json({ success: true, data: result });
});

export const refresh = asyncHandler(async (req, res) => {
  const result = await authService.refreshSession(req.body.refreshToken);
  res.json({ success: true, data: result });
});

export const logout = asyncHandler(async (req, res) => {
  await authService.logoutUser(req.user._id);
  res.json({ success: true, message: 'Logged out successfully' });
});

export const sendOtp = asyncHandler(async (req, res) => {
  const result = await authService.sendMobileVerificationOtp(req.user._id);
  res.json({ success: true, data: result });
});

export const verifyOtp = asyncHandler(async (req, res) => {
  const result = await authService.verifyMobileOtp(req.user._id, req.body.otp);
  res.json({ success: true, data: result });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const result = await authService.requestPasswordReset(req.body.identifier);
  res.json({ success: true, data: result });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const result = await authService.resetPassword(req.body);
  res.json({ success: true, data: result });
});

export const me = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  let profile = null;
  if (user.role === 'driver') {
    profile = await DriverProfile.findOne({ userId: user._id });
  } else if (user.role === 'customer') {
    profile = await CustomerProfile.findOne({ userId: user._id });
  }
  res.json({ success: true, data: { user, profile } });
});
