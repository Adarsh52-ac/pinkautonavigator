import { Link } from 'react-router-dom';

export default function PublicFooter() {
  return (
    <footer className="border-t border-pink-100 bg-[#4C1D95] text-white">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-12 grid gap-8 md:grid-cols-4">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-pinkride-pink text-white font-bold">
              PR
            </span>
            <span className="text-lg font-bold">PinkRide Goa</span>
          </div>
          <p className="mt-3 text-sm text-purple-200">
            Safe Rides. Empowered Women. Connecting verified women auto-rickshaw drivers with passengers across Goa, India.
          </p>
        </div>

        <div>
          <h4 className="text-sm font-semibold uppercase tracking-wider text-pink-300">Platform</h4>
          <ul className="mt-3 space-y-2 text-sm text-purple-100">
            <li><Link to="/register/customer" className="hover:text-white">Book a Ride</Link></li>
            <li><Link to="/register/driver" className="hover:text-white">Become a Driver</Link></li>
            <li><Link to="/login" className="hover:text-white">Login</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-semibold uppercase tracking-wider text-pink-300">Legal & Safety</h4>
          <ul className="mt-3 space-y-2 text-sm text-purple-100">
            <li><Link to="/terms" className="hover:text-white">Terms & Conditions</Link></li>
            <li><Link to="/privacy" className="hover:text-white">Privacy Policy</Link></li>
            <li><a href="/#safety" className="hover:text-white">112 SOS & Safety</a></li>
          </ul>
        </div>

        <div>
          <h4 className="text-sm font-semibold uppercase tracking-wider text-pink-300">Goa Operations</h4>
          <p className="mt-3 text-sm text-purple-100">Panaji • Mapusa • Margao • Vasco da Gama • Calangute • Porvorim</p>
          <p className="mt-2 text-xs text-purple-200">Currency: INR (₹) • Timezone: Asia/Kolkata (IST)</p>
        </div>
      </div>
      <div className="border-t border-purple-800/60 py-4 text-center text-xs text-purple-200">
        © {new Date().getFullYear()} PinkRide Goa. All rights reserved.
      </div>
    </footer>
  );
}
