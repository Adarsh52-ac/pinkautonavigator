import { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { api } from '../services/api.js';
import { getSocket } from '../services/socket.js';
import { useToast } from '../context/ToastContext.jsx';
import { formatISTDateTime } from '../utils/formatters.js';

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const toast = useToast();

  const loadNotifications = async () => {
    try {
      const { data } = await api.get('/notifications');
      setItems(data.data.notifications || []);
      setUnreadCount(data.data.unreadCount || 0);
    } catch {
      // Ignore if unauthenticated or offline
    }
  };

  useEffect(() => {
    loadNotifications();
    const socket = getSocket();
    if (!socket) return undefined;

    const handleNew = (notif) => {
      setItems((prev) => [notif, ...prev].slice(0, 30));
      setUnreadCount((c) => c + 1);
      toast.info(notif.title ? `${notif.title}: ${notif.message}` : notif.message);
    };

    socket.on('notification:new', handleNew);
    return () => socket.off('notification:new', handleNew);
  }, [toast]);

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // ignore
    }
  };

  const markOneRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      setItems((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // ignore
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          if (!open) loadNotifications();
        }}
        aria-label="Notifications"
        className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-pink-100 bg-white text-gray-700 hover:bg-pink-50"
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-pinkride-pink px-1 text-[10px] font-bold text-white">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-pink-100 bg-white shadow-2xl z-50 overflow-hidden">
          <div className="flex items-center justify-between border-b border-pink-100 px-4 py-3">
            <span className="text-sm font-semibold text-gray-900">Notifications</span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="inline-flex items-center gap-1 text-xs font-medium text-pinkride-violet hover:underline"
              >
                <CheckCheck className="h-3.5 w-3.5" /> Mark all read
              </button>
            )}
          </div>
          <div className="max-h-80 overflow-y-auto divide-y divide-pink-50">
            {items.length === 0 ? (
              <p className="p-6 text-center text-xs text-gray-500">No notifications yet.</p>
            ) : (
              items.map((n) => (
                <button
                  key={n._id}
                  type="button"
                  onClick={() => !n.isRead && markOneRead(n._id)}
                  className={`w-full text-left px-4 py-3 transition hover:bg-pink-50/50 ${
                    !n.isRead ? 'bg-pink-50/60' : 'bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-gray-900">{n.title}</p>
                    {!n.isRead && <span className="mt-1 h-2 w-2 rounded-full bg-pinkride-pink shrink-0" />}
                  </div>
                  <p className="mt-0.5 text-xs text-gray-600">{n.message}</p>
                  <p className="mt-1 text-[10px] text-gray-400">{formatISTDateTime(n.createdAt)}</p>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
