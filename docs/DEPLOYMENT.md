# PinkRide Goa — Deployment, Backup & Cloud Run Guide

## 1. Docker Compose (Local Production-Like Stack)

```bash
docker compose up --build -d
```

- Frontend (Nginx + React build): `http://localhost:8080`
- Backend API & Socket.IO: `http://localhost:5000`
- Swagger API Docs: `http://localhost:5000/api/docs`
- Health Check: `GET http://localhost:5000/api/public/health`

## 2. Environment Variables (Production)

Configure secrets in `.env` or Cloud Run secret manager:
- `NODE_ENV=production`
- `DEMO_MODE=false`
- `ENABLE_GPS_SIMULATION=false`
- `PAYMENT_MODE=live` (with real gateway keys & signed webhook secret)
- `MONGODB_URI` (MongoDB Atlas connection string)
- `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` (strong random 64+ char secrets)
- `CORS_ORIGINS` (your HTTPS frontend origin)

## 3. Google Cloud Run Deployment

1. **Database**: Provision **MongoDB Atlas** in `asia-south1` (Mumbai) for low latency to Goa, India.
2. **Real-Time Socket.IO Scaling**: When running multiple Cloud Run instances, enable session affinity (`--session-affinity`) and attach a **Memorystore Redis** `@socket.io/redis-adapter` so Socket.IO rooms broadcast across instances.
3. **Background Jobs**: Use Cloud Scheduler or a dedicated worker service for scheduled ride dispatch and document-expiry reminders.
4. **HTTPS**: Cloud Run provisions managed TLS/HTTPS certificates automatically for custom domains.
5. **Deploy Backend**:
   ```bash
   gcloud run deploy pinkride-backend --source ./backend --region asia-south1 --allow-unauthenticated --session-affinity
   ```
6. **Deploy Frontend**:
   ```bash
   gcloud run deploy pinkride-frontend --source ./frontend --region asia-south1 --allow-unauthenticated
   ```

## 4. Database Backup & Restore

- **Backup**:
  ```bash
  mongodump --uri="$MONGODB_URI" --out="./backups/$(date +%Y%m%d)"
  ```
- **Restore**:
  ```bash
  mongorestore --uri="$MONGODB_URI" ./backups/20261214
  ```
- In MongoDB Atlas, enable Continuous Cloud Backups with Point-in-Time Recovery.

## 5. Logging & Monitoring

- Backend exposes `/api/public/health` for uptime checks.
- Morgan HTTP logs and structured error responses feed directly into Google Cloud Logging.
