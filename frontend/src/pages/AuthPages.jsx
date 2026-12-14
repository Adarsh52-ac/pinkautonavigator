import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, KeyRound, ShieldCheck, Upload } from 'lucide-react';
import PublicNavbar from '../components/PublicNavbar.jsx';
import PublicFooter from '../components/PublicFooter.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api, getApiErrorMessage } from '../services/api.js';
import { getDashboardPath } from '../routes/ProtectedRoute.jsx';

export function LoginPage() {
  const { login, publicConfig } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const loggedUser = await login(identifier, password);
      toast.success(`Welcome back, ${loggedUser.fullName}!`);
      navigate(getDashboardPath(loggedUser.role), { replace: true });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Invalid credentials'));
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (email, pass) => {
    setIdentifier(email);
    setPassword(pass);
  };

  return (
    <div className="min-h-screen bg-[#FFF7FC] flex flex-col">
      <PublicNavbar />
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-3xl border border-pink-100 bg-white p-8 shadow-card">
          <div className="text-center">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl pinkride-gradient text-white font-bold shadow-glow">
              PR
            </span>
            <h1 className="mt-4 text-2xl font-bold text-gray-900">Sign in to PinkRide Goa</h1>
            <p className="mt-1 text-sm text-gray-500">Use your email or 10-digit mobile number</p>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Email or Mobile Number</label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="email@example.com or 9876543210"
                className="w-full rounded-xl border border-pink-200 px-4 py-2.5 text-sm outline-none focus:border-pinkride-pink"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Password</label>
              <div className="relative">
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-pink-200 px-4 py-2.5 pr-10 text-sm outline-none focus:border-pinkride-pink"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-3 top-2.5 text-gray-400 hover:text-gray-600"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex justify-end">
              <Link to="/forgot-password" className="text-xs font-medium text-pinkride-violet hover:underline">
                Forgot password?
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl pinkride-gradient py-3 text-sm font-semibold text-white shadow-glow hover:opacity-95 disabled:opacity-60"
            >
              {loading ? 'Signing in...' : 'Login'}
            </button>
          </form>

          {publicConfig?.demoMode && (
            <div className="mt-6 rounded-2xl border border-violet-200 bg-violet-50/70 p-4">
              <p className="text-xs font-bold text-pinkride-dark">Development Demo Quick-Fill</p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => fillDemo('customer1@pinkridegoa.in', 'Customer@123')}
                  className="rounded-lg bg-white px-2 py-1.5 text-xs font-semibold text-pinkride-pink border border-pink-200 hover:bg-pink-50"
                >
                  Customer
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('driver1@pinkridegoa.in', 'Driver@123')}
                  className="rounded-lg bg-white px-2 py-1.5 text-xs font-semibold text-pinkride-violet border border-violet-200 hover:bg-violet-50"
                >
                  Driver
                </button>
                <button
                  type="button"
                  onClick={() => fillDemo('admin@pinkridegoa.in', 'Admin@PinkRide2025!')}
                  className="rounded-lg bg-white px-2 py-1.5 text-xs font-semibold text-gray-800 border border-gray-200 hover:bg-gray-50"
                >
                  Admin
                </button>
              </div>
            </div>
          )}

          <div className="mt-6 text-center text-xs text-gray-500 space-y-1">
            <p>
              New passenger?{' '}
              <Link to="/register/customer" className="font-semibold text-pinkride-pink hover:underline">
                Create Customer Account
              </Link>
            </p>
            <p>
              Woman auto-rickshaw driver?{' '}
              <Link to="/register/driver" className="font-semibold text-pinkride-violet hover:underline">
                Apply as Driver
              </Link>
            </p>
          </div>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}

export function RegisterCustomerPage() {
  const { persistSession } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    mobile: '',
    password: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
  });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post('/auth/register/customer', form);
      persistSession(data.data);
      toast.success('Account created! Welcome to PinkRide Goa.');
      navigate('/customer', { replace: true });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Registration failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF7FC] flex flex-col">
      <PublicNavbar />
      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-lg rounded-3xl border border-pink-100 bg-white p-8 shadow-card">
          <h1 className="text-2xl font-bold text-gray-900">Create Customer Account</h1>
          <p className="mt-1 text-sm text-gray-500">Book safe, verified women-driven auto-rickshaws across Goa.</p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="w-full rounded-xl border border-pink-200 px-4 py-2.5 text-sm outline-none focus:border-pinkride-pink"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full rounded-xl border border-pink-200 px-4 py-2.5 text-sm outline-none focus:border-pinkride-pink"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Mobile (10 digits)</label>
                <input
                  type="tel"
                  required
                  pattern="[6-9][0-9]{9}"
                  placeholder="9876543210"
                  value={form.mobile}
                  onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                  className="w-full rounded-xl border border-pink-200 px-4 py-2.5 text-sm outline-none focus:border-pinkride-pink"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">Password (min 8 chars)</label>
              <input
                type="password"
                required
                minLength={8}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full rounded-xl border border-pink-200 px-4 py-2.5 text-sm outline-none focus:border-pinkride-pink"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2 pt-2 border-t border-pink-50">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Emergency Contact Name (Optional)</label>
                <input
                  type="text"
                  value={form.emergencyContactName}
                  onChange={(e) => setForm({ ...form, emergencyContactName: e.target.value })}
                  className="w-full rounded-xl border border-pink-200 px-4 py-2.5 text-sm outline-none focus:border-pinkride-pink"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">Emergency Contact Phone</label>
                <input
                  type="tel"
                  value={form.emergencyContactPhone}
                  onChange={(e) => setForm({ ...form, emergencyContactPhone: e.target.value })}
                  className="w-full rounded-xl border border-pink-200 px-4 py-2.5 text-sm outline-none focus:border-pinkride-pink"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl pinkride-gradient py-3 text-sm font-semibold text-white shadow-glow hover:opacity-95 disabled:opacity-60"
            >
              {loading ? 'Creating account...' : 'Register as Customer'}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-gray-500">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-pinkride-pink hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}

export function RegisterDriverPage() {
  const { persistSession } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    mobile: '',
    password: '',
    residentialAddress: '',
    drivingLicenceNumber: '',
    drivingLicenceExpiry: '',
    vehicleRegistrationNumber: '',
    vehicleModel: 'Bajaj RE Compact',
    permitNumber: '',
    permitExpiry: '',
    insuranceNumber: '',
    insuranceExpiry: '',
    upiId: '',
  });
  const [files, setFiles] = useState({});
  const [loading, setLoading] = useState(false);

  const handleFile = (key, file) => {
    if (file) setFiles((prev) => ({ ...prev, [key]: file }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        if (v) fd.append(k, v);
      });
      Object.entries(files).forEach(([k, f]) => {
        if (f) fd.append(k, f);
      });

      const { data } = await api.post('/auth/register/driver', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      persistSession(data.data);
      toast.success('Driver application submitted! Pending admin verification.');
      navigate('/driver', { replace: true });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Driver registration failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF7FC] flex flex-col">
      <PublicNavbar />
      <main className="flex-1 mx-auto max-w-3xl w-full px-4 py-10">
        <div className="rounded-3xl border border-pink-100 bg-white p-6 sm:p-8 shadow-card">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl pinkride-gradient text-white">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Become a PinkRide Goa Woman Driver</h1>
              <p className="text-sm text-gray-500">Submit your licence and auto-rickshaw documents for admin verification.</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <input
                type="text"
                required
                placeholder="Full Name"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="rounded-xl border border-pink-200 px-4 py-2.5 text-sm outline-none focus:border-pinkride-pink"
              />
              <input
                type="email"
                required
                placeholder="Email Address"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="rounded-xl border border-pink-200 px-4 py-2.5 text-sm outline-none focus:border-pinkride-pink"
              />
              <input
                type="tel"
                required
                pattern="[6-9][0-9]{9}"
                placeholder="10-digit Mobile (e.g. 9823012345)"
                value={form.mobile}
                onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                className="rounded-xl border border-pink-200 px-4 py-2.5 text-sm outline-none focus:border-pinkride-pink"
              />
              <input
                type="password"
                required
                minLength={8}
                placeholder="Password (min 8 characters)"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="rounded-xl border border-pink-200 px-4 py-2.5 text-sm outline-none focus:border-pinkride-pink"
              />
            </div>

            <input
              type="text"
              required
              placeholder="Residential Address in Goa"
              value={form.residentialAddress}
              onChange={(e) => setForm({ ...form, residentialAddress: e.target.value })}
              className="w-full rounded-xl border border-pink-200 px-4 py-2.5 text-sm outline-none focus:border-pinkride-pink"
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Driving Licence Number</label>
                <input
                  type="text"
                  required
                  placeholder="GA07-20210012345"
                  value={form.drivingLicenceNumber}
                  onChange={(e) => setForm({ ...form, drivingLicenceNumber: e.target.value })}
                  className="w-full rounded-xl border border-pink-200 px-4 py-2.5 text-sm outline-none focus:border-pinkride-pink"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Licence Expiry Date</label>
                <input
                  type="date"
                  required
                  value={form.drivingLicenceExpiry}
                  onChange={(e) => setForm({ ...form, drivingLicenceExpiry: e.target.value })}
                  className="w-full rounded-xl border border-pink-200 px-4 py-2.5 text-sm outline-none focus:border-pinkride-pink"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Auto-Rickshaw Reg. Number</label>
                <input
                  type="text"
                  required
                  placeholder="GA-07-T-1234"
                  value={form.vehicleRegistrationNumber}
                  onChange={(e) => setForm({ ...form, vehicleRegistrationNumber: e.target.value })}
                  className="w-full rounded-xl border border-pink-200 px-4 py-2.5 text-sm outline-none focus:border-pinkride-pink"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">UPI ID for Payouts (Optional)</label>
                <input
                  type="text"
                  placeholder="name@upi"
                  value={form.upiId}
                  onChange={(e) => setForm({ ...form, upiId: e.target.value })}
                  className="w-full rounded-xl border border-pink-200 px-4 py-2.5 text-sm outline-none focus:border-pinkride-pink"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Permit Number</label>
                <input
                  type="text"
                  required
                  value={form.permitNumber}
                  onChange={(e) => setForm({ ...form, permitNumber: e.target.value })}
                  className="w-full rounded-xl border border-pink-200 px-4 py-2.5 text-sm outline-none focus:border-pinkride-pink"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Permit Expiry Date</label>
                <input
                  type="date"
                  required
                  value={form.permitExpiry}
                  onChange={(e) => setForm({ ...form, permitExpiry: e.target.value })}
                  className="w-full rounded-xl border border-pink-200 px-4 py-2.5 text-sm outline-none focus:border-pinkride-pink"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Insurance Policy Number</label>
                <input
                  type="text"
                  required
                  value={form.insuranceNumber}
                  onChange={(e) => setForm({ ...form, insuranceNumber: e.target.value })}
                  className="w-full rounded-xl border border-pink-200 px-4 py-2.5 text-sm outline-none focus:border-pinkride-pink"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Insurance Expiry Date</label>
                <input
                  type="date"
                  required
                  value={form.insuranceExpiry}
                  onChange={(e) => setForm({ ...form, insuranceExpiry: e.target.value })}
                  className="w-full rounded-xl border border-pink-200 px-4 py-2.5 text-sm outline-none focus:border-pinkride-pink"
                />
              </div>
            </div>

            <div className="rounded-2xl border border-pink-100 bg-pink-50/40 p-4">
              <p className="text-xs font-bold text-gray-800 mb-3 flex items-center gap-1.5">
                <Upload className="h-4 w-4 text-pinkride-pink" /> Verification Documents (Images or PDF)
              </p>
              <div className="grid gap-3 sm:grid-cols-2 text-xs">
                {[
                  ['profilePhoto', 'Driver Profile Photo'],
                  ['vehiclePhoto', 'Auto-Rickshaw Photo'],
                  ['drivingLicenceDoc', 'Driving Licence Document'],
                  ['vehicleRcDoc', 'Vehicle RC Document'],
                  ['vehiclePermitDoc', 'Vehicle Permit Document'],
                  ['vehicleInsuranceDoc', 'Insurance Document'],
                ].map(([field, label]) => (
                  <label key={field} className="block rounded-xl border border-pink-200 bg-white p-2.5 cursor-pointer">
                    <span className="font-semibold text-gray-700 block mb-1">{label}</span>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      onChange={(e) => handleFile(field, e.target.files?.[0])}
                      className="w-full text-[11px] text-gray-500"
                    />
                  </label>
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl pinkride-gradient py-3 text-sm font-semibold text-white shadow-glow hover:opacity-95 disabled:opacity-60"
            >
              {loading ? 'Submitting Application...' : 'Submit Driver Application'}
            </button>
          </form>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}

export function ForgotPasswordPage() {
  const toast = useToast();
  const [identifier, setIdentifier] = useState('');
  const [devToken, setDevToken] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { identifier });
      toast.success(data.message || 'Password reset instructions sent.');
      if (data.data?.devResetToken) {
        setDevToken(data.data.devResetToken);
      }
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF7FC] flex flex-col">
      <PublicNavbar />
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-3xl border border-pink-100 bg-white p-8 shadow-card">
          <KeyRound className="h-10 w-10 text-pinkride-pink mx-auto" />
          <h1 className="mt-3 text-xl font-bold text-center text-gray-900">Forgot Password</h1>
          <p className="mt-1 text-center text-xs text-gray-500">Enter your registered email or mobile number.</p>
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <input
              type="text"
              required
              placeholder="Email or mobile number"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="w-full rounded-xl border border-pink-200 px-4 py-2.5 text-sm outline-none focus:border-pinkride-pink"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl pinkride-gradient py-3 text-sm font-semibold text-white"
            >
              {loading ? 'Sending...' : 'Request Reset Token'}
            </button>
          </form>

          {devToken && (
            <div className="mt-4 rounded-xl bg-violet-50 border border-violet-200 p-3 text-xs">
              <p className="font-semibold text-pinkride-dark">Development Reset Token:</p>
              <code className="block break-all mt-1 text-pinkride-violet">{devToken}</code>
              <Link to={`/reset-password?token=${devToken}`} className="mt-2 inline-block font-semibold text-pinkride-pink underline">
                Continue to Reset Password →
              </Link>
            </div>
          )}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}

export function ResetPasswordPage() {
  const toast = useToast();
  const navigate = useNavigate();
  const params = new URLSearchParams(window.location.search);
  const [token, setToken] = useState(params.get('token') || '');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { token, newPassword });
      toast.success('Password reset successful! Please sign in.');
      navigate('/login');
    } catch (err) {
      toast.error(getApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF7FC] flex flex-col">
      <PublicNavbar />
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-3xl border border-pink-100 bg-white p-8 shadow-card">
          <h1 className="text-xl font-bold text-gray-900 text-center">Reset Password</h1>
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <input
              type="text"
              required
              placeholder="Reset Token"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className="w-full rounded-xl border border-pink-200 px-4 py-2.5 text-sm outline-none focus:border-pinkride-pink"
            />
            <input
              type="password"
              required
              minLength={8}
              placeholder="New Password (min 8 chars)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-xl border border-pink-200 px-4 py-2.5 text-sm outline-none focus:border-pinkride-pink"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl pinkride-gradient py-3 text-sm font-semibold text-white"
            >
              {loading ? 'Updating...' : 'Reset Password'}
            </button>
          </form>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
