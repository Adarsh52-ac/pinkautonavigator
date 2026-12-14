import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ACCOUNT_STATUS, ROLES } from '../config/constants.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const authenticate = asyncHandler(async (req, _res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new ApiError(401, 'Authentication required');
  }
  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new ApiError(401, 'Authentication token missing');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtAccessSecret);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new ApiError(401, 'Session expired. Please refresh or log in again.');
    }
    throw new ApiError(401, 'Invalid authentication token');
  }

  const user = await User.findById(decoded.sub);
  if (!user) {
    throw new ApiError(401, 'User account not found');
  }
  if (user.accountStatus === ACCOUNT_STATUS.SUSPENDED) {
    throw new ApiError(403, `Account suspended: ${user.suspensionReason || 'Contact support'}`);
  }
  if (user.accountStatus === ACCOUNT_STATUS.DELETED) {
    throw new ApiError(403, 'Account is deactivated');
  }

  req.user = user;
  next();
});

export const authorizeRoles = (...allowedRoles) => (req, _res, next) => {
  if (!req.user) {
    return next(new ApiError(401, 'Authentication required'));
  }
  if (!allowedRoles.includes(req.user.role)) {
    return next(new ApiError(403, 'You do not have permission to perform this action'));
  }
  return next();
};

export const preventRoleManipulation = (req, _res, next) => {
  if (req.body && Object.prototype.hasOwnProperty.call(req.body, 'role')) {
    return next(new ApiError(403, 'Role modification is strictly prohibited'));
  }
  if (req.body && Object.prototype.hasOwnProperty.call(req.body, 'verificationStatus') && req.user?.role !== ROLES.ADMIN) {
    return next(new ApiError(403, 'Verification status cannot be modified directly'));
  }
  return next();
};
