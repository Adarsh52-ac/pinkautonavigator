export const ROLES = {
  ADMIN: 'admin',
  DRIVER: 'driver',
  CUSTOMER: 'customer',
};

export const ACCOUNT_STATUS = {
  ACTIVE: 'active',
  SUSPENDED: 'suspended',
  DELETED: 'deleted',
};

export const DRIVER_VERIFICATION_STATUS = {
  PENDING: 'PENDING_VERIFICATION',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  SUSPENDED: 'SUSPENDED',
};

export const RIDE_STATUS = {
  REQUESTED: 'REQUESTED',
  SEARCHING_DRIVER: 'SEARCHING_DRIVER',
  DRIVER_ASSIGNED: 'DRIVER_ASSIGNED',
  DRIVER_ARRIVING: 'DRIVER_ARRIVING',
  DRIVER_ARRIVED: 'DRIVER_ARRIVED',
  IN_PROGRESS: 'IN_PROGRESS',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
  NO_DRIVER_FOUND: 'NO_DRIVER_FOUND',
};

export const VALID_RIDE_TRANSITIONS = {
  [RIDE_STATUS.REQUESTED]: [RIDE_STATUS.SEARCHING_DRIVER, RIDE_STATUS.CANCELLED, RIDE_STATUS.NO_DRIVER_FOUND],
  [RIDE_STATUS.SEARCHING_DRIVER]: [RIDE_STATUS.DRIVER_ASSIGNED, RIDE_STATUS.CANCELLED, RIDE_STATUS.NO_DRIVER_FOUND],
  [RIDE_STATUS.DRIVER_ASSIGNED]: [RIDE_STATUS.DRIVER_ARRIVING, RIDE_STATUS.DRIVER_ARRIVED, RIDE_STATUS.CANCELLED],
  [RIDE_STATUS.DRIVER_ARRIVING]: [RIDE_STATUS.DRIVER_ARRIVED, RIDE_STATUS.CANCELLED],
  [RIDE_STATUS.DRIVER_ARRIVED]: [RIDE_STATUS.IN_PROGRESS, RIDE_STATUS.CANCELLED],
  [RIDE_STATUS.IN_PROGRESS]: [RIDE_STATUS.COMPLETED, RIDE_STATUS.CANCELLED],
  [RIDE_STATUS.COMPLETED]: [],
  [RIDE_STATUS.CANCELLED]: [],
  [RIDE_STATUS.NO_DRIVER_FOUND]: [RIDE_STATUS.SEARCHING_DRIVER, RIDE_STATUS.CANCELLED],
};

export const ACTIVE_RIDE_STATUSES = [
  RIDE_STATUS.REQUESTED,
  RIDE_STATUS.SEARCHING_DRIVER,
  RIDE_STATUS.DRIVER_ASSIGNED,
  RIDE_STATUS.DRIVER_ARRIVING,
  RIDE_STATUS.DRIVER_ARRIVED,
  RIDE_STATUS.IN_PROGRESS,
];

export const PAYMENT_METHODS = {
  CASH: 'CASH',
  UPI: 'UPI',
  ONLINE: 'ONLINE',
};

export const PAYMENT_STATUS = {
  PENDING: 'PENDING',
  PAID: 'PAID',
  FAILED: 'FAILED',
  REFUNDED: 'REFUNDED',
};

export const DOCUMENT_TYPES = {
  DRIVING_LICENCE: 'DRIVING_LICENCE',
  VEHICLE_RC: 'VEHICLE_RC',
  VEHICLE_PERMIT: 'VEHICLE_PERMIT',
  VEHICLE_INSURANCE: 'VEHICLE_INSURANCE',
  PROFILE_PHOTO: 'PROFILE_PHOTO',
  VEHICLE_PHOTO: 'VEHICLE_PHOTO',
};

export const INITIAL_GOA_SERVICE_AREAS = [
  { name: 'Panaji', district: 'North Goa', center: [73.8278, 15.4909], radiusKm: 12 },
  { name: 'Mapusa', district: 'North Goa', center: [73.8131, 15.5915], radiusKm: 10 },
  { name: 'Margao', district: 'South Goa', center: [73.9581, 15.2832], radiusKm: 12 },
  { name: 'Vasco da Gama', district: 'South Goa', center: [73.8113, 15.3982], radiusKm: 11 },
  { name: 'Porvorim', district: 'North Goa', center: [73.8256, 15.5419], radiusKm: 8 },
  { name: 'Moira', district: 'North Goa', center: [73.8384, 15.5955], radiusKm: 7 },
  { name: 'Calangute', district: 'North Goa', center: [73.7634, 15.5440], radiusKm: 9 },
  { name: 'Candolim', district: 'North Goa', center: [73.7647, 15.5181], radiusKm: 8 },
  { name: 'Bicholim', district: 'North Goa', center: [73.9499, 15.5974], radiusKm: 10 },
  { name: 'Ponda', district: 'North Goa', center: [74.0124, 15.4024], radiusKm: 11 },
  { name: 'Pernem', district: 'North Goa', center: [73.7973, 15.7219], radiusKm: 12 },
];

export const DEFAULT_FARE_CONFIG = {
  baseFare: 30,
  perKmRate: 15,
  perMinRate: 1,
  minimumFare: 50,
  waitingChargePerMin: 2,
  cancellationFee: 25,
  platformCommissionPercent: 12,
  version: 1,
};
