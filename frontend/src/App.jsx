import { Navigate, Route, Routes } from 'react-router-dom';
import LandingPage from './pages/LandingPage.jsx';
import { PrivacyPage, TermsPage } from './pages/LegalPages.jsx';
import {
  ForgotPasswordPage,
  LoginPage,
  RegisterCustomerPage,
  RegisterDriverPage,
  ResetPasswordPage,
} from './pages/AuthPages.jsx';
import SharedTripPage from './pages/SharedTripPage.jsx';
import CustomerDashboard from './pages/CustomerDashboard.jsx';
import DriverDashboard from './pages/DriverDashboard.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import { ProtectedRoute, PublicOnlyRoute } from './routes/ProtectedRoute.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/terms" element={<TermsPage />} />
      <Route path="/privacy" element={<PrivacyPage />} />
      <Route path="/shared-trip/:token" element={<SharedTripPage />} />

      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <LoginPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/register/customer"
        element={
          <PublicOnlyRoute>
            <RegisterCustomerPage />
          </PublicOnlyRoute>
        }
      />
      <Route
        path="/register/driver"
        element={
          <PublicOnlyRoute>
            <RegisterDriverPage />
          </PublicOnlyRoute>
        }
      />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      <Route element={<ProtectedRoute allowedRoles={['customer']} />}>
        <Route path="/customer/*" element={<CustomerDashboard />} />
      </Route>

      <Route element={<ProtectedRoute allowedRoles={['driver']} />}>
        <Route path="/driver/*" element={<DriverDashboard />} />
      </Route>

      <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
        <Route path="/admin/*" element={<AdminDashboard />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
