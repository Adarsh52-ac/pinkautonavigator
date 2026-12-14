import { env } from '../config/env.js';
import { ServiceArea } from '../models/ServiceArea.js';

export const GOA_LANDMARKS = [
  { name: 'Panaji Bus Stand (KTC)', address: 'Patto, Panaji, Goa 403001', lat: 15.4932, lng: 73.8336, area: 'Panaji' },
  { name: 'Miramar Beach', address: 'Miramar, Panaji, Goa 403001', lat: 15.4822, lng: 73.8075, area: 'Panaji' },
  { name: 'Dona Paula Jetty', address: 'Dona Paula, Panaji, Goa 403004', lat: 15.4534, lng: 73.8027, area: 'Panaji' },
  { name: 'Mapusa Municipal Market', address: 'Mapusa, Goa 403507', lat: 15.5915, lng: 73.8131, area: 'Mapusa' },
  { name: 'Margao Railway Station', address: 'Madgaon, Goa 403601', lat: 15.2693, lng: 73.9693, area: 'Margao' },
  { name: 'Margao Municipal Garden', address: 'Margao, Goa 403601', lat: 15.2832, lng: 73.9581, area: 'Margao' },
  { name: 'Vasco da Gama Railway Station', address: 'Vasco da Gama, Goa 403802', lat: 15.3982, lng: 73.8113, area: 'Vasco da Gama' },
  { name: 'Goa International Airport (Dabolim)', address: 'Dabolim, Goa 403801', lat: 15.3808, lng: 73.8314, area: 'Vasco da Gama' },
  { name: 'Porvorim Mall de Goa', address: 'Alto Porvorim, Goa 403521', lat: 15.5356, lng: 73.8256, area: 'Porvorim' },
  { name: 'Moira Village Church', address: 'Moira, Bardez, Goa 403507', lat: 15.5955, lng: 73.8384, area: 'Moira' },
  { name: 'Calangute Beach', address: 'Calangute, Goa 403516', lat: 15.544, lng: 73.7554, area: 'Calangute' },
  { name: 'Baga Beach Circle', address: 'Baga, Calangute, Goa 403516', lat: 15.5553, lng: 73.7517, area: 'Calangute' },
  { name: 'Candolim Main Road', address: 'Candolim, Goa 403515', lat: 15.5181, lng: 73.7647, area: 'Candolim' },
  { name: 'Fort Aguada', address: 'Candolim, Goa 403515', lat: 15.4924, lng: 73.7736, area: 'Candolim' },
  { name: 'Bicholim Market', address: 'Bicholim, Goa 403504', lat: 15.5974, lng: 73.9499, area: 'Bicholim' },
  { name: 'Ponda Bus Stand', address: 'Ponda, Goa 403401', lat: 15.4024, lng: 74.0124, area: 'Ponda' },
  { name: 'Pernem Railway Station', address: 'Pernem, Goa 403512', lat: 15.7219, lng: 73.7973, area: 'Pernem' },
];

export function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export async function findMatchingServiceArea(lng, lat) {
  const activeAreas = await ServiceArea.find({ isActive: true });
  let closest = null;
  let closestDist = Infinity;

  for (const area of activeAreas) {
    const [aLng, aLat] = area.center.coordinates;
    const dist = haversineKm(lat, lng, aLat, aLng);
    if (dist <= area.radiusKm && dist < closestDist) {
      closest = area;
      closestDist = dist;
    }
  }
  return closest;
}

function buildFallbackRoute(pickupLat, pickupLng, destLat, destLng) {
  const straightKm = haversineKm(pickupLat, pickupLng, destLat, destLng);
  // Auto-rickshaw Goa road curvature factor ~1.28x, minimum 0.5 km for very short hops
  const distanceKm = Math.max(0.5, Number((straightKm * 1.28).toFixed(2)));
  // Average urban Goa auto-rickshaw speed ~22 km/h
  const durationMin = Math.max(3, Math.round((distanceKm / 22) * 60));

  const steps = 8;
  const geometry = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const lat = Number((pickupLat + (destLat - pickupLat) * t).toFixed(6));
    const lng = Number((pickupLng + (destLng - pickupLng) * t).toFixed(6));
    geometry.push([lat, lng]);
  }

  return {
    distanceKm,
    durationMin,
    geometry,
    provider: 'road-model-fallback',
  };
}

export async function calculateRoute(pickupLat, pickupLng, destLat, destLng) {
  // In test mode or if external routing disabled, use deterministic fallback
  if (env.nodeEnv !== 'test' && env.routingProvider === 'osrm') {
    try {
      const url = `${env.osrmUrl}/route/v1/driving/${pickupLng},${pickupLat};${destLng},${destLat}?overview=full&geometries=geojson`;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const response = await fetch(url, { signal: controller.signal });
      clearTimeout(timeout);

      if (response.ok) {
        const data = await response.json();
        const route = data.routes?.[0];
        if (route && route.distance > 0) {
          const distanceKm = Number((route.distance / 1000).toFixed(2));
          // Rickshaw speed adjustment (OSRM driving car ETA * 1.15)
          const durationMin = Math.max(3, Math.round((route.duration / 60) * 1.15));
          const geometry = (route.geometry?.coordinates || []).map(([lng, lat]) => [lat, lng]);
          return {
            distanceKm,
            durationMin,
            geometry: geometry.length >= 2 ? geometry : buildFallbackRoute(pickupLat, pickupLng, destLat, destLng).geometry,
            provider: 'osrm',
          };
        }
      }
    } catch {
      // Fallback gracefully if network/OSRM unavailable
    }
  }
  return buildFallbackRoute(pickupLat, pickupLng, destLat, destLng);
}

export async function searchGoaPlaces(query) {
  const q = (query || '').trim().toLowerCase();
  const localMatches = GOA_LANDMARKS.filter(
    (p) =>
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.address.toLowerCase().includes(q) ||
      p.area.toLowerCase().includes(q)
  ).slice(0, 6);

  if (!q || q.length < 3 || env.nodeEnv === 'test' || env.geocoderProvider !== 'nominatim') {
    return localMatches;
  }

  try {
    const params = new URLSearchParams({
      q: `${query}, Goa, India`,
      format: 'json',
      limit: '5',
      addressdetails: '1',
      bounded: '1',
      viewbox: '73.65,15.85,74.35,14.85',
    });
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(`${env.nominatimUrl}/search?${params.toString()}`, {
      headers: { 'User-Agent': 'PinkRideGoa/1.0' },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (res.ok) {
      const data = await res.json();
      const remoteMatches = data.map((item) => ({
        name: item.display_name.split(',')[0],
        address: item.display_name,
        lat: Number(item.lat),
        lng: Number(item.lon),
        area: item.address?.city || item.address?.town || item.address?.village || 'Goa',
      }));
      const merged = [...localMatches];
      for (const rm of remoteMatches) {
        if (!merged.some((m) => Math.abs(m.lat - rm.lat) < 0.002 && Math.abs(m.lng - rm.lng) < 0.002)) {
          merged.push(rm);
        }
      }
      return merged.slice(0, 8);
    }
  } catch {
    // Return local Goa matches
  }

  return localMatches;
}
