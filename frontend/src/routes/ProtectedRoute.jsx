import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { LoadingSkeleton } from '../components/UI.jsx';

export function getDashboardPath(role) {
  if (role === 'admin') return '/admin';
  if (role === 'driver') return '/driver';
  return '/customer';
}

export function ProtectedRoute({ allowedRoles }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FFF7FC] p-6">
        <div className="w-full max-w-md space-y-4">
          <LoadingSkeleton className="h-10 w-48 mx-auto" />
          <LoadingSkeleton className="h-40 w-full" />
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getDashboardPath(user.role)} replace />;
  }

  return <Outlet />;
}

export function PublicOnlyRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) {
    return <Navigate to={getDashboardPath(user.role)} replace />;
  }
  return children;
}
