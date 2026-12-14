import { AlertTriangle, X } from 'lucide-react';

export function LoadingSkeleton({ className = 'h-6 w-full' }) {
  return <div className={`animate-pulse rounded-xl bg-pink-100/70 ${className}`} />;
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-pink-200 bg-white/80 p-8 text-center">
      {Icon && (
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-pink-50 text-pinkride-pink">
          <Icon className="h-6 w-6" />
        </div>
      )}
      <h3 className="text-base font-semibold text-gray-900">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-gray-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ConfirmDialog({ open, title, message, confirmText = 'Confirm', cancelText = 'Cancel', variant = 'danger', onConfirm, onCancel, loading }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[9990] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${variant === 'danger' ? 'bg-rose-100 text-rose-600' : 'bg-pink-100 text-pinkride-pink'}`}>
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
          </div>
          <button onClick={onCancel} className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600">
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-3 text-sm text-gray-600">{message}</p>
        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            {cancelText}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`rounded-xl px-4 py-2 text-sm font-semibold text-white transition ${
              variant === 'danger'
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'pinkride-gradient hover:opacity-95'
            } disabled:opacity-60`}
          >
            {loading ? 'Processing...' : confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

const STATUS_BADGE_COLORS = {
  APPROVED: 'bg-emerald-100 text-emerald-800',
  ACTIVE: 'bg-emerald-100 text-emerald-800',
  COMPLETED: 'bg-emerald-100 text-emerald-800',
  PAID: 'bg-emerald-100 text-emerald-800',
  RESOLVED: 'bg-emerald-100 text-emerald-800',
  PENDING_VERIFICATION: 'bg-amber-100 text-amber-800',
  PENDING: 'bg-amber-100 text-amber-800',
  SEARCHING_DRIVER: 'bg-violet-100 text-violet-800',
  DRIVER_ASSIGNED: 'bg-violet-100 text-violet-800',
  DRIVER_ARRIVING: 'bg-violet-100 text-violet-800',
  DRIVER_ARRIVED: 'bg-pink-100 text-pink-800',
  IN_PROGRESS: 'bg-pink-100 text-pink-800',
  REJECTED: 'bg-rose-100 text-rose-800',
  SUSPENDED: 'bg-rose-100 text-rose-800',
  CANCELLED: 'bg-rose-100 text-rose-800',
  FAILED: 'bg-rose-100 text-rose-800',
  OPEN: 'bg-rose-100 text-rose-800',
  NO_DRIVER_FOUND: 'bg-gray-100 text-gray-700',
  REFUNDED: 'bg-sky-100 text-sky-800',
};

export function StatusBadge({ status }) {
  const cls = STATUS_BADGE_COLORS[status] || 'bg-gray-100 text-gray-700';
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}>
      {String(status || 'UNKNOWN').replace(/_/g, ' ')}
    </span>
  );
}

export function StatCard({ title, value, subtitle, icon: Icon, accent = 'pink' }) {
  const accentBg =
    accent === 'violet'
      ? 'bg-violet-100 text-violet-700'
      : accent === 'emerald'
      ? 'bg-emerald-100 text-emerald-700'
      : accent === 'amber'
      ? 'bg-amber-100 text-amber-700'
      : 'bg-pink-100 text-pinkride-pink';

  return (
    <div className="rounded-2xl border border-pink-100 bg-white p-5 shadow-card transition hover:-translate-y-0.5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-gray-500">{title}</p>
          <p className="mt-1.5 text-2xl font-bold text-gray-900">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-gray-500">{subtitle}</p>}
        </div>
        {Icon && (
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${accentBg}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </div>
  );
}
