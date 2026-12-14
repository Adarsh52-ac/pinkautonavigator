import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import PublicNavbar from '../components/PublicNavbar.jsx';
import PublicFooter from '../components/PublicFooter.jsx';
import MapView from '../components/MapView.jsx';
import { LoadingSkeleton, StatusBadge } from '../components/UI.jsx';
import { api, getApiErrorMessage } from '../services/api.js';

export default function SharedTripPage() {
  const { token } = useParams();
  const [trip, setTrip] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = () => {
      api
        .get(`/safety/shared-trip/${token}`)
        .then(({ data }) => {
          setTrip(data.data);
          setError('');
        })
        .catch((err) => setError(getApiErrorMessage(err, 'Shared trip link expired or invalid')))
        .finally(() => setLoading(false));
    };
    load();
    const timer = setInterval(load, 8000);
    return () => clearInterval(timer);
  }, [token]);

  return (
    <div className="min-h-screen bg-[#FFF7FC] flex flex-col">
      <PublicNavbar />
      <main className="flex-1 mx-auto max-w-4xl w-full px-4 py-10">
        {loading ? (
          <LoadingSkeleton className="h-80 w-full" />
        ) : error ? (
          <div className="rounded-3xl border border-rose-200 bg-white p-8 text-center">
            <h1 className="text-xl font-bold text-rose-700">Trip Link Unavailable</h1>
            <p className="mt-2 text-sm text-gray-600">{error}</p>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="rounded-3xl border border-pink-100 bg-white p-6 shadow-card">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl font-bold text-gray-900">Live Shared PinkRide Trip ({trip.rideCode})</h1>
                  <p className="text-xs text-gray-500">Auto-refreshes every 8 seconds</p>
                </div>
                <StatusBadge status={trip.status} />
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 text-sm">
                <div className="rounded-xl bg-pink-50/70 p-3">
                  <p className="text-xs text-gray-500">Pickup</p>
                  <p className="font-semibold text-gray-900">{trip.pickup?.address}</p>
                </div>
                <div className="rounded-xl bg-violet-50/70 p-3">
                  <p className="text-xs text-gray-500">Destination</p>
                  <p className="font-semibold text-gray-900">{trip.destination?.address}</p>
                </div>
              </div>
            </div>

            <MapView
              pickup={trip.pickup}
              destination={trip.destination}
              driverLocation={trip.driverLocation}
              heightClass="h-96"
            />
          </div>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}
