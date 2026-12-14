import { useCallback, useEffect, useRef, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import {
  CheckCircle2,
  FileText,
  History,
  Home,
  IndianRupee,
  LifeBuoy,
  Navigation,
  Power,
  Radio,
  Star,
  User,
} from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout.jsx';
import MapView from '../components/MapView.jsx';
import { EmptyState, LoadingSkeleton, StatCard, StatusBadge } from '../components/UI.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api, getApiErrorMessage } from '../services/api.js';
import { getSocket } from '../services/socket.js';
import { GOA_CENTER, RIDE_STATUS_LABELS } from '../utils/constants.js';
import { formatINR, formatISTDate, formatISTDateTime } from '../utils/formatters.js';

const DRIVER_NAV = [
  { to: '/driver', label: 'Drive Hub', icon: Home, end: true },
  { to: '/driver/rides', label: 'Trip History', icon: History },
  { to: '/driver/earnings', label: 'Earnings', icon: IndianRupee },
  { to: '/driver/documents', label: 'Documents', icon: FileText },
  { to: '/driver/support', label: 'Support', icon: LifeBuoy },
  { to: '/driver/profile', label: 'Profile', icon: User },
];

function DriverHome({ onActiveRideChange }) {
  const { publicConfig } = useAuth();
  const toast = useToast();
  const [driverData, setDriverData] = useState(null);
  const [earnings, setEarnings] = useState(null);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [activeRide, setActiveRide] = useState(null);
  const [currentLoc, setCurrentLoc] = useState({ lat: GOA_CENTER[0], lng: GOA_CENTER[1] });
  const [simulating, setSimulating] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const simTimerRef = useRef(null);

  const loadAll = useCallback(async () => {
    try {
      const [profRes, earnRes, reqRes, activeRes] = await Promise.all([
        api.get('/drivers/profile'),
        api.get('/drivers/earnings'),
        api.get('/drivers/requests/pending'),
        api.get('/rides/active'),
      ]);
      setDriverData(profRes.data.data);
      setEarnings(earnRes.data.data);
      setPendingRequests(reqRes.data.data || []);
      const ride = activeRes.data.data?.ride || null;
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

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return undefined;

    const onRequest = (req) => {
      toast.info(`New ride request: ${req.pickupAddress} → ${req.destinationAddress}`);
      loadAll();
    };
    const refresh = () => loadAll();

    socket.on('ride:requested', onRequest);
    socket.on('ride:cancelled', refresh);
    socket.on('ride:state-restored', refresh);

    return () => {
      socket.off('ride:requested', onRequest);
      socket.off('ride:cancelled', refresh);
      socket.off('ride:state-restored', refresh);
    };
  }, [loadAll, toast]);

  useEffect(() => {
    return () => {
      if (simTimerRef.current) clearInterval(simTimerRef.current);
    };
  }, []);

  const pushLocation = async (lat, lng, isSimulated = false) => {
    setCurrentLoc({ lat, lng });
    try {
      await api.put('/drivers/location', { lat, lng, isSimulated });
      getSocket()?.emit('driver:location-update', { lat, lng, isSimulated });
    } catch {
      // ignore transient network errors
    }
  };

  const toggleOnline = async () => {
    const nextOnline = !driverData?.profile?.isOnline;
    setBusy(true);
    try {
      let coords = currentLoc;
      if (nextOnline && navigator.geolocation) {
        try {
          const pos = await new Promise((res, rej) =>
            navigator.geolocation.getCurrentPosition(res, rej, { timeout: 3500 })
          );
          coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setCurrentLoc(coords);
        } catch {
          // Use Goa fallback
        }
      }
      await api.patch('/drivers/availability', {
        isOnline: nextOnline,
        lat: coords.lat,
        lng: coords.lng,
      });
      getSocket()?.emit(nextOnline ? 'driver:online' : 'driver:offline', coords);
      toast.success(nextOnline ? 'You are now ONLINE and visible for Goa rides!' : 'You are now OFFLINE.');
      loadAll();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not change availability'));
    } finally {
      setBusy(false);
    }
  };

  const toggleSimulation = () => {
    if (simulating) {
      clearInterval(simTimerRef.current);
      simTimerRef.current = null;
      setSimulating(false);
      toast.info('GPS Simulation stopped.');
      return;
    }
    setSimulating(true);
    toast.info('GPS Simulation Mode active (demonstration coordinates around Panaji, Goa).');
    simTimerRef.current = setInterval(() => {
      setCurrentLoc((prev) => {
        const nextLat = prev.lat + (Math.random() - 0.45) * 0.002;
        const nextLng = prev.lng + (Math.random() - 0.45) * 0.002;
        pushLocation(nextLat, nextLng, true);
        return { lat: nextLat, lng: nextLng };
      });
    }, 4000);
  };

  const handleRideAction = async (rideId, action, body = {}) => {
    setBusy(true);
    try {
      await api.post(`/rides/${rideId}/${action}`, body);
      toast.success(`Ride updated (${action}).`);
      setOtpInput('');
      loadAll();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const confirmCash = async (rideId) => {
    setBusy(true);
    try {
      await api.post('/payments/confirm-cash', { rideId });
      toast.success('Cash payment confirmed!');
      loadAll();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingSkeleton className="h-96 w-full" />;

  const profile = driverData?.profile;
  const isApproved = profile?.verificationStatus === 'APPROVED';

  return (
    <div className="space-y-6">
      {/* Verification Banner */}
      {!isApproved && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-bold text-amber-900">
              Account Status: {profile?.verificationStatus?.replace(/_/g, ' ')}
            </p>
            <p className="text-xs text-amber-800">
              {profile?.verificationStatus === 'REJECTED'
                ? `Rejection reason: ${profile.rejectionReason || 'Please resubmit documents.'}`
                : 'You cannot go online or accept rides until an administrator approves your documents.'}
            </p>
          </div>
          <StatusBadge status={profile?.verificationStatus} />
        </div>
      )}

      {/* Top Controls + KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-pink-100 bg-white p-5 shadow-card flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-gray-500">Duty Status</span>
            <span className={`h-2.5 w-2.5 rounded-full ${profile?.isOnline ? 'bg-emerald-500' : 'bg-gray-300'}`} />
          </div>
          <button
            type="button"
            onClick={toggleOnline}
            disabled={!isApproved || busy}
            className={`mt-3 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold text-white transition ${
              profile?.isOnline ? 'bg-emerald-600 hover:bg-emerald-700' : 'pinkride-gradient hover:opacity-95'
            } disabled:opacity-50`}
          >
            <Power className="h-4 w-4" />
            {profile?.isOnline ? 'Online — Tap to Go Offline' : 'Offline — Tap to Go Online'}
          </button>
          {publicConfig?.enableGpsSimulation && isApproved && (
            <button
              type="button"
              onClick={toggleSimulation}
              className={`mt-2 flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                simulating
                  ? 'border-violet-300 bg-violet-50 text-pinkride-violet'
                  : 'border-pink-200 text-gray-600 hover:bg-pink-50'
              }`}
            >
              <Radio className="h-3.5 w-3.5" />
              {simulating ? 'Stop GPS Simulation' : 'GPS Simulation Mode'}
            </button>
          )}
        </div>

        <StatCard
          title="Today's Earnings"
          value={formatINR(earnings?.summary?.today || 0)}
          subtitle={`Weekly: ${formatINR(earnings?.summary?.weekly || 0)}`}
          icon={IndianRupee}
          accent="emerald"
        />
        <StatCard
          title="Completed Rides"
          value={profile?.totalCompletedRides || 0}
          subtitle={`Acceptance Rate: ${profile?.acceptanceRate ?? 100}%`}
          icon={CheckCircle2}
          accent="violet"
        />
        <StatCard
          title="Driver Rating"
          value={`${Number(profile?.averageRating || 5).toFixed(1)} ★`}
          subtitle={`${profile?.totalRatings || 0} passenger reviews`}
          icon={Star}
          accent="amber"
        />
      </div>

      {/* Main Grid: Active Ride / Incoming Requests + Map */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-4">
          {activeRide ? (
            <div className="rounded-3xl border border-pink-100 bg-white p-6 shadow-card space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-gray-500">Active Ride {activeRide.rideCode}</p>
                  <h2 className="text-lg font-bold text-gray-900">
                    {RIDE_STATUS_LABELS[activeRide.status] || activeRide.status}
                  </h2>
                </div>
                <StatusBadge status={activeRide.status} />
              </div>

              {activeRide.customerId && (
                <div className="rounded-2xl bg-pink-50/60 p-3 text-xs">
                  <p className="font-bold text-gray-900">Passenger: {activeRide.customerId.fullName}</p>
                  <p className="text-gray-600">{activeRide.customerId.mobile}</p>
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
                <span>Estimated Fare ({activeRide.paymentMethod})</span>
                <span className="font-bold text-pinkride-dark">
                  {formatINR(activeRide.finalFare || activeRide.estimatedFare)}
                </span>
              </div>

              <a
                href={`https://www.openstreetmap.org/directions?from=${currentLoc.lat},${currentLoc.lng}&to=${
                  activeRide.status === 'IN_PROGRESS'
                    ? `${activeRide.destination.lat},${activeRide.destination.lng}`
                    : `${activeRide.pickup.lat},${activeRide.pickup.lng}`
                }`}
                target="_blank"
                rel="noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-violet-200 py-2 text-xs font-semibold text-pinkride-violet hover:bg-violet-50"
              >
                <Navigation className="h-3.5 w-3.5" /> Open Turn-by-Turn Map Directions
              </a>

              <div className="space-y-2 pt-2">
                {activeRide.status === 'DRIVER_ASSIGNED' && (
                  <button
                    type="button"
                    onClick={() => handleRideAction(activeRide._id, 'arriving')}
                    disabled={busy}
                    className="w-full rounded-xl pinkride-gradient py-3 text-sm font-semibold text-white"
                  >
                    Start Heading to Pickup
                  </button>
                )}

                {['DRIVER_ASSIGNED', 'DRIVER_ARRIVING'].includes(activeRide.status) && (
                  <button
                    type="button"
                    onClick={() => handleRideAction(activeRide._id, 'arrive')}
                    disabled={busy}
                    className="w-full rounded-xl bg-gray-900 py-3 text-sm font-semibold text-white"
                  >
                    Mark Arrived at Pickup
                  </button>
                )}

                {activeRide.status === 'DRIVER_ARRIVED' && (
                  <div className="space-y-2 rounded-2xl bg-pink-50 p-4">
                    <label className="block text-xs font-bold text-gray-800">Enter Customer&apos;s 4-Digit Ride-Start OTP</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={6}
                        value={otpInput}
                        onChange={(e) => setOtpInput(e.target.value)}
                        placeholder="e.g. 4821"
                        className="flex-1 rounded-xl border border-pink-200 bg-white px-3 py-2 text-sm font-bold tracking-widest outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => handleRideAction(activeRide._id, 'start', { otp: otpInput })}
                        disabled={busy || otpInput.length < 4}
                        className="rounded-xl pinkride-gradient px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                      >
                        Verify &amp; Start
                      </button>
                    </div>
                  </div>
                )}

                {activeRide.status === 'IN_PROGRESS' && (
                  <button
                    type="button"
                    onClick={() => handleRideAction(activeRide._id, 'complete')}
                    disabled={busy}
                    className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-700"
                  >
                    Complete Ride
                  </button>
                )}

                {activeRide.status === 'COMPLETED' && activeRide.paymentMethod === 'CASH' && activeRide.paymentStatus !== 'PAID' && (
                  <button
                    type="button"
                    onClick={() => confirmCash(activeRide._id)}
                    disabled={busy}
                    className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white"
                  >
                    Confirm Cash Collected ({formatINR(activeRide.finalFare)})
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-3xl border border-pink-100 bg-white p-6 shadow-card space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-gray-900">Incoming Ride Requests</h2>
                <button onClick={loadAll} className="text-xs font-semibold text-pinkride-violet hover:underline">
                  Refresh
                </button>
              </div>
              {pendingRequests.length === 0 ? (
                <EmptyState
                  icon={Navigation}
                  title={profile?.isOnline ? 'Listening for Goa rides...' : 'You are offline'}
                  description={
                    profile?.isOnline
                      ? 'New passenger requests within 3–10 km will appear here in real time.'
                      : 'Go online above to start receiving nearby ride requests.'
                  }
                />
              ) : (
                pendingRequests.map((req) => {
                  const ride = req.rideId;
                  if (!ride) return null;
                  return (
                    <div key={req._id} className="rounded-2xl border border-pink-200 bg-pink-50/40 p-4 space-y-3">
                      <div className="flex justify-between items-start">
                        <span className="text-xs font-bold text-pinkride-pink">{ride.rideCode}</span>
                        <span className="text-base font-extrabold text-gray-900">{formatINR(ride.estimatedFare)}</span>
                      </div>
                      <p className="text-xs text-gray-700">
                        <strong>Pickup:</strong> {ride.pickup?.address}
                      </p>
                      <p className="text-xs text-gray-700">
                        <strong>Drop:</strong> {ride.destination?.address}
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleRideAction(ride._id, 'accept')}
                          disabled={busy}
                          className="flex-1 rounded-xl pinkride-gradient py-2 text-xs font-bold text-white"
                        >
                          Accept Ride
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRideAction(ride._id, 'reject')}
                          disabled={busy}
                          className="flex-1 rounded-xl border border-gray-200 bg-white py-2 text-xs font-semibold text-gray-700"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        <div className="lg:col-span-7">
          <MapView
            center={[currentLoc.lat, currentLoc.lng]}
            pickup={activeRide?.pickup}
            destination={activeRide?.destination}
            driverLocation={{ ...currentLoc, name: 'You' }}
            heightClass="h-[460px] lg:h-[560px]"
          />
        </div>
      </div>
    </div>
  );
}

function DriverRidesHistory() {
  const [rides, setRides] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/drivers/rides')
      .then(({ data }) => setRides(data.data || []))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSkeleton className="h-64 w-full" />;
  if (rides.length === 0) return <EmptyState icon={History} title="No trips yet" description="Completed trips will appear here." />;

  return (
    <div className="space-y-3">
      {rides.map((r) => (
        <div key={r._id} className="rounded-2xl border border-pink-100 bg-white p-5 shadow-card flex flex-wrap justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-pinkride-violet">{r.rideCode}</span>
              <StatusBadge status={r.status} />
            </div>
            <p className="mt-1 text-sm font-semibold text-gray-900">
              {r.pickup?.address} → {r.destination?.address}
            </p>
            <p className="text-xs text-gray-500">{formatISTDateTime(r.createdAt)}</p>
          </div>
          <p className="text-lg font-bold text-gray-900">{formatINR(r.finalFare || r.estimatedFare)}</p>
        </div>
      ))}
    </div>
  );
}

function DriverEarnings() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [payoutAmt, setPayoutAmt] = useState('');
  const [loading, setLoading] = useState(true);

  const load = () => {
    api
      .get('/drivers/earnings')
      .then((res) => setData(res.data.data))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const requestPayout = async (e) => {
    e.preventDefault();
    try {
      await api.post('/drivers/payouts', { amount: Number(payoutAmt) });
      toast.success('Payout request submitted!');
      setPayoutAmt('');
      load();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  if (loading) return <LoadingSkeleton className="h-64 w-full" />;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard title="Today" value={formatINR(data?.summary?.today || 0)} icon={IndianRupee} accent="emerald" />
        <StatCard title="This Week" value={formatINR(data?.summary?.weekly || 0)} icon={IndianRupee} accent="violet" />
        <StatCard title="This Month" value={formatINR(data?.summary?.monthly || 0)} icon={IndianRupee} accent="pink" />
      </div>

      <form onSubmit={requestPayout} className="rounded-2xl border border-pink-100 bg-white p-6 shadow-card flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-xs font-semibold text-gray-700 mb-1">Request Withdrawal / Payout (INR)</label>
          <input
            type="number"
            min={1}
            required
            value={payoutAmt}
            onChange={(e) => setPayoutAmt(e.target.value)}
            placeholder="e.g. 500"
            className="w-full rounded-xl border border-pink-200 px-3 py-2 text-sm"
          />
        </div>
        <button type="submit" className="rounded-xl pinkride-gradient px-5 py-2.5 text-sm font-semibold text-white">
          Request Payout
        </button>
      </form>

      <div className="rounded-2xl border border-pink-100 bg-white p-6 shadow-card space-y-3">
        <h3 className="text-base font-bold text-gray-900">Recent Earnings Ledger</h3>
        {(data?.records || []).length === 0 ? (
          <p className="text-xs text-gray-500">No earnings recorded yet.</p>
        ) : (
          data.records.map((rec) => (
            <div key={rec._id} className="flex items-center justify-between border-b border-pink-50 pb-2 text-xs">
              <div>
                <p className="font-semibold text-gray-900">Gross: {formatINR(rec.grossFare)} (Commission: {formatINR(rec.platformCommission)})</p>
                <p className="text-gray-500">{formatISTDateTime(rec.createdAt)}</p>
              </div>
              <span className="font-bold text-emerald-700">+{formatINR(rec.netEarning)}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function DriverDocuments() {
  const toast = useToast();
  const [docs, setDocs] = useState([]);
  const [docType, setDocType] = useState('DRIVING_LICENCE');
  const [docNum, setDocNum] = useState('');
  const [expiry, setExpiry] = useState('');
  const [file, setFile] = useState(null);

  const load = () => api.get('/drivers/profile').then(({ data }) => setDocs(data.data.documents || []));
  useEffect(() => {
    load();
  }, []);

  const upload = async (e) => {
    e.preventDefault();
    try {
      const fd = new FormData();
      fd.append('documentType', docType);
      if (docNum) fd.append('documentNumber', docNum);
      if (expiry) fd.append('expiryDate', expiry);
      if (file) fd.append('file', file);
      await api.post('/drivers/documents', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('Document uploaded for verification.');
      setDocNum('');
      setExpiry('');
      setFile(null);
      load();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <form onSubmit={upload} className="rounded-2xl border border-pink-100 bg-white p-6 shadow-card space-y-3 h-fit">
        <h2 className="text-base font-bold text-gray-900">Upload or Resubmit Document</h2>
        <select value={docType} onChange={(e) => setDocType(e.target.value)} className="w-full rounded-xl border border-pink-200 px-3 py-2 text-sm">
          <option value="DRIVING_LICENCE">Driving Licence</option>
          <option value="VEHICLE_RC">Vehicle RC</option>
          <option value="VEHICLE_PERMIT">Vehicle Permit</option>
          <option value="VEHICLE_INSURANCE">Vehicle Insurance</option>
        </select>
        <input
          type="text"
          placeholder="Document Number"
          value={docNum}
          onChange={(e) => setDocNum(e.target.value)}
          className="w-full rounded-xl border border-pink-200 px-3 py-2 text-sm"
        />
        <input
          type="date"
          value={expiry}
          onChange={(e) => setExpiry(e.target.value)}
          className="w-full rounded-xl border border-pink-200 px-3 py-2 text-sm"
        />
        <input type="file" onChange={(e) => setFile(e.target.files?.[0])} className="w-full text-xs" />
        <button type="submit" className="w-full rounded-xl pinkride-gradient py-2.5 text-sm font-semibold text-white">
          Upload Document
        </button>
      </form>

      <div className="space-y-3">
        {docs.map((d) => (
          <div key={d._id} className="rounded-2xl border border-pink-100 bg-white p-4 shadow-card flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-gray-900">{d.documentType.replace(/_/g, ' ')}</p>
              <p className="text-xs text-gray-500">
                No: {d.documentNumber || '—'} • Expiry: {formatISTDate(d.expiryDate)}
              </p>
            </div>
            <StatusBadge status={d.status} />
          </div>
        ))}
      </div>
    </div>
  );
}

function DriverSupport() {
  const toast = useToast();
  const [tickets, setTickets] = useState([]);
  const [form, setForm] = useState({ subject: '', category: 'GENERAL', description: '' });

  const load = () => api.get('/safety/support-tickets').then(({ data }) => setTickets(data.data || []));
  useEffect(() => {
    load();
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    await api.post('/safety/support-tickets', form);
    toast.success('Support ticket submitted!');
    setForm({ subject: '', category: 'GENERAL', description: '' });
    load();
  };

  return (
    <div className="max-w-2xl space-y-6">
      <form onSubmit={submit} className="rounded-2xl border border-pink-100 bg-white p-6 shadow-card space-y-3">
        <h2 className="text-base font-bold text-gray-900">Driver Support</h2>
        <input
          type="text"
          required
          placeholder="Subject"
          value={form.subject}
          onChange={(e) => setForm({ ...form, subject: e.target.value })}
          className="w-full rounded-xl border border-pink-200 px-3 py-2 text-sm"
        />
        <textarea
          rows={3}
          required
          placeholder="Describe your query or incident..."
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.target.value })}
          className="w-full rounded-xl border border-pink-200 px-3 py-2 text-sm"
        />
        <button type="submit" className="rounded-xl pinkride-gradient px-5 py-2 text-sm font-semibold text-white">
          Send to Support
        </button>
      </form>
      <div className="space-y-2">
        {tickets.map((t) => (
          <div key={t._id} className="rounded-2xl border border-pink-100 bg-white p-4 text-xs flex justify-between">
            <div>
              <p className="font-bold text-gray-900">{t.subject}</p>
              <p className="text-gray-600">{t.description}</p>
            </div>
            <StatusBadge status={t.status} />
          </div>
        ))}
      </div>
    </div>
  );
}

function DriverProfile() {
  const { user, refreshMe } = useAuth();
  const toast = useToast();
  const [address, setAddress] = useState('');
  const [upiId, setUpiId] = useState('');

  useEffect(() => {
    api.get('/drivers/profile').then(({ data }) => {
      setAddress(data.data.profile?.residentialAddress || '');
      setUpiId(data.data.profile?.upiId || '');
    });
  }, []);

  const save = async (e) => {
    e.preventDefault();
    try {
      await api.put('/drivers/profile', { residentialAddress: address, upiId });
      await refreshMe();
      toast.success('Driver profile updated!');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  return (
    <form onSubmit={save} className="max-w-xl rounded-3xl border border-pink-100 bg-white p-6 shadow-card space-y-4">
      <h2 className="text-lg font-bold text-gray-900">Driver Profile ({user?.fullName})</h2>
      <div>
        <label className="block text-xs font-semibold text-gray-600 mb-1">Residential Address</label>
        <input
          type="text"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          className="w-full rounded-xl border border-pink-200 px-3 py-2 text-sm"
        />
      </div>
      <div>
        <label className="block text-xs font-semibold text-gray-600 mb-1">UPI ID for Payouts</label>
        <input
          type="text"
          value={upiId}
          onChange={(e) => setUpiId(e.target.value)}
          className="w-full rounded-xl border border-pink-200 px-3 py-2 text-sm"
        />
      </div>
      <button type="submit" className="rounded-xl pinkride-gradient px-5 py-2.5 text-sm font-semibold text-white">
        Save Profile
      </button>
    </form>
  );
}

export default function DriverDashboard() {
  const [activeRideId, setActiveRideId] = useState(null);

  return (
    <DashboardLayout title="Driver Portal" navItems={DRIVER_NAV} activeRideId={activeRideId}>
      <Routes>
        <Route index element={<DriverHome onActiveRideChange={setActiveRideId} />} />
        <Route path="rides" element={<DriverRidesHistory />} />
        <Route path="earnings" element={<DriverEarnings />} />
        <Route path="documents" element={<DriverDocuments />} />
        <Route path="support" element={<DriverSupport />} />
        <Route path="profile" element={<DriverProfile />} />
      </Routes>
    </DashboardLayout>
  );
}
