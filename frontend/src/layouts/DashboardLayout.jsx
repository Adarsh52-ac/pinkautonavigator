import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { LogOut, Menu, ShieldAlert, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import LanguageSelector from '../components/LanguageSelector.jsx';
import NotificationBell from '../components/NotificationBell.jsx';
import SOSModal from '../components/SOSModal.jsx';

export default function DashboardLayout({ title, navItems = [], children, activeRideId = null }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sosOpen, setSosOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const mobileNav = navItems.slice(0, 4);

  return (
    <div className="min-h-screen bg-[#FFF7FC] text-[#1F2937] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-pink-100 bg-white">
        <div className="flex h-16 items-center gap-2.5 px-6 border-b border-pink-100">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl pinkride-gradient text-white font-bold shadow-glow">
              PR
            </span>
            <div>
              <p className="text-sm font-bold leading-none text-gray-900">PinkRide Goa</p>
              <p className="text-[10px] font-medium text-pinkride-pink mt-0.5 capitalize">{user?.role} Portal</p>
            </div>
          </Link>
        </div>

        <nav className="flex-1 space-y-1 p-4 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'pinkride-gradient text-white shadow-glow'
                      : 'text-gray-600 hover:bg-pink-50 hover:text-pinkride-pink'
                  }`
                }
              >
                {Icon && <Icon className="h-4 w-4 shrink-0" />}
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-pink-100 p-4 space-y-2">
          {user?.role !== 'admin' && (
            <button
              type="button"
              onClick={() => setSosOpen(true)}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-3.5 py-2.5 text-sm font-semibold text-white hover:bg-rose-700"
            >
              <ShieldAlert className="h-4 w-4" /> SOS Emergency
            </button>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium text-gray-600 hover:bg-rose-50 hover:text-rose-600"
          >
            <LogOut className="h-4 w-4" /> Logout
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/40" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-10 flex w-72 flex-col bg-white p-4 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-pink-100">
              <span className="text-base font-bold text-pinkride-dark">PinkRide Goa</span>
              <button onClick={() => setSidebarOpen(false)} className="rounded-lg p-1 text-gray-500">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="mt-4 flex-1 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                        isActive ? 'pinkride-gradient text-white' : 'text-gray-700 hover:bg-pink-50'
                      }`
                    }
                  >
                    {Icon && <Icon className="h-4 w-4" />}
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
            <button
              type="button"
              onClick={handleLogout}
              className="mt-4 flex w-full items-center gap-2 rounded-xl border border-rose-200 px-3.5 py-2.5 text-sm font-medium text-rose-600"
            >
              <LogOut className="h-4 w-4" /> Logout
            </button>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col lg:pl-64 pb-20 lg:pb-6">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-pink-100 bg-white/90 px-4 sm:px-6 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-xl border border-pink-100 p-2 text-gray-700 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-gray-900">{title}</h1>
              <p className="hidden sm:block text-xs text-gray-500">
                Welcome back, <span className="font-semibold text-pinkride-violet">{user?.fullName}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {user?.role !== 'admin' && (
              <button
                type="button"
                onClick={() => setSosOpen(true)}
                className="lg:hidden inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-2 text-xs font-bold text-white"
              >
                <ShieldAlert className="h-3.5 w-3.5" /> SOS
              </button>
            )}
            <LanguageSelector compact />
            <NotificationBell />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 z-30 flex items-center justify-around border-t border-pink-100 bg-white py-2 lg:hidden">
        {mobileNav.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 px-2 py-1 text-[11px] font-medium ${
                  isActive ? 'text-pinkride-pink' : 'text-gray-500'
                }`
              }
            >
              {Icon && <Icon className="h-5 w-5" />}
              <span className="truncate max-w-[70px]">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <SOSModal open={sosOpen} onClose={() => setSosOpen(false)} rideId={activeRideId} />
    </div>
  );
}
