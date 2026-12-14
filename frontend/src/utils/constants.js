export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
export const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

export const GOA_CENTER = [15.4909, 73.8278];

export const GOA_QUICK_SPOTS = [
  { name: 'Panaji KTC Bus Stand', address: 'Patto, Panaji, Goa', lat: 15.4932, lng: 73.8336 },
  { name: 'Miramar Beach', address: 'Miramar, Panaji, Goa', lat: 15.4822, lng: 73.8075 },
  { name: 'Mapusa Market', address: 'Mapusa, Goa', lat: 15.5915, lng: 73.8131 },
  { name: 'Margao Railway Station', address: 'Madgaon, Goa', lat: 15.2693, lng: 73.9693 },
  { name: 'Calangute Beach', address: 'Calangute, Goa', lat: 15.544, lng: 73.7554 },
  { name: 'Candolim Main Road', address: 'Candolim, Goa', lat: 15.5181, lng: 73.7647 },
  { name: 'Porvorim Mall de Goa', address: 'Alto Porvorim, Goa', lat: 15.5356, lng: 73.8256 },
  { name: 'Vasco da Gama Station', address: 'Vasco da Gama, Goa', lat: 15.3982, lng: 73.8113 },
  { name: 'Ponda Bus Stand', address: 'Ponda, Goa', lat: 15.4024, lng: 74.0124 },
];

export const RIDE_STATUS_LABELS = {
  REQUESTED: 'Requested',
  SEARCHING_DRIVER: 'Searching Nearby Women Drivers',
  DRIVER_ASSIGNED: 'Driver Assigned',
  DRIVER_ARRIVING: 'Driver En Route to Pickup',
  DRIVER_ARRIVED: 'Driver Arrived at Pickup',
  IN_PROGRESS: 'Ride In Progress',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  NO_DRIVER_FOUND: 'No Driver Found Nearby',
};
