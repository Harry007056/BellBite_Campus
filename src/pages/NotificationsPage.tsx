import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Footer } from '../components/layout/Footer';
import { Navbar } from '../components/layout/Navbar';
import { apiClient, getApiErrorMessage } from '../services/api';
import { connectSocket } from '../services/socket';
import { useAuthStore } from '../store/authStore';
import type { Notification } from '../types/api';

export function NotificationsPage() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    const { data } = await apiClient.get<{ notifications: Notification[] }>('/notifications', { params: { limit: 50 } });
    setNotifications(data.notifications);
  }, []);

  useEffect(() => {
    if (!accessToken) return;
    const socket = connectSocket(accessToken);
    socket.on('new_notification', () => {
      void loadNotifications().catch((requestError: unknown) => setError(getApiErrorMessage(requestError)));
    });
    return () => { socket.disconnect(); };
  }, [accessToken, loadNotifications]);

  useEffect(() => {
    let active = true;
    apiClient.get<{ notifications: Notification[] }>('/notifications', { params: { limit: 50 } })
      .then(({ data }) => {
        if (active) setNotifications(data.notifications);
      })
      .catch((requestError: unknown) => {
        if (active) setError(getApiErrorMessage(requestError));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; };
  }, []);

  async function markAsRead(notification: Notification) {
    setError('');
    try {
      const { data } = await apiClient.patch<{ notification: Notification }>(`/notifications/${notification._id}/read`);
      setNotifications((current) => current.map((item) => item._id === notification._id ? data.notification : item));
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    }
  }

  async function markAllAsRead() {
    setError('');
    try {
      await apiClient.patch('/notifications/read-all');
      setNotifications((current) => current.map((item) => ({ ...item, isRead: true })));
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    }
  }

  async function deleteNotification(notification: Notification) {
    setError('');
    try {
      await apiClient.delete(`/notifications/${notification._id}`);
      setNotifications((current) => current.filter((item) => item._id !== notification._id));
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    }
  }

  const unreadCount = notifications.filter((notification) => !notification.isRead).length;

  return (
    <div className="min-h-screen bg-[#FFF3E7] text-[#4A2922]">
      <Navbar />
      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.2em] text-[#963F2B]">Updates</p>
            <h1 className="mt-2 font-display text-4xl font-semibold">Notifications</h1>
            <p className="mt-2 text-sm text-[#674946]">{unreadCount} unread</p>
          </div>
          {unreadCount > 0 ? <button type="button" onClick={() => void markAllAsRead()} className="rounded-full border border-[#D99579] px-4 py-2.5 text-sm font-semibold">Mark all as read</button> : null}
        </div>
        {error ? <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p> : null}
        {isLoading ? <p role="status" className="py-10">Loading notifications…</p> : null}
        {!isLoading && !error && notifications.length === 0 ? <p className="mt-8 rounded-[24px] border border-[#F0D5C8] bg-white p-8 text-center text-[#674946]">You are all caught up.</p> : null}
        <div className="mt-6 space-y-3">
          {notifications.map((notification) => (
            <article key={notification._id} className={`rounded-[24px] border border-[#F0D5C8] p-5 shadow-sm ${notification.isRead ? 'bg-white' : 'bg-[#FFF9F4]'}`}>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    {!notification.isRead ? <span className="h-2 w-2 rounded-full bg-[#963F2B]" /> : null}
                    <h2 className="font-semibold">{notification.title}</h2>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-[#674946]">{notification.message}</p>
                  <p className="mt-2 text-xs text-[#806B64]">{new Date(notification.createdAt).toLocaleString()}</p>
                  {notification.order ? <Link to={`/orders/${notification.order._id}`} className="mt-3 inline-block text-sm font-semibold text-[#963F2B] underline">View order {notification.order.orderNumber}</Link> : null}
                </div>
                <div className="flex shrink-0 flex-col items-end gap-2">
                  {!notification.isRead ? <button type="button" onClick={() => void markAsRead(notification)} className="text-xs font-semibold text-[#963F2B] underline">Mark read</button> : null}
                  <button type="button" onClick={() => void deleteNotification(notification)} className="text-xs font-semibold text-[#674946] underline">Delete</button>
                </div>
              </div>
            </article>
          ))}
        </div>
        <button type="button" onClick={() => {
          setIsLoading(true);
          void loadNotifications().catch((requestError: unknown) => setError(getApiErrorMessage(requestError))).finally(() => setIsLoading(false));
        }} className="mt-5 text-sm font-semibold text-[#963F2B] underline">Refresh notifications</button>
      </main>
      <Footer />
    </div>
  );
}
