import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useI18n } from '../context/I18nContext.jsx';
import LanguageSelector from './LanguageSelector.jsx';
import { getDashboardPath } from '../routes/ProtectedRoute.jsx';

export default function PublicNavbar() {
  const { user } = useAuth();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);

  const links = [
    { label: t('nav.home'), href: '/#home' },
    { label: t('nav.about'), href: '/#about' },
    { label: t('nav.howItWorks'), href: '/#how-it-works' },
    { label: t('nav.safety'), href: '/#safety' },
    { label: t('nav.becomeDriver'), href: '/register/driver' },
    { label: t('nav.contact'), href: '/#contact' },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-pink-100 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl pinkride-gradient text-white font-bold shadow-glow">
            PR
          </span>
          <div>
            <p className="text-base font-bold leading-none text-gray-900">PinkRide Goa</p>
            <p className="text-[11px] font-medium text-pinkride-pink">Safe Rides. Empowered Women.</p>
          </div>
        </Link>

        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-gray-700">
          {links.map((l) =>
            l.href.startsWith('/#') ? (
              <a key={l.label} href={l.href} className="hover:text-pinkride-pink transition">
                {l.label}
              </a>
            ) : (
              <Link key={l.label} to={l.href} className="hover:text-pinkride-pink transition">
                {l.label}
              </Link>
            )
          )}
        </nav>

        <div className="hidden lg:flex items-center gap-3">
          <LanguageSelector compact />
          {user ? (
            <Link
              to={getDashboardPath(user.role)}
              className="rounded-xl pinkride-gradient px-4 py-2 text-sm font-semibold text-white shadow-glow hover:opacity-95"
            >
              {t('nav.dashboard')}
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-xl border border-pink-200 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-pink-50"
              >
                {t('nav.login')}
              </Link>
              <Link
                to="/register/customer"
                className="rounded-xl pinkride-gradient px-4 py-2 text-sm font-semibold text-white shadow-glow hover:opacity-95"
              >
                {t('nav.register')}
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="lg:hidden rounded-xl border border-pink-100 p-2 text-gray-700"
          aria-label="Toggle navigation"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="lg:hidden border-t border-pink-100 bg-white px-4 py-4 space-y-3">
          {links.map((l) => (
            <a
              key={l.label}
              href={l.href}
              onClick={() => setOpen(false)}
              className="block rounded-xl px-3 py-2 text-sm font-medium text-gray-700 hover:bg-pink-50"
            >
              {l.label}
            </a>
          ))}
          <div className="pt-2 flex items-center justify-between gap-2">
            <LanguageSelector compact />
            {user ? (
              <Link
                to={getDashboardPath(user.role)}
                onClick={() => setOpen(false)}
                className="rounded-xl pinkride-gradient px-4 py-2 text-sm font-semibold text-white"
              >
                {t('nav.dashboard')}
              </Link>
            ) : (
              <div className="flex gap-2">
                <Link to="/login" onClick={() => setOpen(false)} className="rounded-xl border border-pink-200 px-3 py-2 text-sm font-semibold">
                  {t('nav.login')}
                </Link>
                <Link to="/register/customer" onClick={() => setOpen(false)} className="rounded-xl pinkride-gradient px-3 py-2 text-sm font-semibold text-white">
                  {t('nav.register')}
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
