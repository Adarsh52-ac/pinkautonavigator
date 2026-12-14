import PublicNavbar from '../components/PublicNavbar.jsx';
import PublicFooter from '../components/PublicFooter.jsx';

export function TermsPage() {
  return (
    <div className="min-h-screen bg-[#FFF7FC] flex flex-col">
      <PublicNavbar />
      <main className="flex-1 mx-auto max-w-4xl px-4 py-12">
        <div className="rounded-3xl border border-pink-100 bg-white p-8 shadow-card space-y-4">
          <h1 className="text-3xl font-bold text-gray-900">Terms &amp; Conditions</h1>
          <p className="text-sm text-gray-500">PinkRide Goa — Auto-Rickshaw Ride-Booking Platform</p>
          <p className="text-sm text-gray-700 leading-relaxed">
            1. <strong>Service Scope:</strong> PinkRide Goa connects passengers in supported Goa service areas with verified women auto-rickshaw drivers.
          </p>
          <p className="text-sm text-gray-700 leading-relaxed">
            2. <strong>Fares &amp; Payments:</strong> Displayed fares are calculated dynamically using platform-configured rates (base fare, distance, and duration). They are not represented as official Goa government meter tariffs unless independently verified.
          </p>
          <p className="text-sm text-gray-700 leading-relaxed">
            3. <strong>Safety &amp; OTP:</strong> Passengers must verify the 4-digit ride-start OTP with the driver before commencing the trip. In emergencies, always dial 112 directly.
          </p>
          <p className="text-sm text-gray-700 leading-relaxed">
            4. <strong>Driver Verification:</strong> Drivers may not accept rides until their driving licence, vehicle RC, permit, and insurance are approved by PinkRide Goa administrators.
          </p>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}

export function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#FFF7FC] flex flex-col">
      <PublicNavbar />
      <main className="flex-1 mx-auto max-w-4xl px-4 py-12">
        <div className="rounded-3xl border border-pink-100 bg-white p-8 shadow-card space-y-4">
          <h1 className="text-3xl font-bold text-gray-900">Privacy Policy</h1>
          <p className="text-sm text-gray-500">PinkRide Goa — Data Protection &amp; Location Privacy</p>
          <p className="text-sm text-gray-700 leading-relaxed">
            1. <strong>Location Data:</strong> GPS coordinates are collected during ride booking and active trips to match nearby drivers and provide live tracking. Driver precise locations are not exposed publicly outside authorised ride flows.
          </p>
          <p className="text-sm text-gray-700 leading-relaxed">
            2. <strong>Driver Documents:</strong> Verification documents (licences, permits, insurance) are stored securely and accessible only to the driver and authorised PinkRide Goa administrators.
          </p>
          <p className="text-sm text-gray-700 leading-relaxed">
            3. <strong>Payment Security:</strong> PinkRide Goa never stores card numbers, CVVs, or UPI PINs. Payments are processed via verified server-side gateway callbacks or cash confirmation.
          </p>
          <p className="text-sm text-gray-700 leading-relaxed">
            4. <strong>Account Deletion:</strong> Customers may request account deletion through their dashboard or by contacting support.
          </p>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
