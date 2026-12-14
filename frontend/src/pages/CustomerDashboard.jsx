import { useCallback, useEffect, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import {
  Bookmark,
  CalendarClock,
  CreditCard,
  Download,
  History,
  Home,
  LifeBuoy,
  LocateFixed,
  MapPin,
  Navigation,
  Share2,
  ShieldCheck,
  Star,
  User,
} from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout.jsx';
import MapView from '../components/MapView.jsx';
import { ConfirmDialog, EmptyState, LoadingSkeleton, StatusBadge } from '../components/UI.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api, getApiErrorMessage } from '../services/api.js';
import { getSocket } from '../services/socket.js';
import { GOA_CENTER, GOA_QUICK_SPOTS, RIDE_STATUS_LABELS } from '../utils/constants.js';
import { formatINR, formatISTDateTime } from '../utils/formatters.js';

const CUSTOMER_NAV = [
  { to: '/customer', label: 'Book Ride', icon: Home, end: true },
  { to: '/customer/rides', label: 'Ride History', icon: History },
  { to: '/customer/scheduled', label: 'Scheduled', icon: CalendarClock },
  { to: '/customer/saved', label: 'Saved Places', icon: Bookmark },
  { to: '/customer/payments', label: 'Payments', icon: CreditCard },
  { to: '/customer/safety', label: 'Safety & Support', icon: LifeBuoy },
  { to: '/customer/profile', label: 'Profile', icon: User },
];

function CustomerBookHome({ onActiveRideChange }) {
  const toast = useToast();
  const [mapMode, setMapMode] = useState('pickup');
  const [pickup, setPickup] = useState(GOA_QUICK_SPOTS[0]);
  const [destination, setDestination] = useState(GOA_QUICK_SPOTS[1]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [nearbyDrivers, setNearbyDrivers] = useState([]);
  const [estimate, setEstimate] = useState(null);
  const [promoCode, setPromoCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [scheduleFor, setScheduleFor] = useState('');
  const [activeRide, setActiveRide] = useState(null);
  const [driverLiveLoc, setDriverLiveLoc] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [cancelConfirm, setCancelConfirm] = useState(false);
  const [ratingScore, setRatingScore] = useState(5);
  const [ratingReview, setRatingReview] = useState('');
  const [ratingSubmitted, setRatingSubmitted] = useState(false);

  const loadActiveRide = useCallback(async () => {
    try {
      const { data } = await api.get('/rides/active');
      const ride = data.data?.ride || null;
      setActiveRide(ride);
      onActiveRideChange?.(ride?._id || null);
      if (ride?._id) {
        getSocket()?.emit('ride:join', { rideId: ride._id });
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [onActiveRideChange]);

  const loadNearby = useCallback(async (lat, lng) => {
    try {
      const { data } = await api.get('/drivers/nearby', { params: { lat, lng, radiusKm: 5 } });
      setNearbyDrivers(data.data || []);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadActiveRide();
  }, [loadActiveRide]);

  useEffect(() => {
    if (pickup?.lat && pickup?.lng) {
      loadNearby(pickup.lat, pickup.lng);
    }
  }, [pickup, loadNearby]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return undefined;

    const refresh = () => loadActiveRide();
    const onLoc = (payload) => {
      setDriverLiveLoc({ lat: payload.lat, lng: payload.lng, name: activeRide?.driverId?.fullName });
    };

    socket.on('ride:driver-assigned', refresh);
    socket.on('ride:driver-arrived', refresh);
    socket.on('ride:started', refresh);
    socket.on('ride:completed', refresh);
    socket.on('ride:cancelled', refresh);
    socket.on('ride:no-driver-found', refresh);
    socket.on('ride:state-restored', refresh);
    socket.on('driver:location-update', onLoc);

    return () => {
      socket.off('ride:driver-assigned', refresh);
      socket.off('ride:driver-arrived', refresh);
      socket.off('ride:started', refresh);
      socket.off('ride:completed', refresh);
      socket.off('ride:cancelled', refresh);
      socket.off('ride:no-driver-found', refresh);
      socket.off('ride:state-restored', refresh);
      socket.off('driver:location-update', onLoc);
    };
  }, [loadActiveRide, activeRide?.driverId?.fullName]);

  const detectGps = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPickup({
          name: 'Current GPS Location',
          address: `GPS (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
        toast.success('GPS location detected!');
      },
      () => toast.error('Location permission denied. Please select a Goa spot or click the map.')
    );
  };

  const handlePlaceSearch = async (q) => {
    setSearchQuery(q);
    if (q.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    try {
      const { data } = await api.get('/public/places/search', { params: { q } });
      setSearchResults(data.data || []);
    } catch {
      setSearchResults([]);
    }
  };

  const applySpot = (spot) => {
    const formatted = {
      name: spot.name || spot.address,
      address: spot.address || spot.name,
      lat: Number(spot.lat),
      lng: Number(spot.lng),
    };
    if (mapMode === 'pickup') setPickup(formatted);
    else setDestination(formatted);
    setSearchQuery('');
    setSearchResults([]);
    setEstimate(null);
  };

  const handleEstimate = async () => {
    setBusy(true);
    try {
      const { data } = await api.post('/rides/estimate', {
        pickupLat: pickup.lat,
        pickupLng: pickup.lng,
        destinationLat: destination.lat,
        destinationLng: destination.lng,
        promoCode: promoCode || undefined,
      });
      setEstimate(data.data);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to estimate fare'));
    } finally {
      setBusy(false);
    }
  };

  const handleBookNow = async () => {
    setBusy(true);
    try {
      const { data } = await api.post('/rides/book', {
        pickupAddress: pickup.address,
        pickupLat: pickup.lat,
        pickupLng: pickup.lng,
        destinationAddress: destination.address,
        destinationLat: destination.lat,
        destinationLng: destination.lng,
        paymentMethod,
        promoCode: promoCode || undefined,
      });
      setActiveRide(data.data.ride);
      onActiveRideChange?.(data.data.ride._id);
      getSocket()?.emit('ride:join', { rideId: data.data.ride._id });
      toast.success('Ride requested! Searching nearby verified women drivers...');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not book ride'));
    } finally {
      setBusy(false);
    }
  };

  const handleSchedule = async () => {
    if (!scheduleFor) {
      toast.error('Please pick a date and time for your scheduled ride.');
      return;
    }
    setBusy(true);
    try {
      await api.post('/customers/scheduled-rides', {
        pickupAddress: pickup.address,
        pickupLat: pickup.lat,
        pickupLng: pickup.lng,
        destinationAddress: destination.address,
        destinationLat: destination.lat,
        destinationLng: destination.lng,
        scheduledFor: new Date(scheduleFor).toISOString(),
        paymentMethod,
      });
      toast.success('Ride scheduled successfully!');
      setScheduleFor('');
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to schedule ride'));
    } finally {
      setBusy(false);
    }
  };

  const handleCancelRide = async () => {
    if (!activeRide) return;
    setBusy(true);
    try {
      await api.post(`/rides/${activeRide._id}/cancel`, { reason: 'Cancelled by customer' });
      toast.info('Ride cancelled.');
      setCancelConfirm(false);
      setActiveRide(null);
      onActiveRideChange?.(null);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRetrySearch = async () => {
    if (!activeRide) return;
    setBusy(true);
    try {
      await api.post(`/rides/${activeRide._id}/retry`);
      toast.info('Retrying nearby driver search...');
      loadActiveRide();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handlePayNow = async () => {
    if (!activeRide) return;
    setBusy(true);
    try {
      const { data: orderRes } = await api.post('/payments/create', {
        rideId: activeRide._id,
        method: activeRide.paymentMethod === 'CASH' ? 'UPI' : activeRide.paymentMethod,
      });
      const payment = orderRes.data.payment;
      await api.post('/payments/verify', {
        paymentId: payment._id,
        gatewayPaymentId: `SANDBOX_PAY_${Date.now()}`,
      });
      toast.success('Payment verified (Sandbox Mode)! Thank you.');
      loadActiveRide();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Payment failed'));
    } finally {
      setBusy(false);
    }
  };

  const handleRate = async (e) => {
    e.preventDefault();
    if (!activeRide) return;
    setBusy(true);
    try {
      await api.post(`/rides/${activeRide._id}/rate`, { score: ratingScore, review: ratingReview });
      setRatingSubmitted(true);
      toast.success('Thank you for rating your driver!');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const downloadReceipt = (ride) => {
    const content = [
      'PINKRIDE GOA — DIGITAL RIDE RECEIPT',
      `Ride Code: ${ride.rideCode}`,
      `Date: ${formatISTDateTime(ride.completedAt || ride.createdAt)}`,
      `Pickup: ${ride.pickup?.address}`,
      `Destination: ${ride.destination?.address}`,
      `Distance: ${ride.distanceKm} km | Duration: ${ride.durationMinutes} min`,
      `Base Fare: ₹${ride.fareBreakdown?.baseFare ?? 0}`,
      `Distance Charge: ₹${ride.fareBreakdown?.distanceCharge ?? 0}`,
      `Time Charge: ₹${ride.fareBreakdown?.timeCharge ?? 0}`,
      `Discount: -₹${ride.fareBreakdown?.discount ?? 0}`,
      `Total Paid: ₹${ride.finalFare ?? ride.estimatedFare}`,
      `Payment Method: ${ride.paymentMethod} (${ride.paymentStatus})`,
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `PinkRide-${ride.rideCode}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const copyShareLink = () => {
    if (!activeRide?.shareToken) return;
    const url = `${window.location.origin}/shared-trip/${activeRide.shareToken}`;
    navigator.clipboard?.writeText(url);
    toast.success('Live trip-sharing link copied to clipboard!');
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <LoadingSkeleton className="h-24 w-full" />
        <LoadingSkeleton className="h-96 w-full" />
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left Panel: Booking or Active Ride */}
      <div className="lg:col-span-5 space-y-5">
        {activeRide ? (
          <div className="rounded-3xl border border-pink-100 bg-white p-6 shadow-card space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-gray-500">Ride {activeRide.rideCode}</p>
                <h2 className="text-lg font-bold text-gray-900">
                  {RIDE_STATUS_LABELS[activeRide.status] || activeRide.status}
                </h2>
              </div>
              <StatusBadge status={activeRide.status} />
            </div>

            {activeRide.otpPlainForCustomer && ['DRIVER_ASSIGNED', 'DRIVER_ARRIVING', 'DRIVER_ARRIVED'].includes(activeRide.status) && (
              <div className="rounded-2xl pinkride-gradient p-4 text-white flex items-center justify-between">
                <div>
                  <p className="text-xs text-pink-100">Share Ride-Start OTP with Driver</p>
                  <p className="text-2xl font-extrabold tracking-widest mt-0.5">{activeRide.otpPlainForCustomer}</p>
                </div>
                <ShieldCheck className="h-8 w-8 text-pink-100" />
              </div>
            )}

            {activeRide.driverId && (
              <div className="rounded-2xl border border-pink-100 bg-pink-50/50 p-4 text-sm">
                <p className="text-xs font-semibold text-pinkride-pink">Assigned Woman Driver</p>
                <p className="font-bold text-gray-900 mt-0.5">{activeRide.driverId.fullName}</p>
                <p className="text-xs text-gray-600">{activeRide.driverId.mobile}</p>
              </div>
            )}

            <div className="space-y-2 text-xs">
              <div className="rounded-xl bg-gray-50 p-3">
                <span className="text-gray-500 block">Pickup</span>
                <span className="font-semibold text-gray-900">{activeRide.pickup?.address}</span>
              </div>
              <div className="rounded-xl bg-gray-50 p-3">
                <span className="text-gray-500 block">Destination</span>
                <span className="font-semibold text-gray-900">{activeRide.destination?.address}</span>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-violet-50 px-4 py-3 text-sm">
              <span className="font-medium text-gray-700">Fare ({activeRide.paymentMethod})</span>
              <span className="text-lg font-bold text-pinkride-dark">
                {formatINR(activeRide.finalFare || activeRide.estimatedFare)}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              {activeRide.shareToken && (
                <button
                  type="button"
                  onClick={copyShareLink}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 px-3 py-2 text-xs font-semibold text-pinkride-violet hover:bg-violet-50"
                >
                  <Share2 className="h-3.5 w-3.5" /> Share Trip Link
                </button>
              )}

              {activeRide.status === 'NO_DRIVER_FOUND' && (
                <button
                  type="button"
                  onClick={handleRetrySearch}
                  disabled={busy}
                  className="rounded-xl pinkride-gradient px-4 py-2 text-xs font-semibold text-white"
                >
                  Retry Driver Search
                </button>
              )}

              {['REQUESTED', 'SEARCHING_DRIVER', 'DRIVER_ASSIGNED', 'DRIVER_ARRIVING', 'DRIVER_ARRIVED', 'NO_DRIVER_FOUND'].includes(
                activeRide.status
              ) && (
                <button
                  type="button"
                  onClick={() => setCancelConfirm(true)}
                  className="rounded-xl border border-rose-200 px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                >
                  Cancel Ride
                </button>
              )}
            </div>

            {activeRide.status === 'COMPLETED' && (
              <div className="space-y-4 pt-3 border-t border-pink-100">
                {activeRide.paymentStatus !== 'PAID' && activeRide.paymentMethod !== 'CASH' && (
                  <button
                    type="button"
                    onClick={handlePayNow}
                    disabled={busy}
                    className="w-full rounded-xl pinkride-gradient py-3 text-sm font-semibold text-white shadow-glow"
                  >
                    Pay {formatINR(activeRide.finalFare || activeRide.estimatedFare)} Now (Sandbox UPI/Online)
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => downloadReceipt(activeRide)}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-pink-200 py-2.5 text-xs font-semibold text-gray-700 hover:bg-pink-50"
                >
                  <Download className="h-4 w-4" /> Download Ride Receipt
                </button>

                {!ratingSubmitted && (
                  <form onSubmit={handleRate} className="space-y-2 rounded-2xl bg-pink-50/50 p-4">
                    <p className="text-xs font-bold text-gray-800">Rate Your Driver</p>
                    <div className="flex gap-1">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => setRatingScore(s)}
                          className={`p-1 ${s <= ratingScore ? 'text-amber-400' : 'text-gray-300'}`}
                        >
                          <Star className="h-5 w-5 fill-current" />
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      placeholder="Optional feedback..."
                      value={ratingReview}
                      onChange={(e) => setRatingReview(e.target.value)}
                      className="w-full rounded-xl border border-pink-200 bg-white px-3 py-2 text-xs outline-none"
                    />
                    <button type="submit" disabled={busy} className="rounded-xl bg-gray-900 px-4 py-2 text-xs font-semibold text-white">
                      Submit Rating
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-3xl border border-pink-100 bg-white p-6 shadow-card space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900">Book an Auto-Rickshaw</h2>
              <button
                type="button"
                onClick={detectGps}
                className="inline-flex items-center gap-1 rounded-xl bg-pink-50 px-3 py-1.5 text-xs font-semibold text-pinkride-pink hover:bg-pink-100"
              >
                <LocateFixed className="h-3.5 w-3.5" /> Detect GPS
              </button>
            </div>

            {/* Map click mode toggle */}
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-pink-50/70 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setMapMode('pickup')}
                className={`rounded-lg py-2 transition ${mapMode === 'pickup' ? 'bg-white text-pinkride-pink shadow-sm' : 'text-gray-600'}`}
              >
                Set Pickup (Tap Map)
              </button>
              <button
                type="button"
                onClick={() => setMapMode('destination')}
                className={`rounded-lg py-2 transition ${mapMode === 'destination' ? 'bg-white text-pinkride-violet shadow-sm' : 'text-gray-600'}`}
              >
                Set Destination (Tap Map)
              </button>
            </div>

            {/* Autocomplete search */}
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => handlePlaceSearch(e.target.value)}
                placeholder={`Search Goa address for ${mapMode}...`}
                className="w-full rounded-xl border border-pink-200 px-4 py-2.5 text-sm outline-none focus:border-pinkride-pink"
              />
              {searchResults.length > 0 && (
                <div className="absolute left-0 right-0 mt-1 max-h-44 overflow-y-auto rounded-xl border border-pink-100 bg-white shadow-xl z-20">
                  {searchResults.map((r, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => applySpot(r)}
                      className="w-full text-left px-3 py-2 text-xs hover:bg-pink-50 border-b border-pink-50"
                    >
                      <p className="font-semibold text-gray-800">{r.name}</p>
                      <p className="text-gray-500">{r.address}</p>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Quick Goa spots */}
            <div className="flex flex-wrap gap-1.5">
              {GOA_QUICK_SPOTS.slice(0, 5).map((spot) => (
                <button
                  key={spot.name}
                  type="button"
                  onClick={() => applySpot(spot)}
                  className="rounded-full border border-pink-200 bg-white px-2.5 py-1 text-[11px] font-medium text-gray-700 hover:border-pinkride-pink hover:text-pinkride-pink"
                >
                  {spot.name}
                </button>
              ))}
            </div>

            <div className="space-y-2 text-xs">
              <div className="rounded-xl bg-pink-50/60 p-3 flex items-start gap-2">
                <MapPin className="h-4 w-4 text-pinkride-pink shrink-0 mt-0.5" />
                <div>
                  <span className="text-gray-500">Pickup:</span>{' '}
                  <span className="font-semibold text-gray-900">{pickup.address}</span>
                </div>
              </div>
              <div className="rounded-xl bg-violet-50/60 p-3 flex items-start gap-2">
                <Navigation className="h-4 w-4 text-pinkride-violet shrink-0 mt-0.5" />
                <div>
                  <span className="text-gray-500">Destination:</span>{' '}
                  <span className="font-semibold text-gray-900">{destination.address}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <input
                type="text"
                placeholder="Promo code (optional)"
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                className="rounded-xl border border-pink-200 px-3 py-2 text-xs outline-none focus:border-pinkride-pink"
              />
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="rounded-xl border border-pink-200 px-3 py-2 text-xs font-medium outline-none"
              >
                <option value="UPI">Pay via UPI</option>
                <option value="ONLINE">Pay Online</option>
                <option value="CASH">Pay Cash</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleEstimate}
              disabled={busy}
              className="w-full rounded-xl border-2 border-pinkride-violet py-2.5 text-sm font-semibold text-pinkride-violet hover:bg-violet-50"
            >
              {busy ? 'Calculating...' : 'Estimate Fare & Route'}
            </button>

            {estimate && (
              <div className="rounded-2xl border border-pink-200 bg-[#FFF7FC] p-4 space-y-2">
                <div className="flex justify-between text-xs text-gray-600">
                  <span>Distance: {estimate.route?.distanceKm} km</span>
                  <span>Est. Time: {estimate.route?.durationMinutes} min</span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-pink-100">
                  <span className="text-sm font-bold text-gray-900">Estimated Fare</span>
                  <span className="text-xl font-extrabold text-pinkride-pink">
                    {formatINR(estimate.fareBreakdown?.totalFare)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleBookNow}
                  disabled={busy}
                  className="w-full rounded-xl pinkride-gradient py-3 text-sm font-semibold text-white shadow-glow hover:opacity-95"
                >
                  {busy ? 'Booking...' : 'Confirm & Book Now'}
                </button>
              </div>
            )}

            <div className="pt-3 border-t border-pink-100 space-y-2">
              <p className="text-xs font-semibold text-gray-700">Or Schedule for Later</p>
              <div className="flex gap-2">
                <input
                  type="datetime-local"
                  value={scheduleFor}
                  onChange={(e) => setScheduleFor(e.target.value)}
                  className="flex-1 rounded-xl border border-pink-200 px-3 py-2 text-xs outline-none"
                />
                <button
                  type="button"
                  onClick={handleSchedule}
                  disabled={busy}
                  className="rounded-xl bg-gray-900 px-4 py-2 text-xs font-semibold text-white hover:bg-black"
                >
                  Schedule
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Right Panel: Interactive Goa Map */}
      <div className="lg:col-span-7 space-y-3">
        <MapView
          center={
            activeRide
              ? [activeRide.pickup.lat, activeRide.pickup.lng]
              : [pickup.lat || GOA_CENTER[0], pickup.lng || GOA_CENTER[1]]
          }
          pickup={activeRide ? activeRide.pickup : pickup}
          destination={activeRide ? activeRide.destination : destination}
          driverLocation={driverLiveLoc}
          nearbyDrivers={activeRide ? [] : nearbyDrivers}
          routeCoordinates={estimate?.route?.geometryCoordinates || []}
          onMapClick={
            activeRide
              ? null
              : ({ lat, lng }) => {
                  const spot = {
                    name: `Pin (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
                    address: `Goa Map Pin (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
                    lat,
                    lng,
                  };
                  if (mapMode === 'pickup') setPickup(spot);
                  else setDestination(spot);
                  setEstimate(null);
                }
          }
          heightClass="h-[460px] lg:h-[600px]"
        />
        <p className="text-xs text-gray-500">
          {nearbyDrivers.length} verified women drivers online nearby within 5 km. Click anywhere on the map to adjust your {mapMode}.
        </p>
      </div>

      <ConfirmDialog
        open={cancelConfirm}
        title="Cancel Ride?"
        message="Are you sure you want to cancel this ride? Cancellation rules may apply if a driver is already assigned."
        confirmText="Yes, Cancel Ride"
        onConfirm={handleCancelRide}
        onCancel={() => setCancelConfirm(false)}
        loading={busy}
      />
    </div>
  );
}

function CustomerRidesHistory() {
  const [rides, setRides] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/customers/rides')
      .then(({ data }) => setRides(data.data || []))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSkeleton className="h-64 w-full" />;
  if (rides.length === 0) {
    return <EmptyState icon={History} title="No rides yet" description="Book your first PinkRide Goa auto-rickshaw from the dashboard!" />;
  }

  return (
    <div className="space-y-3">
      {rides.map((r) => (
        <div key={r._id} className="rounded-2xl border border-pink-100 bg-white p-5 shadow-card flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-pinkride-violet">{r.rideCode}</span>
              <StatusBadge status={r.status} />
            </div>
            <p className="mt-1 text-sm font-semibold text-gray-900">
              {r.pickup?.address} → {r.destination?.address}
            </p>
            <p className="text-xs text-gray-500 mt-0.5">{formatISTDateTime(r.createdAt)}</p>
          </div>
          <div className="text-right">
            <p className="text-lg font-bold text-gray-900">{formatINR(r.finalFare || r.estimatedFare)}</p>
            <p className="text-xs text-gray-500">{r.paymentMethod} • {r.paymentStatus}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function CustomerScheduledRides() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    api
      .get('/customers/scheduled-rides')
      .then(({ data }) => setItems(data.data || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const cancelItem = async (id) => {
    try {
      await api.patch(`/customers/scheduled-rides/${id}/cancel`);
      toast.info('Scheduled ride cancelled.');
      load();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  if (loading) return <LoadingSkeleton className="h-48 w-full" />;
  if (items.length === 0) {
    return <EmptyState icon={CalendarClock} title="No scheduled rides" description="Schedule a ride in advance from the Book Ride screen." />;
  }

  return (
    <div className="space-y-3">
      {items.map((s) => (
        <div key={s._id} className="rounded-2xl border border-pink-100 bg-white p-5 shadow-card flex flex-wrap items-center justify-between gap-4">
          <div>
            <StatusBadge status={s.status} />
            <p className="mt-1 text-sm font-semibold text-gray-900">
              {s.pickup?.address} → {s.destination?.address}
            </p>
            <p className="text-xs text-gray-500">Scheduled for: {formatISTDateTime(s.scheduledFor)}</p>
          </div>
          {s.status === 'SCHEDULED' && (
            <button
              type="button"
              onClick={() => cancelItem(s._id)}
              className="rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
            >
              Cancel
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

function CustomerSavedLocations() {
  const toast = useToast();
  const [locations, setLocations] = useState([]);
  const [form, setForm] = useState({ label: 'HOME', name: 'Home', address: '', lat: 15.4909, lng: 73.8278 });

  const load = () => api.get('/customers/saved-locations').then(({ data }) => setLocations(data.data || []));
  useEffect(() => {
    load();
  }, []);

  const add = async (e) => {
    e.preventDefault();
    try {
      await api.post('/customers/saved-locations', form);
      toast.success('Saved location added!');
      setForm({ label: 'FAVOURITE', name: '', address: '', lat: 15.4909, lng: 73.8278 });
      load();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const remove = async (id) => {
    await api.delete(`/customers/saved-locations/${id}`);
    toast.info('Removed saved location.');
    load();
  };

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <form onSubmit={add} className="rounded-2xl border border-pink-100 bg-white p-6 shadow-card space-y-3 h-fit">
        <h2 className="text-base font-bold text-gray-900">Save Home, Work or Favourite Place</h2>
        <select
          value={form.label}
          onChange={(e) => setForm({ ...form, label: e.target.value })}
          className="w-full rounded-xl border border-pink-200 px-3 py-2 text-sm"
        >
          <option value="HOME">Home</option>
          <option value="WORK">Work</option>
          <option value="FAVOURITE">Favourite</option>
        </select>
        <input
          type="text"
          required
          placeholder="Place Name (e.g. Office Patto)"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          className="w-full rounded-xl border border-pink-200 px-3 py-2 text-sm"
        />
        <input
          type="text"
          required
          placeholder="Full Address in Goa"
          value={form.address}
          onChange={(e) => setForm({ ...form, address: e.target.value })}
          className="w-full rounded-xl border border-pink-200 px-3 py-2 text-sm"
        />
        <button type="submit" className="w-full rounded-xl pinkride-gradient py-2.5 text-sm font-semibold text-white">
          Save Location
        </button>
      </form>

      <div className="space-y-3">
        {locations.length === 0 ? (
          <EmptyState icon={Bookmark} title="No saved places" description="Add your Home, Work, or frequent Goa spots." />
        ) : (
          locations.map((loc) => (
            <div key={loc._id} className="rounded-2xl border border-pink-100 bg-white p-4 shadow-card flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase text-pinkride-pink">{loc.label}</span>
                <p className="text-sm font-bold text-gray-900">{loc.name}</p>
                <p className="text-xs text-gray-500">{loc.address}</p>
              </div>
              <button onClick={() => remove(loc._id)} className="text-xs font-semibold text-rose-600 hover:underline">
                Delete
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function CustomerPayments() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/customers/payments')
      .then(({ data }) => setPayments(data.data || []))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSkeleton className="h-48 w-full" />;
  if (payments.length === 0) {
    return <EmptyState icon={CreditCard} title="No payments yet" description="Your completed ride payments will appear here." />;
  }

  return (
    <div className="space-y-3">
      {payments.map((p) => (
        <div key={p._id} className="rounded-2xl border border-pink-100 bg-white p-4 shadow-card flex items-center justify-between">
          <div>
            <p className="text-sm font-bold text-gray-900">Transaction {p.transactionId}</p>
            <p className="text-xs text-gray-500">{p.method} • {formatISTDateTime(p.createdAt)}</p>
          </div>
          <div className="text-right">
            <p className="text-base font-bold text-gray-900">{formatINR(p.amount)}</p>
            <StatusBadge status={p.status} />
          </div>
        </div>
      ))}
    </div>
  );
}

function CustomerSafetySupport() {
  const toast = useToast();
  const [contacts, setContacts] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [contactForm, setContactForm] = useState({ name: '', phone: '', relationship: 'Family' });
  const [ticketForm, setTicketForm] = useState({ subject: '', category: 'RIDE_ISSUE', description: '' });

  const load = () => {
    api.get('/safety/emergency-contacts').then(({ data }) => setContacts(data.data || []));
    api.get('/safety/support-tickets').then(({ data }) => setTickets(data.data || []));
  };

  useEffect(() => {
    load();
  }, []);

  const addContact = async (e) => {
    e.preventDefault();
    try {
      await api.post('/safety/emergency-contacts', contactForm);
      toast.success('Emergency contact added.');
      setContactForm({ name: '', phone: '', relationship: 'Family' });
      load();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const submitTicket = async (e) => {
    e.preventDefault();
    try {
      await api.post('/safety/support-tickets', ticketForm);
      toast.success('Support ticket submitted!');
      setTicketForm({ subject: '', category: 'RIDE_ISSUE', description: '' });
      load();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="rounded-2xl border border-pink-100 bg-white p-6 shadow-card space-y-4">
        <h2 className="text-base font-bold text-gray-900">Trusted Emergency Contacts</h2>
        <form onSubmit={addContact} className="grid gap-2 sm:grid-cols-3">
          <input
            type="text"
            required
            placeholder="Name"
            value={contactForm.name}
            onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
            className="rounded-xl border border-pink-200 px-3 py-2 text-xs"
          />
          <input
            type="tel"
            required
            placeholder="Phone"
            value={contactForm.phone}
            onChange={(e) => setContactForm({ ...contactForm, phone: e.target.value })}
            className="rounded-xl border border-pink-200 px-3 py-2 text-xs"
          />
          <button type="submit" className="rounded-xl pinkride-gradient px-3 py-2 text-xs font-semibold text-white">
            Add Contact
          </button>
        </form>
        <div className="space-y-2">
          {contacts.map((c) => (
            <div key={c._id} className="flex items-center justify-between rounded-xl bg-pink-50/50 px-3 py-2 text-xs">
              <span className="font-semibold">{c.name} ({c.relationship}) — {c.phone}</span>
              <button
                onClick={() => api.delete(`/safety/emergency-contacts/${c._id}`).then(load)}
                className="text-rose-600 font-semibold"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-pink-100 bg-white p-6 shadow-card space-y-4">
        <h2 className="text-base font-bold text-gray-900">Customer Support &amp; Complaints</h2>
        <form onSubmit={submitTicket} className="space-y-3">
          <input
            type="text"
            required
            placeholder="Subject"
            value={ticketForm.subject}
            onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })}
            className="w-full rounded-xl border border-pink-200 px-3 py-2 text-xs"
          />
          <textarea
            rows={3}
            required
            placeholder="Describe your issue..."
            value={ticketForm.description}
            onChange={(e) => setTicketForm({ ...ticketForm, description: e.target.value })}
            className="w-full rounded-xl border border-pink-200 px-3 py-2 text-xs"
          />
          <button type="submit" className="rounded-xl bg-gray-900 px-4 py-2 text-xs font-semibold text-white">
            Submit Ticket
          </button>
        </form>
        <div className="space-y-2">
          {tickets.map((t) => (
            <div key={t._id} className="rounded-xl border border-pink-100 p-3 text-xs">
              <div className="flex justify-between">
                <span className="font-bold">{t.subject}</span>
                <StatusBadge status={t.status} />
              </div>
              <p className="text-gray-600 mt-1">{t.description}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function CustomerProfile() {
  const { user, refreshMe } = useAuth();
  const toast = useToast();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [otpCode, setOtpCode] = useState('');
  const [devOtp, setDevOtp] = useState('');

  const saveProfile = async (e) => {
    e.preventDefault();
    try {
      await api.put('/customers/profile', { fullName });
      await refreshMe();
      toast.success('Profile updated!');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const sendOtp = async () => {
    try {
      const { data } = await api.post('/auth/otp/send');
      toast.info('OTP sent to your mobile!');
      if (data.data?.devOtp) setDevOtp(data.data.devOtp);
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const verifyOtp = async () => {
    try {
      await api.post('/auth/otp/verify', { otp: otpCode });
      await refreshMe();
      toast.success('Mobile number verified!');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  return (
    <div className="max-w-xl rounded-3xl border border-pink-100 bg-white p-6 shadow-card space-y-6">
      <h2 className="text-lg font-bold text-gray-900">Profile Settings</h2>
      <form onSubmit={saveProfile} className="space-y-3">
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Full Name</label>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full rounded-xl border border-pink-200 px-3 py-2 text-sm"
          />
        </div>
        <p className="text-xs text-gray-500">Email: {user?.email} • Mobile: {user?.mobile}</p>
        <button type="submit" className="rounded-xl pinkride-gradient px-5 py-2.5 text-sm font-semibold text-white">
          Save Changes
        </button>
      </form>

      {!user?.isMobileVerified && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 space-y-2">
          <p className="text-xs font-bold text-amber-900">Verify Mobile Number</p>
          <div className="flex gap-2">
            <button type="button" onClick={sendOtp} className="rounded-xl bg-amber-600 px-3 py-2 text-xs font-semibold text-white">
              Send OTP
            </button>
            <input
              type="text"
              placeholder="Enter OTP"
              value={otpCode}
              onChange={(e) => setOtpCode(e.target.value)}
              className="rounded-xl border border-amber-300 px-3 py-1.5 text-xs"
            />
            <button type="button" onClick={verifyOtp} className="rounded-xl bg-gray-900 px-3 py-2 text-xs font-semibold text-white">
              Verify
            </button>
          </div>
          {devOtp && <p className="text-[11px] text-amber-800">Dev OTP: <strong>{devOtp}</strong></p>}
        </div>
      )}
    </div>
  );
}

export default function CustomerDashboard() {
  const [activeRideId, setActiveRideId] = useState(null);

  return (
    <DashboardLayout title="Customer Dashboard" navItems={CUSTOMER_NAV} activeRideId={activeRideId}>
      <Routes>
        <Route index element={<CustomerBookHome onActiveRideChange={setActiveRideId} />} />
        <Route path="rides" element={<CustomerRidesHistory />} />
        <Route path="scheduled" element={<CustomerScheduledRides />} />
        <Route path="saved" element={<CustomerSavedLocations />} />
        <Route path="payments" element={<CustomerPayments />} />
        <Route path="safety" element={<CustomerSafetySupport />} />
        <Route path="profile" element={<CustomerProfile />} />
      </Routes>
    </DashboardLayout>
  );
}
