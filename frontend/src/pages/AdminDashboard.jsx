import { useCallback, useEffect, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Car,
  CreditCard,
  Download,
  IndianRupee,
  MapPin,
  Settings,
  ShieldAlert,
  Sliders,
  Tag,
  Users,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import DashboardLayout from '../layouts/DashboardLayout.jsx';
import { EmptyState, LoadingSkeleton, StatCard, StatusBadge } from '../components/UI.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api, getApiErrorMessage } from '../services/api.js';
import { API_URL } from '../utils/constants.js';
import { formatINR, formatISTDateTime } from '../utils/formatters.js';

const ADMIN_NAV = [
  { to: '/admin', label: 'Overview', icon: BarChart3, end: true },
  { to: '/admin/drivers', label: 'Drivers', icon: Car },
  { to: '/admin/customers', label: 'Customers', icon: Users },
  { to: '/admin/rides', label: 'Rides', icon: Activity },
  { to: '/admin/fares', label: 'Fares & Promos', icon: Sliders },
  { to: '/admin/finances', label: 'Finances', icon: CreditCard },
  { to: '/admin/areas', label: 'Service Areas', icon: MapPin },
  { to: '/admin/safety', label: 'Safety & Tickets', icon: ShieldAlert },
  { to: '/admin/audit', label: 'Audit & Settings', icon: Settings },
];

function AdminOverview() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/admin/dashboard')
      .then((res) => setData(res.data.data))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSkeleton className="h-96 w-full" />;
  const m = data?.metrics || {};
  const dailyData = (data?.charts?.dailyBookings || []).map((d) => ({
    day: d._id,
    rides: d.rides,
    revenue: d.revenue,
  }));

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Customers" value={m.totalCustomers || 0} icon={Users} accent="pink" />
        <StatCard
          title="Verified Drivers"
          value={`${m.verifiedDrivers || 0} / ${m.totalDrivers || 0}`}
          subtitle={`${m.onlineDrivers || 0} online • ${m.pendingDriverApplications || 0} pending`}
          icon={Car}
          accent="violet"
        />
        <StatCard
          title="Completed Rides"
          value={m.completedRides || 0}
          subtitle={`${m.activeRides || 0} active • ${m.cancelledRides || 0} cancelled`}
          icon={Activity}
          accent="emerald"
        />
        <StatCard
          title="Platform Revenue"
          value={formatINR(m.totalRevenue || 0)}
          subtitle={`Commission: ${formatINR(m.platformCommission || 0)}`}
          icon={IndianRupee}
          accent="amber"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-3xl border border-pink-100 bg-white p-6 shadow-card">
          <h2 className="text-base font-bold text-gray-900 mb-4">Daily Bookings &amp; Revenue (INR)</h2>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#FCE7F3" />
                <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="rides" fill="#EC4899" radius={[6, 6, 0, 0]} name="Rides" />
                <Bar dataKey="revenue" fill="#7C3AED" radius={[6, 6, 0, 0]} name="Revenue (₹)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-3xl border border-pink-100 bg-white p-6 shadow-card">
          <h2 className="text-base font-bold text-gray-900 mb-4">Popular Goa Pickup Locations</h2>
          {(data?.charts?.popularPickups || []).length === 0 ? (
            <p className="text-xs text-gray-500">No ride location data yet.</p>
          ) : (
            <div className="space-y-2.5">
              {data.charts.popularPickups.map((p) => (
                <div key={p._id} className="flex items-center justify-between rounded-xl bg-pink-50/50 px-4 py-2.5 text-xs">
                  <span className="font-semibold text-gray-800 truncate max-w-[75%]">{p._id}</span>
                  <span className="rounded-full bg-white px-2.5 py-0.5 font-bold text-pinkride-pink border border-pink-200">
                    {p.count} rides
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function AdminDrivers() {
  const toast = useToast();
  const [drivers, setDrivers] = useState([]);
  const [filter, setFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    api
      .get('/admin/drivers', { params: filter ? { status: filter } : {} })
      .then(({ data }) => setDrivers(data.data || []))
      .finally(() => setLoading(false));
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (id, action) => {
    let body = {};
    if (action === 'reject') {
      const reason = window.prompt('Enter rejection reason:');
      if (!reason) return;
      body = { reason };
    }
    try {
      await api.patch(`/admin/drivers/${id}/${action}`, body);
      toast.success(`Driver ${action}ed.`);
      load();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  if (loading) return <LoadingSkeleton className="h-64 w-full" />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {['', 'PENDING_VERIFICATION', 'APPROVED', 'REJECTED', 'SUSPENDED'].map((st) => (
          <button
            key={st || 'ALL'}
            onClick={() => setFilter(st)}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
              filter === st ? 'pinkride-gradient text-white' : 'bg-white border border-pink-200 text-gray-700'
            }`}
          >
            {st ? st.replace(/_/g, ' ') : 'All Drivers'}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {drivers.map((d) => (
          <div key={d._id} className="rounded-2xl border border-pink-100 bg-white p-5 shadow-card flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <p className="text-sm font-bold text-gray-900">{d.userId?.fullName}</p>
                <StatusBadge status={d.verificationStatus} />
                {d.isOnline && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">ONLINE</span>}
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                {d.userId?.email} • {d.userId?.mobile} • Licence: {d.drivingLicenceNumber}
              </p>
              <p className="text-xs text-gray-500">
                Rides: {d.totalCompletedRides} • Rating: {Number(d.averageRating || 5).toFixed(1)}★ • Docs: {d.documents?.length || 0}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {d.verificationStatus !== 'APPROVED' && (
                <button
                  onClick={() => act(d.userId._id, 'approve')}
                  className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  Approve
                </button>
              )}
              {d.verificationStatus !== 'REJECTED' && (
                <button
                  onClick={() => act(d.userId._id, 'reject')}
                  className="rounded-xl bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-600"
                >
                  Reject
                </button>
              )}
              {d.verificationStatus !== 'SUSPENDED' && (
                <button
                  onClick={() => act(d.userId._id, 'suspend')}
                  className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                >
                  Suspend
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function AdminCustomers() {
  const toast = useToast();
  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState('');

  const load = useCallback(() => {
    api.get('/admin/customers', { params: search ? { search } : {} }).then(({ data }) => setCustomers(data.data || []));
  }, [search]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleStatus = async (c) => {
    const next = c.accountStatus === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      await api.patch(`/admin/users/${c._id}/status`, { accountStatus: next });
      toast.success(`Customer status set to ${next}`);
      load();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-4">
      <input
        type="text"
        placeholder="Search customers by name, email, or mobile..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full max-w-md rounded-xl border border-pink-200 bg-white px-4 py-2.5 text-sm outline-none"
      />
      <div className="space-y-3">
        {customers.map((c) => (
          <div key={c._id} className="rounded-2xl border border-pink-100 bg-white p-4 shadow-card flex items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <p className="text-sm font-bold text-gray-900">{c.fullName}</p>
                <StatusBadge status={c.accountStatus} />
              </div>
              <p className="text-xs text-gray-500">{c.email} • {c.mobile}</p>
            </div>
            <button
              onClick={() => toggleStatus(c)}
              className="rounded-xl border border-pink-200 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-pink-50"
            >
              {c.accountStatus === 'ACTIVE' ? 'Suspend' : 'Activate'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function AdminRides() {
  const toast = useToast();
  const [rides, setRides] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');

  const load = useCallback(() => {
    api.get('/admin/rides', { params: statusFilter ? { status: statusFilter } : {} }).then(({ data }) => setRides(data.data || []));
  }, [statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const interveneCancel = async (id) => {
    const reason = window.prompt('Admin intervention cancellation reason:');
    if (!reason) return;
    try {
      await api.post(`/admin/rides/${id}/intervene`, { action: 'FORCE_CANCEL', reason });
      toast.info('Ride force-cancelled with audit log.');
      load();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {['', 'SEARCHING_DRIVER', 'DRIVER_ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'].map((st) => (
          <button
            key={st || 'ALL'}
            onClick={() => setStatusFilter(st)}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
              statusFilter === st ? 'pinkride-gradient text-white' : 'bg-white border border-pink-200 text-gray-700'
            }`}
          >
            {st ? st.replace(/_/g, ' ') : 'All Rides'}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {rides.map((r) => (
          <div key={r._id} className="rounded-2xl border border-pink-100 bg-white p-4 shadow-card flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-pinkride-violet">{r.rideCode}</span>
                <StatusBadge status={r.status} />
              </div>
              <p className="text-sm font-semibold text-gray-900 mt-1">
                {r.pickup?.address} → {r.destination?.address}
              </p>
              <p className="text-xs text-gray-500">
                Customer: {r.customerId?.fullName} • Driver: {r.driverId?.fullName || 'Unassigned'} • {formatISTDateTime(r.createdAt)}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-base font-bold text-gray-900">{formatINR(r.finalFare || r.estimatedFare)}</span>
              {!['COMPLETED', 'CANCELLED'].includes(r.status) && (
                <button
                  onClick={() => interveneCancel(r._id)}
                  className="rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Force Cancel
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function AdminFaresPromos() {
  const toast = useToast();
  const [fare, setFare] = useState({
    baseFare: 30,
    perKmRate: 15,
    perMinRate: 1,
    minimumFare: 50,
    platformCommissionPercent: 15,
    cancellationFee: 20,
    waitingChargePerMin: 2,
  });
  const [promos, setPromos] = useState([]);
  const [promoForm, setPromoForm] = useState({ code: '', discountType: 'FLAT', discountValue: 20, maxDiscount: 50 });

  const load = () => {
    api.get('/admin/fares').then(({ data }) => {
      if (data.data?.global) setFare(data.data.global);
    });
    api.get('/admin/promos').then(({ data }) => setPromos(data.data || []));
  };

  useEffect(() => {
    load();
  }, []);

  const saveFare = async (e) => {
    e.preventDefault();
    try {
      await api.put('/admin/fares', fare);
      toast.success('Fare configuration updated!');
      load();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const createPromo = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/promos', promoForm);
      toast.success('Promo code created!');
      setPromoForm({ code: '', discountType: 'FLAT', discountValue: 20, maxDiscount: 50 });
      load();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <form onSubmit={saveFare} className="rounded-3xl border border-pink-100 bg-white p-6 shadow-card space-y-4">
        <h2 className="text-base font-bold text-gray-900">Configurable Platform Fare Rates (INR)</h2>
        <div className="grid gap-3 sm:grid-cols-2 text-xs">
          {[
            ['baseFare', 'Base Fare (₹)'],
            ['perKmRate', 'Per Km Rate (₹)'],
            ['perMinRate', 'Per Minute Rate (₹)'],
            ['minimumFare', 'Minimum Fare (₹)'],
            ['platformCommissionPercent', 'Commission (%)'],
            ['cancellationFee', 'Cancellation Fee (₹)'],
          ].map(([k, label]) => (
            <div key={k}>
              <label className="block font-semibold text-gray-600 mb-1">{label}</label>
              <input
                type="number"
                value={fare[k] ?? 0}
                onChange={(e) => setFare({ ...fare, [k]: Number(e.target.value) })}
                className="w-full rounded-xl border border-pink-200 px-3 py-2 text-sm"
              />
            </div>
          ))}
        </div>
        <button type="submit" className="rounded-xl pinkride-gradient px-5 py-2.5 text-sm font-semibold text-white">
          Save Fare Version
        </button>
      </form>

      <div className="rounded-3xl border border-pink-100 bg-white p-6 shadow-card space-y-4">
        <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
          <Tag className="h-4 w-4 text-pinkride-pink" /> Promotional Codes
        </h2>
        <form onSubmit={createPromo} className="grid gap-2 sm:grid-cols-3">
          <input
            type="text"
            required
            placeholder="CODE (e.g. GOA20)"
            value={promoForm.code}
            onChange={(e) => setPromoForm({ ...promoForm, code: e.target.value.toUpperCase() })}
            className="rounded-xl border border-pink-200 px-3 py-2 text-xs"
          />
          <input
            type="number"
            required
            placeholder="Value (₹)"
            value={promoForm.discountValue}
            onChange={(e) => setPromoForm({ ...promoForm, discountValue: Number(e.target.value) })}
            className="rounded-xl border border-pink-200 px-3 py-2 text-xs"
          />
          <button type="submit" className="rounded-xl bg-gray-900 px-3 py-2 text-xs font-semibold text-white">
            Add Promo
          </button>
        </form>
        <div className="space-y-2">
          {promos.map((p) => (
            <div key={p._id} className="flex items-center justify-between rounded-xl bg-pink-50/50 px-3 py-2 text-xs">
              <span className="font-bold text-pinkride-dark">
                {p.code} ({p.discountType}: {p.discountValue})
              </span>
              <button
                onClick={() => api.patch(`/admin/promos/${p._id}/toggle`).then(load)}
                className={`rounded-lg px-2.5 py-1 font-semibold ${p.isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-200 text-gray-600'}`}
              >
                {p.isActive ? 'Active' : 'Disabled'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function AdminFinances() {
  const toast = useToast();
  const [payments, setPayments] = useState([]);
  const [payouts, setPayouts] = useState([]);

  const load = () => {
    api.get('/admin/payments').then(({ data }) => setPayments(data.data || []));
    api.get('/admin/payouts').then(({ data }) => setPayouts(data.data || []));
  };

  useEffect(() => {
    load();
  }, []);

  const exportCsv = () => {
    const token = localStorage.getItem('pinkride_access_token');
    fetch(`${API_URL}/admin/reports?format=csv`, { headers: { Authorization: `Bearer ${token}` } })
      .then((res) => res.blob())
      .then((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'pinkride-goa-financial-report.csv';
        a.click();
        URL.revokeObjectURL(url);
      });
  };

  const processPayout = async (id, status) => {
    try {
      await api.patch(`/admin/payouts/${id}`, { status });
      toast.success(`Payout ${status.toLowerCase()}.`);
      load();
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button
          onClick={exportCsv}
          className="inline-flex items-center gap-2 rounded-xl pinkride-gradient px-4 py-2 text-xs font-semibold text-white"
        >
          <Download className="h-4 w-4" /> Export Financial CSV
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-pink-100 bg-white p-5 shadow-card space-y-3">
          <h2 className="text-base font-bold text-gray-900">Recent Payments</h2>
          {payments.slice(0, 10).map((p) => (
            <div key={p._id} className="flex items-center justify-between border-b border-pink-50 pb-2 text-xs">
              <div>
                <p className="font-bold">{p.transactionId}</p>
                <p className="text-gray-500">{p.method} • {formatISTDateTime(p.createdAt)}</p>
              </div>
              <div className="text-right">
                <p className="font-bold">{formatINR(p.amount)}</p>
                <StatusBadge status={p.status} />
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-pink-100 bg-white p-5 shadow-card space-y-3">
          <h2 className="text-base font-bold text-gray-900">Driver Payout Requests</h2>
          {payouts.length === 0 ? (
            <p className="text-xs text-gray-500">No payout requests yet.</p>
          ) : (
            payouts.map((po) => (
              <div key={po._id} className="flex items-center justify-between border-b border-pink-50 pb-2 text-xs">
                <div>
                  <p className="font-bold">{po.driverId?.fullName || 'Driver'} — {formatINR(po.amount)}</p>
                  <StatusBadge status={po.status} />
                </div>
                {po.status === 'PENDING' && (
                  <div className="flex gap-1.5">
                    <button onClick={() => processPayout(po._id, 'PAID')} className="rounded-lg bg-emerald-600 px-2.5 py-1 text-white font-semibold">
                      Mark Paid
                    </button>
                    <button onClick={() => processPayout(po._id, 'REJECTED')} className="rounded-lg bg-rose-600 px-2.5 py-1 text-white font-semibold">
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function AdminServiceAreas() {
  const { publicConfig, loadPublicConfig } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ name: '', district: 'North Goa', lat: 15.5, lng: 73.8, radiusKm: 12 });

  const addArea = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/service-areas', form);
      await loadPublicConfig();
      toast.success('Goa service area added!');
      setForm({ name: '', district: 'North Goa', lat: 15.5, lng: 73.8, radiusKm: 12 });
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    }
  };

  const removeArea = async (id) => {
    await api.delete(`/admin/service-areas/${id}`);
    await loadPublicConfig();
    toast.info('Service area removed.');
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <form onSubmit={addArea} className="rounded-2xl border border-pink-100 bg-white p-6 shadow-card space-y-3 h-fit">
        <h2 className="text-base font-bold text-gray-900">Add Goa Service Area</h2>
        <input
          type="text"
          required
          placeholder="Area Name (e.g. Anjuna)"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          className="w-full rounded-xl border border-pink-200 px-3 py-2 text-sm"
        />
        <div className="grid grid-cols-3 gap-2">
          <input
            type="number"
            step="0.0001"
            value={form.lat}
            onChange={(e) => setForm({ ...form, lat: Number(e.target.value) })}
            className="rounded-xl border border-pink-200 px-3 py-2 text-xs"
            placeholder="Lat"
          />
          <input
            type="number"
            step="0.0001"
            value={form.lng}
            onChange={(e) => setForm({ ...form, lng: Number(e.target.value) })}
            className="rounded-xl border border-pink-200 px-3 py-2 text-xs"
            placeholder="Lng"
          />
          <input
            type="number"
            value={form.radiusKm}
            onChange={(e) => setForm({ ...form, radiusKm: Number(e.target.value) })}
            className="rounded-xl border border-pink-200 px-3 py-2 text-xs"
            placeholder="Radius km"
          />
        </div>
        <button type="submit" className="rounded-xl pinkride-gradient px-5 py-2.5 text-sm font-semibold text-white">
          Add Area
        </button>
      </form>

      <div className="space-y-2">
        {(publicConfig?.serviceAreas || []).map((area) => (
          <div key={area._id || area.name} className="rounded-2xl border border-pink-100 bg-white p-4 shadow-card flex items-center justify-between text-xs">
            <div>
              <p className="font-bold text-gray-900">{area.name}</p>
              <p className="text-gray-500">{area.district} • Radius {area.radiusKm} km</p>
            </div>
            {area._id && (
              <button onClick={() => removeArea(area._id)} className="font-semibold text-rose-600 hover:underline">
                Remove
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function AdminSafety() {
  const toast = useToast();
  const [sosReports, setSosReports] = useState([]);
  const [tickets, setTickets] = useState([]);

  const load = () => {
    api.get('/admin/sos-reports').then(({ data }) => setSosReports(data.data || []));
    api.get('/admin/support-tickets').then(({ data }) => setTickets(data.data || []));
  };

  useEffect(() => {
    load();
  }, []);

  const resolveSos = async (id) => {
    await api.patch(`/admin/sos-reports/${id}`, { status: 'RESOLVED', resolutionNotes: 'Resolved by Admin' });
    toast.success('SOS marked resolved.');
    load();
  };

  const resolveTicket = async (id) => {
    await api.patch(`/admin/support-tickets/${id}`, { status: 'RESOLVED', adminResponse: 'Resolved by PinkRide Support' });
    toast.success('Support ticket resolved.');
    load();
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="rounded-2xl border border-pink-100 bg-white p-5 shadow-card space-y-3">
        <h2 className="text-base font-bold text-gray-900">Emergency SOS Reports</h2>
        {sosReports.length === 0 ? (
          <EmptyState icon={ShieldAlert} title="No SOS incidents" description="All clear across Goa!" />
        ) : (
          sosReports.map((s) => (
            <div key={s._id} className="rounded-xl border border-rose-100 bg-rose-50/40 p-3 text-xs flex justify-between items-center">
              <div>
                <p className="font-bold text-gray-900">{s.userId?.fullName} ({s.userRole})</p>
                <p className="text-gray-600">{s.message}</p>
              </div>
              {s.status !== 'RESOLVED' ? (
                <button onClick={() => resolveSos(s._id)} className="rounded-lg bg-gray-900 px-3 py-1.5 text-white font-semibold">
                  Resolve
                </button>
              ) : (
                <StatusBadge status="RESOLVED" />
              )}
            </div>
          ))
        )}
      </div>

      <div className="rounded-2xl border border-pink-100 bg-white p-5 shadow-card space-y-3">
        <h2 className="text-base font-bold text-gray-900">Support Tickets</h2>
        {tickets.map((t) => (
          <div key={t._id} className="rounded-xl border border-pink-100 p-3 text-xs flex justify-between items-center">
            <div>
              <p className="font-bold text-gray-900">{t.subject}</p>
              <p className="text-gray-600">{t.description}</p>
            </div>
            {t.status !== 'RESOLVED' ? (
              <button onClick={() => resolveTicket(t._id)} className="rounded-lg bg-pinkride-violet px-3 py-1.5 text-white font-semibold">
                Resolve
              </button>
            ) : (
              <StatusBadge status="RESOLVED" />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function AdminAuditLogs() {
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    api.get('/admin/audit-logs').then(({ data }) => setLogs(data.data || []));
  }, []);

  return (
    <div className="rounded-2xl border border-pink-100 bg-white p-5 shadow-card space-y-2">
      <h2 className="text-base font-bold text-gray-900 mb-3">System Audit Logs</h2>
      {logs.map((l) => (
        <div key={l._id} className="flex flex-wrap justify-between border-b border-pink-50 pb-2 text-xs">
          <span>
            <strong className="text-pinkride-violet">{l.action}</strong> on {l.entityType}
          </span>
          <span className="text-gray-400">{formatISTDateTime(l.createdAt)}</span>
        </div>
      ))}
    </div>
  );
}

export default function AdminDashboard() {
  return (
    <DashboardLayout title="Admin Control Center" navItems={ADMIN_NAV}>
      <Routes>
        <Route index element={<AdminOverview />} />
        <Route path="drivers" element={<AdminDrivers />} />
        <Route path="customers" element={<AdminCustomers />} />
        <Route path="rides" element={<AdminRides />} />
        <Route path="fares" element={<AdminFaresPromos />} />
        <Route path="finances" element={<AdminFinances />} />
        <Route path="areas" element={<AdminServiceAreas />} />
        <Route path="safety" element={<AdminSafety />} />
        <Route path="audit" element={<AdminAuditLogs />} />
      </Routes>
    </DashboardLayout>
  );
}
