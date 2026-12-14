import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const isProd = process.env.NODE_ENV === 'production';

export const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd,
  port: parseInt(process.env.PORT || '5000', 10),
  tz: process.env.TZ || 'Asia/Kolkata',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173,http://localhost:4173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/pinkride_goa',
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || 'dev_access_secret_change_me',
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || 'dev_refresh_secret_change_me',
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  adminSetupSecret: process.env.ADMIN_SETUP_SECRET || '',
  // Never enable demo credentials automatically in production
  demoMode: !isProd && process.env.DEMO_MODE === 'true',
  enableGpsSimulation: !isProd && process.env.ENABLE_GPS_SIMULATION !== 'false',
  smsProvider: process.env.SMS_PROVIDER || 'console',
  emailProvider: process.env.EMAIL_PROVIDER || 'console',
  storageProvider: process.env.STORAGE_PROVIDER || 'local',
  uploadDir: process.env.UPLOAD_DIR || 'uploads',
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },
  paymentMode: isProd && process.env.PAYMENT_MODE === 'sandbox' ? 'razorpay' : (process.env.PAYMENT_MODE || 'sandbox'),
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || '',
    keySecret: process.env.RAZORPAY_KEY_SECRET || '',
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  },
  geocoderProvider: process.env.GEOCODER_PROVIDER || 'nominatim',
  nominatimUrl: process.env.NOMINATIM_URL || 'https://nominatim.openstreetmap.org',
  routingProvider: process.env.ROUTING_PROVIDER || 'osrm',
  osrmUrl: process.env.OSRM_URL || 'https://router.project-osrm.org',
  emergencyHelplineNumber: process.env.EMERGENCY_HELPLINE_NUMBER || '112',
  sosWebhookUrl: process.env.SOS_WEBHOOK_URL || '',
  matchRadiiKm: (process.env.MATCH_RADII_KM || '3,5,10')
    .split(',')
    .map((n) => Number(n.trim()))
    .filter((n) => !Number.isNaN(n) && n > 0),
  driverResponseWindowSec: parseInt(process.env.DRIVER_RESPONSE_WINDOW_SEC || '30', 10),
  locationFreshnessSec: parseInt(process.env.LOCATION_FRESHNESS_SEC || '120', 10),
};
