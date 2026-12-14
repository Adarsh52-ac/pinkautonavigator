import { useEffect } from 'react';
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { Crosshair } from 'lucide-react';
import { GOA_CENTER } from '../utils/constants.js';

function createPinIcon(color, label) {
  return L.divIcon({
    className: 'custom-pin',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:9999px;background:${color};color:#fff;font-weight:700;font-size:12px;border:2.5px solid #fff;box-shadow:0 4px 10px rgba(0,0,0,0.25);">${label}</div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

const pickupIcon = createPinIcon('#EC4899', 'P');
const destinationIcon = createPinIcon('#4C1D95', 'D');
const driverIcon = createPinIcon('#7C3AED', '🛺');
const nearbyIcon = createPinIcon('#F472B6', 'A');

function MapClickHandler({ onMapClick }) {
  useMapEvents({
    click(e) {
      if (onMapClick) {
        onMapClick({ lat: e.latlng.lat, lng: e.latlng.lng });
      }
    },
  });
  return null;
}

function RecenterControl({ center }) {
  const map = useMap();

  useEffect(() => {
    if (center && Array.isArray(center) && center.length === 2) {
      map.setView(center, map.getZoom(), { animate: true });
    }
  }, [center, map]);

  return (
    <button
      type="button"
      onClick={() => map.setView(center || GOA_CENTER, 13, { animate: true })}
      title="Recenter map on Goa"
      className="leaflet-top leaflet-right m-3 z-[400] flex h-9 w-9 items-center justify-center rounded-xl bg-white text-pinkride-violet shadow-md border border-pink-100 hover:bg-pink-50"
      style={{ position: 'absolute', top: '10px', right: '10px' }}
    >
      <Crosshair className="h-4 w-4" />
    </button>
  );
}

export default function MapView({
  center = GOA_CENTER,
  zoom = 13,
  pickup = null,
  destination = null,
  driverLocation = null,
  nearbyDrivers = [],
  routeCoordinates = [],
  onMapClick = null,
  heightClass = 'h-80 sm:h-96',
}) {
  const polylinePoints =
    routeCoordinates?.length > 0
      ? routeCoordinates.map(([lng, lat]) => [lat, lng])
      : pickup && destination
      ? [
          [pickup.lat, pickup.lng],
          [destination.lat, destination.lng],
        ]
      : [];

  return (
    <div className={`relative w-full overflow-hidden rounded-2xl border border-pink-100 shadow-card ${heightClass}`}>
      <MapContainer center={center || GOA_CENTER} zoom={zoom} className="h-full w-full">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapClickHandler onMapClick={onMapClick} />
        <RecenterControl center={center || (pickup ? [pickup.lat, pickup.lng] : GOA_CENTER)} />

        {pickup?.lat && pickup?.lng && (
          <Marker position={[pickup.lat, pickup.lng]} icon={pickupIcon}>
            <Popup>
              <strong>Pickup:</strong> {pickup.address || `${pickup.lat.toFixed(4)}, ${pickup.lng.toFixed(4)}`}
            </Popup>
          </Marker>
        )}

        {destination?.lat && destination?.lng && (
          <Marker position={[destination.lat, destination.lng]} icon={destinationIcon}>
            <Popup>
              <strong>Destination:</strong> {destination.address || `${destination.lat.toFixed(4)}, ${destination.lng.toFixed(4)}`}
            </Popup>
          </Marker>
        )}

        {driverLocation?.lat && driverLocation?.lng && (
          <Marker position={[driverLocation.lat, driverLocation.lng]} icon={driverIcon}>
            <Popup>
              <strong>Assigned Driver</strong>
              {driverLocation.name ? ` — ${driverLocation.name}` : ''}
            </Popup>
          </Marker>
        )}

        {nearbyDrivers.map((d, idx) => (
          <Marker key={d.driverId || idx} position={[d.lat, d.lng]} icon={nearbyIcon}>
            <Popup>
              <strong>{d.fullName || 'PinkRide Driver'}</strong>
              <br />
              {d.distanceKm !== undefined ? `${d.distanceKm} km away` : 'Online nearby'}
            </Popup>
          </Marker>
        ))}

        {polylinePoints.length > 1 && (
          <Polyline positions={polylinePoints} pathOptions={{ color: '#EC4899', weight: 4, opacity: 0.85 }} />
        )}
      </MapContainer>
    </div>
  );
}
