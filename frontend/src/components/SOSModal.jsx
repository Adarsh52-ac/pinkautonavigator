import { useEffect, useState } from 'react';
import { PhoneCall, ShieldAlert, X } from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';

export default function SOSModal({ open, onClose, rideId = null }) {
  const { publicConfig } = useAuth();
  const toast = useToast();
  const [message, setMessage] = useState('Emergency assistance needed during my PinkRide Goa trip.');
  const [contacts, setContacts] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const helpline = publicConfig?.emergencyHelplineNumber || '112';

  useEffect(() => {
    if (!open) return;
    api
      .get('/safety/emergency-contacts')
      .then(({ data }) => setContacts(data.data || []))
      .catch(() => setContacts([]));
  }, [open]);

  if (!open) return null;

  const triggerAlert = async () => {
    setSubmitting(true);
    let coords = { lat: 15.4909, lng: 73.8278 };
    if (navigator.geolocation) {
      try {
        const pos = await new Promise((resolve, reject) =>
          navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 4000 })
        );
        coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      } catch {
        // Fallback to Goa center if GPS unavailable
      }
    }

    try {
      await api.post('/safety/sos', {
        rideId: rideId || undefined,
        lat: coords.lat,
        lng: coords.lng,
        message,
      });
      toast.warning(
        `SOS incident logged with PinkRide Goa Safety Team. Please also call ${helpline} directly for immediate police/medical dispatch.`
      );
      onClose();
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to submit SOS alert'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[9995] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl bg-white p-6 shadow-2xl border border-rose-200">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-600">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-gray-900">Emergency SOS Assistance</h3>
              <p className="text-xs text-gray-500">Goa Emergency Helpline & PinkRide Safety Alert</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-gray-400 hover:bg-gray-100">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 rounded-2xl bg-rose-50 border border-rose-200 p-4">
          <p className="text-xs font-medium text-rose-900">
            For immediate police, ambulance, or women helpline dispatch in Goa, call <strong>{helpline}</strong> directly:
          </p>
          <a
            href={`tel:${helpline}`}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-3 text-sm font-bold text-white shadow hover:bg-rose-700"
          >
            <PhoneCall className="h-4 w-4" /> Call {helpline} Now
          </a>
        </div>

        {contacts.length > 0 && (
          <div className="mt-4">
            <p className="text-xs font-semibold text-gray-700 mb-2">Your Saved Emergency Contacts:</p>
            <div className="space-y-1.5">
              {contacts.map((c) => (
                <div key={c._id} className="flex items-center justify-between rounded-xl bg-pink-50/70 px-3 py-2 text-xs">
                  <span className="font-medium text-gray-800">
                    {c.name} ({c.relationship})
                  </span>
                  <a href={`tel:${c.phone}`} className="font-semibold text-pinkride-violet hover:underline">
                    {c.phone}
                  </a>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-4">
          <label className="block text-xs font-semibold text-gray-700 mb-1">
            Safety Alert Note (sent to PinkRide Goa Admin & logged with GPS)
          </label>
          <textarea
            rows={2}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full rounded-xl border border-gray-200 p-2.5 text-sm outline-none focus:border-rose-400"
          />
        </div>

        <div className="mt-4 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-gray-200 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={triggerAlert}
            disabled={submitting}
            className="flex-1 rounded-xl bg-gray-900 py-2.5 text-sm font-semibold text-white hover:bg-black disabled:opacity-60"
          >
            {submitting ? 'Sending...' : 'Log SOS Alert'}
          </button>
        </div>
      </div>
    </div>
  );
}
