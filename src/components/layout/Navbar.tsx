import { Bell, Menu, ShoppingBag, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import { apiClient, getApiErrorMessage } from '../../services/api';
import { connectSocket } from '../../services/socket';

export function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationError, setNotificationError] = useState('');
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const logout = useAuthStore((state) => state.logout);
  const navigate = useNavigate();
  const isCustomer = user?.role === 'student' || user?.role === 'faculty';
  const isOperations = user?.role === 'canteen_staff' || user?.role === 'admin';
  const navLinks = [
    { label: 'Home', to: '/' },
    { label: 'Menu', to: '/menu' },
    { label: 'Pricing', to: '/pricing' },
    ...(isCustomer ? [{ label: 'Orders', to: '/orders' }] : []),
    ...(isOperations ? [{ label: 'Operations', to: user?.role === 'admin' ? '/admin' : '/staff' }] : []),
    { label: 'How It Works', to: '/#how-it-works' },
    { label: 'Contact', to: '/#contact' }
  ];

  useEffect(() => {
    if (!user || !accessToken) {
      setUnreadCount(0);
      return;
    }

    let active = true;
    apiClient.get<{ unreadCount: number }>('/notifications/unread-count')
      .then(({ data }) => {
        if (active) {
          setUnreadCount(data.unreadCount);
          setNotificationError('');
        }
      })
      .catch((error: unknown) => {
        if (active) setNotificationError(getApiErrorMessage(error));
      });

    const socket = connectSocket(accessToken);
    socket.on('new_notification', () => setUnreadCount((count) => count + 1));
    socket.on('connect_error', () => setNotificationError('Live notifications are unavailable.'));
    return () => {
      active = false;
      socket.disconnect();
    };
  }, [accessToken, user?.id]);

  async function handleLogout() {
    setLogoutError('');
    try {
      await logout();
      navigate('/', { replace: true });
    } catch {
      setLogoutError('Could not revoke your server session. Please try signing out again.');
    } finally {
      setIsOpen(false);
    }
  }

  return (
    <header className="sticky top-0 z-50 border-b border-[#F0D5C8] bg-[#FFF3E7]/90 backdrop-blur-lg">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
        <Link to="/" aria-label="BellBite Campus home" className="flex shrink-0 items-center">
          <img src="/bellbite-campus-logo.png" alt="BellBite Campus" className="h-10 w-32 object-contain sm:w-36" />
        </Link>

        <nav className="hidden items-center gap-8 md:flex">
          {navLinks.map((link) => (
            <Link key={link.label} to={link.to} className="text-sm font-semibold text-[#4A2922] transition-colors hover:text-[#963F2B]">
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <span className="max-w-36 truncate text-sm font-semibold">{user.fullName}</span>
              <Link to="/notifications" aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`} className="relative rounded-full border border-[#D99579] p-2 text-[#4A2922]">
                <Bell size={18} />
                {unreadCount > 0 ? <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-[#963F2B] px-1 text-center text-xs font-bold text-white">{unreadCount > 99 ? '99+' : unreadCount}</span> : null}
              </Link>
              <Link to="/profile" className="rounded-full border border-[#D99579] px-4 py-2 text-sm font-semibold text-[#4A2922] transition-colors hover:bg-[#FDE7DE]">My profile</Link>
              <Link to="/subscription" className="rounded-full border border-[#D99579] px-4 py-2 text-sm font-semibold text-[#4A2922] transition-colors hover:bg-[#FDE7DE]">Subscription</Link>
              <button type="button" onClick={() => void handleLogout()} className="rounded-full border border-[#D99579] px-4 py-2 text-sm font-semibold text-[#4A2922] transition-colors hover:bg-[#FDE7DE]">Log out</button>
            </>
          ) : (
            <Link to="/login" className="rounded-full border border-[#D99579] px-4 py-2 text-sm font-semibold text-[#4A2922] transition-colors hover:bg-[#FDE7DE]">Log in</Link>
          )}
          <Link to={isCustomer ? '/cart' : '/menu'} className="flex items-center gap-2 rounded-full bg-[#963F2B] px-4 py-2 text-sm font-semibold text-white shadow-md shadow-[#963F2B]/20 transition-transform hover:scale-[1.02]">
            <ShoppingBag size={16} />
            {isCustomer ? 'Cart' : 'View Menu'}
          </Link>
        </div>

        <button
          type="button"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-[#E8C9B4] bg-white text-[#4A2922] md:hidden"
          onClick={() => setIsOpen((state) => !state)}
          aria-label="Toggle menu"
        >
          {isOpen ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>

      {isOpen ? (
        <div className="border-t border-[#F0D5C8] bg-[#FFF3E7] px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3">
            {navLinks.map((link) => (
              <Link key={link.label} to={link.to} className="text-base font-semibold text-[#4A2922]" onClick={() => setIsOpen(false)}>
                {link.label}
              </Link>
            ))}
            <div className="mt-2 flex gap-3">
              {user ? (
                <>
                  <span className="self-center text-sm font-semibold">{user.fullName}</span>
                  <Link to="/notifications" onClick={() => setIsOpen(false)} className="flex-1 rounded-full border border-[#D99579] px-4 py-2.5 text-center font-semibold text-[#4A2922]">
                    Notifications{unreadCount > 0 ? ` (${unreadCount})` : ''}
                  </Link>
                  <Link to="/profile" onClick={() => setIsOpen(false)} className="flex-1 rounded-full border border-[#D99579] px-4 py-2.5 text-center font-semibold text-[#4A2922]">
                    My profile
                  </Link>
                  <Link to="/subscription" onClick={() => setIsOpen(false)} className="flex-1 rounded-full border border-[#D99579] px-4 py-2.5 text-center font-semibold text-[#4A2922]">
                    Subscription
                  </Link>
                  <button type="button" onClick={() => void handleLogout()} className="flex-1 rounded-full border border-[#D99579] px-4 py-2.5 font-semibold text-[#4A2922]">
                    Log out
                  </button>
                </>
              ) : (
                <Link to="/login" onClick={() => setIsOpen(false)} className="flex-1 rounded-full border border-[#D99579] px-4 py-2.5 text-center font-semibold text-[#4A2922]">
                  Log in
                </Link>
              )}
              <Link to={isCustomer ? '/cart' : '/menu'} onClick={() => setIsOpen(false)} className="flex-1 rounded-full bg-[#963F2B] px-4 py-2.5 text-center font-semibold text-white">
                {isCustomer ? 'Cart' : 'View Menu'}
              </Link>
            </div>
          </div>
        </div>
      ) : null}
      {logoutError ? <p role="alert" className="bg-red-50 px-4 py-2 text-center text-sm text-red-800">{logoutError}</p> : null}
      {notificationError ? <p role="status" className="bg-[#FFF9F4] px-4 py-1 text-center text-xs text-[#674946]">{notificationError}</p> : null}
    </header>
  );
}
