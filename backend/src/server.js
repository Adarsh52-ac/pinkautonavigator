import http from 'http';
import { DEFAULT_FARE_CONFIG, INITIAL_GOA_SERVICE_AREAS } from './config/constants.js';
import { connectDB } from './config/db.js';
import { env } from './config/env.js';
import { startBackgroundJobs, stopBackgroundJobs } from './jobs/index.js';
import { FareSetting } from './models/FareSetting.js';
import { ServiceArea } from './models/ServiceArea.js';
import { clearAllMatchingTimers } from './services/matchingService.js';
import { initSocketServer } from './sockets/index.js';
import { createApp } from './app.js';

async function ensureBootstrapConfig() {
  const areaCount = await ServiceArea.countDocuments();
  if (areaCount === 0) {
    await ServiceArea.insertMany(
      INITIAL_GOA_SERVICE_AREAS.map((a) => ({
        name: a.name,
        district: a.district,
        center: { type: 'Point', coordinates: a.center },
        radiusKm: a.radiusKm,
        isActive: true,
        description: `PinkRide Goa service zone in ${a.name}`,
      }))
    );
  }

  const fareCount = await FareSetting.countDocuments({ serviceAreaId: null, isActive: true });
  if (fareCount === 0) {
    await FareSetting.create({
      ...DEFAULT_FARE_CONFIG,
      serviceAreaId: null,
      name: 'Goa Standard Fare',
      isActive: true,
    });
  }
}

async function start() {
  await connectDB();
  await ensureBootstrapConfig();

  const app = createApp();
  const httpServer = http.createServer(app);
  initSocketServer(httpServer);
  startBackgroundJobs();

  httpServer.listen(env.port, () => {
    console.log(`PinkRide Goa API running on port ${env.port} (${env.nodeEnv}, TZ=${env.tz})`);
    console.log(`Swagger Docs: http://localhost:${env.port}/api-docs`);
  });

  const shutdown = () => {
    clearAllMatchingTimers();
    stopBackgroundJobs();
    httpServer.close(() => process.exit(0));
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((err) => {
  console.error('Failed to start PinkRide Goa server:', err);
  process.exit(1);
});
