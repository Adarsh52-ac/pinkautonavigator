# PinkRide Goa — Full-Stack Women Auto-Rickshaw Booking Platform

**Tagline:** *Safe Rides. Empowered Women.*  
**Location:** Goa, India | **Currency:** INR (₹) | **Timezone:** `Asia/Kolkata`

PinkRide Goa is a full-stack, PWA-enabled ride-booking platform connecting passengers in Goa with verified women auto-rickshaw drivers.

## Tech Stack

- **Frontend:** React 18, Vite, Tailwind CSS, React Router, Axios, Lucide Icons, Recharts, Leaflet.js (OpenStreetMap), Socket.IO Client
- **Backend:** Node.js, Express.js, Socket.IO, JWT (access + refresh tokens), bcryptjs, express-validator, Helmet, CORS, Rate Limiting, Swagger/OpenAPI
- **Database:** MongoDB + Mongoose ODM with `2dsphere` geospatial indexes

## Project Structure

```text
pinkride-goa/
├── backend/
│   ├── src/ (config, controllers, models, routes, middleware, services, sockets, validators, jobs, utils)
│   ├── scripts/ (seed.js, createAdmin.js)
│   ├── tests/ (platform.test.js)
│   └── Dockerfile
├── frontend/
│   ├── public/ (manifest.webmanifest, sw.js, pinkride-icon.svg)
│   ├── src/ (components, pages, layouts, services, context, routes, locales, utils, test)
│   ├── nginx.conf
│   └── Dockerfile
├── docs/
│   ├── DATABASE_ARCHITECTURE.md
│   └── DEPLOYMENT.md
├── docker-compose.yml
└── .env.example
```

## Quick Start (Local Development)

### 1. Backend Setup
```bash
cd backend
npm install
cp ../.env.example .env
# Ensure MongoDB is running locally or set MONGODB_URI in backend/.env
npm run seed
npm run dev
```
- Backend API: `http://localhost:5000`
- Swagger OpenAPI Docs: `http://localhost:5000/api/docs`

### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
- Frontend App: `http://localhost:5173`

## Development Login Credentials (Demo Mode Only)

> **Note:** Demo credentials are created by `npm run seed` and only displayed when `DEMO_MODE=true`. Never enable `DEMO_MODE=true` in production.

- **Admin:** `admin@pinkridegoa.in` / `Admin@PinkRide2025!`
- **Customer:** `customer1@pinkridegoa.in` / `Customer@123` (through `customer10@pinkridegoa.in`)
- **Driver:** `driver1@pinkridegoa.in` / `Driver@123` (through `driver10@pinkridegoa.in`)

## Running Tests

- **Backend API & Socket.IO Integration Tests:**
  ```bash
  cd backend
  npm test
  ```
- **Frontend Unit & Routing Tests:**
  ```bash
  cd frontend
  npm test
  ```
- **Frontend Production Build:**
  ```bash
  cd frontend
  npm run build
  ```
