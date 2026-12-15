import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Navbar } from '../../components/layout/Navbar';
import { ReviewModeration } from '../../components/admin/ReviewModeration';
import { SpecialMenuManager } from '../../components/admin/SpecialMenuManager';
import { apiClient, getApiErrorMessage } from '../../services/api';
import { connectSocket } from '../../services/socket';
import { useAuthStore } from '../../store/authStore';
import type { MenuCategory, MenuItem, Order } from '../../types/api';

type Dashboard = {
  totalOrders: number;
  todayOrders: number;
  pendingOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  totalRevenue: number;
  todayRevenue: number;
  activeMenuItems: number;
  activeCategories: number;
  totalUsers: number;
  totalStaff: number;
};

type StaffDashboard = {
  openOrders: number;
  awaitingConfirmation: number;
  readyOrders: number;
  activeMenuItems: number;
};

type SalesDay = { date: string; revenue: number; orders: number };
type NewMenuItem = {
  name: string;
  description: string;
  price: string;
  category: MenuCategory;
  preparationTime: string;
};

const categories: MenuCategory[] = ['breakfast', 'lunch', 'snacks', 'beverages', 'desserts'];
const nextStatus: Partial<Record<Order['orderStatus'], Order['orderStatus']>> = {
  placed: 'confirmed',
  confirmed: 'preparing',
  preparing: 'ready',
  ready: 'completed'
};

function nextStatusLabel(status: Order['orderStatus']) {
  const next = nextStatus[status];
  if (!next) return '';
  return `Mark ${next === 'ready' ? 'ready for pickup' : next}`;
}

export function AdminPage() {
  const user = useAuthStore((state) => state.user);
  const token = useAuthStore((state) => state.accessToken);
  const isAdmin = user?.role === 'admin';
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [staffDashboard, setStaffDashboard] = useState<StaffDashboard | null>(null);
  const [sales, setSales] = useState<SalesDay[]>([]);
  const [salesDays, setSalesDays] = useState(7);
  const [orders, setOrders] = useState<Order[]>([]);
  const [preparationTimes, setPreparationTimes] = useState<Record<string, string>>({});
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [menuForm, setMenuForm] = useState<NewMenuItem>({
    name: '',
    description: '',
    price: '',
    category: 'breakfast',
    preparationTime: '15'
  });
  const [editingMenuId, setEditingMenuId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<NewMenuItem>({
    name: '',
    description: '',
    price: '',
    category: 'breakfast',
    preparationTime: '15'
  });
  const [accountForm, setAccountForm] = useState({
    fullName: '',
    email: '',
    password: '',
    role: 'canteen_staff' as 'canteen_staff' | 'admin'
  });

  const loadOperations = useCallback(async () => {
    setError('');
    setIsLoading(true);
    try {
      const [ordersResponse, menuResponse] = await Promise.all([
        apiClient.get<{ orders: Order[] }>('/orders'),
        apiClient.get<{ menu: MenuItem[] }>('/menu', { params: { limit: 50 } })
      ]);
      setOrders(ordersResponse.data.orders);
      setMenu(menuResponse.data.menu);
      if (isAdmin) {
        const { data } = await apiClient.get<{ dashboard?: Dashboard; message?: string }>('/admin/dashboard');
        setDashboard(data.dashboard ?? null);
      } else {
        const { data } = await apiClient.get<{ dashboard: StaffDashboard }>('/staff/dashboard');
        setStaffDashboard(data.dashboard);
      }
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setIsLoading(false);
    }
  }, [isAdmin]);

  const loadSales = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const { data } = await apiClient.get<{ sales: SalesDay[] }>('/admin/analytics/sales', { params: { days: salesDays } });
      setSales(data.sales);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    }
  }, [isAdmin, salesDays]);

  useEffect(() => { void loadOperations(); }, [loadOperations]);
  useEffect(() => { void loadSales(); }, [loadSales]);
  useEffect(() => {
    if (!isAdmin || !token) return;
    const socket = connectSocket(token);
    const refreshDashboard = () => {
      void loadOperations();
      void loadSales();
    };
    socket.on('dashboard_updated', refreshDashboard);
    return () => {
      socket.off('dashboard_updated', refreshDashboard);
      socket.disconnect();
    };
  }, [isAdmin, loadOperations, loadSales, token]);

  async function createMenuItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setNotice('');
    setIsSaving(true);
    try {
      await apiClient.post('/menu', {
        ...menuForm,
        price: Number(menuForm.price),
        preparationTime: Number(menuForm.preparationTime)
      });
      setMenuForm({ name: '', description: '', price: '', category: 'breakfast', preparationTime: '15' });
      setNotice('Menu item created.');
      await loadOperations();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setIsSaving(false);
    }
  }

  async function setAvailability(item: MenuItem) {
    setError('');
    try {
      await apiClient.patch(`/menu/${item._id}/availability`, { isAvailable: !item.isAvailable });
      await loadOperations();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    }
  }

  function beginEdit(item: MenuItem) {
    setEditingMenuId(item._id);
    setEditForm({
      name: item.name,
      description: item.description,
      price: String(item.price),
      category: item.category,
      preparationTime: String(item.preparationTime)
    });
  }

  async function saveMenuEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingMenuId) return;
    setError('');
    setIsSaving(true);
    try {
      await apiClient.patch(`/menu/${editingMenuId}`, {
        ...editForm,
        price: Number(editForm.price),
        preparationTime: Number(editForm.preparationTime)
      });
      setEditingMenuId(null);
      setNotice('Menu item updated.');
      await loadOperations();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setIsSaving(false);
    }
  }

  async function uploadMenuImage(itemId: string, file: File | undefined) {
    if (!file) return;
    setError('');
    const body = new FormData();
    body.append('image', file);
    try {
      await apiClient.patch(`/menu/${itemId}/image`, body);
      setNotice('Menu image updated.');
      await loadOperations();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    }
  }

  async function removeMenuItem(item: MenuItem) {
    if (!isAdmin || !window.confirm(`Remove ${item.name} from the active menu?`)) return;
    setError('');
    try {
      await apiClient.delete(`/menu/${item._id}`);
      setNotice('Menu item removed from the active menu.');
      await loadOperations();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    }
  }

  async function updateOrder(order: Order) {
    const orderStatus = nextStatus[order.orderStatus];
    if (!orderStatus) return;
    setError('');
    try {
      await apiClient.patch(`/orders/${order._id}/status`, { orderStatus });
      await loadOperations();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    }
  }

  async function updatePreparationTime(event: FormEvent<HTMLFormElement>, order: Order) {
    event.preventDefault();
    const estimatedPreparationTime = Number(
      preparationTimes[order._id] ?? order.estimatedPreparationTime ?? 15
    );
    setError('');
    setNotice('');
    try {
      await apiClient.patch(`/orders/${order._id}/preparation-time`, {
        estimatedPreparationTime
      });
      setNotice(`Preparation time updated for ${order.orderNumber}.`);
      await loadOperations();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    }
  }

  async function createStaffAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setNotice('');
    setIsSaving(true);
    try {
      const { data } = await apiClient.post<{ message: string }>('/auth/create-staff-admin', accountForm);
      setNotice(data.message);
      setAccountForm({ fullName: '', email: '', password: '', role: 'canteen_staff' });
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FFF3E7] text-[#4A2922]">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <p className="text-sm font-bold uppercase tracking-[0.2em] text-[#963F2B]">{isAdmin ? 'Canteen admin' : 'Canteen staff'}</p>
        <h1 className="mt-2 font-display text-4xl font-semibold">{isAdmin ? 'Operations dashboard' : 'Order and menu operations'}</h1>
        <p className="mt-2 text-[#674946]">Manage the live menu and move customer orders through the supported pickup workflow.</p>
        {error ? <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p> : null}
        {notice ? <p role="status" className="mt-5 rounded-xl bg-green-50 px-4 py-3 text-sm text-green-900">{notice}</p> : null}

        {isAdmin ? (
          <section className="mt-8">
            <h2 className="font-display text-2xl font-semibold">Overview</h2>
            {isLoading ? <p className="mt-4">Loading dashboard…</p> : null}
            {dashboard ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
                {[
                  ['Orders today', dashboard.todayOrders],
                  ['Total orders', dashboard.totalOrders],
                  ['Pending orders', dashboard.pendingOrders],
                  ['Completed orders', dashboard.completedOrders],
                  ['Cancelled orders', dashboard.cancelledOrders],
                  ['Revenue today', `₹${dashboard.todayRevenue}`],
                  ['Total paid revenue', `₹${dashboard.totalRevenue}`],
                  ['Active menu items', dashboard.activeMenuItems],
                  ['Average menu price', `₹${menu.length ? (menu.reduce((total, item) => total + item.price, 0) / menu.length).toLocaleString('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 2 }) : '0.00'}`],
                  ['Customers', dashboard.totalUsers],
                  ['Canteen staff', dashboard.totalStaff]
                ].map(([label, value]) => (
                  <article key={label} className="rounded-2xl border border-[#F0D5C8] bg-white p-5 shadow-sm">
                    <p className="text-sm text-[#674946]">{label}</p>
                    <p className="mt-2 text-2xl font-bold text-[#963F2B]">{value}</p>
                  </article>
                ))}
              </div>
            ) : !isLoading && !error ? <p className="mt-4 text-sm text-[#674946]">Dashboard statistics are not available in the API response.</p> : null}
          </section>
        ) : null}
        {!isAdmin ? (
          <section className="mt-8">
            <h2 className="font-display text-2xl font-semibold">Staff overview</h2>
            {isLoading ? <p className="mt-4">Loading dashboard…</p> : null}
            {staffDashboard ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  ['Open orders', staffDashboard.openOrders],
                  ['Awaiting confirmation', staffDashboard.awaitingConfirmation],
                  ['Ready for pickup', staffDashboard.readyOrders],
                  ['Active menu items', staffDashboard.activeMenuItems]
                ].map(([label, value]) => (
                  <article key={label} className="rounded-2xl border border-[#F0D5C8] bg-white p-5 shadow-sm">
                    <p className="text-sm text-[#674946]">{label}</p>
                    <p className="mt-2 text-2xl font-bold text-[#963F2B]">{value}</p>
                  </article>
                ))}
              </div>
            ) : !isLoading && !error ? <p className="mt-4 text-sm text-[#674946]">Staff dashboard statistics are not available.</p> : null}
          </section>
        ) : null}

        <section className="mt-10 rounded-[28px] border border-[#F0D5C8] bg-white p-5 shadow-sm sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#963F2B]">Live queue</p>
              <h2 className="mt-1 font-display text-2xl font-semibold">Customer orders</h2>
            </div>
            <button type="button" onClick={() => void loadOperations()} className="rounded-full border border-[#D99579] px-4 py-2 text-sm font-semibold">Refresh queue</button>
          </div>
          {isLoading ? <p className="py-8">Loading orders…</p> : null}
          {!isLoading && orders.length === 0 ? <p className="py-8 text-[#674946]">There are no orders to show.</p> : null}
          {!isLoading ? (
            <div className="mt-5 space-y-4">
              {orders.map((order) => {
                const customer = typeof order.user === 'string' ? order.user : order.user.fullName;
                return (
                  <article key={order._id} className="rounded-2xl border border-[#F2D8CC] bg-[#FFF9F4] p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p className="font-bold">{order.orderNumber}</p>
                        <p className="mt-1 text-sm text-[#674946]">{customer} · {new Date(order.createdAt).toLocaleString()}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-[#963F2B]">₹{order.totalAmount}</p>
                        <p className="text-sm capitalize text-[#674946]">{order.orderStatus} · {order.paymentMethod} / {order.paymentStatus}</p>
                      </div>
                    </div>
                    <ul className="mt-4 flex flex-wrap gap-2">
                      {order.items.map((item, index) => <li key={`${item.name}-${index}`} className="rounded-full bg-white px-3 py-1 text-sm">{item.quantity} × {item.name}</li>)}
                    </ul>
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      {isAdmin && !['ready', 'completed', 'cancelled'].includes(order.orderStatus) ? (
                        <form onSubmit={(event) => void updatePreparationTime(event, order)} className="flex flex-wrap items-end gap-2">
                          <label className="text-sm font-medium">
                            Prep time (minutes)
                            <input
                              required
                              type="number"
                              min="1"
                              max="180"
                              value={preparationTimes[order._id] ?? String(order.estimatedPreparationTime || 15)}
                              onChange={(event) => setPreparationTimes({
                                ...preparationTimes,
                                [order._id]: event.target.value
                              })}
                              className="mt-1 block w-28 rounded-xl border border-[#E8CBB8] px-3 py-2"
                            />
                          </label>
                          <button type="submit" className="rounded-full border border-[#D99579] px-4 py-2 text-sm font-semibold">
                            Save time
                          </button>
                        </form>
                      ) : null}
                      {nextStatus[order.orderStatus] ? (
                        <button
                          type="button"
                          disabled={order.paymentMethod === 'online' && order.paymentStatus !== 'paid'}
                          onClick={() => void updateOrder(order)}
                          className="rounded-full bg-[#963F2B] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {nextStatusLabel(order.orderStatus)}
                        </button>
                      ) : null}
                      {order.paymentMethod === 'online' && order.paymentStatus !== 'paid' ? <span className="text-sm text-[#674946]">Waiting for online payment before processing.</span> : null}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : null}
        </section>

        <section className="mt-10 grid gap-8 lg:grid-cols-[0.8fr,1.2fr]">
          <div className="rounded-[28px] border border-[#F0D5C8] bg-white p-5 shadow-sm sm:p-7">
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#963F2B]">Menu editor</p>
            <h2 className="mt-1 font-display text-2xl font-semibold">Add a menu item</h2>
            <form onSubmit={(event) => void createMenuItem(event)} className="mt-5 space-y-4">
              <label className="block text-sm font-medium">Name<input required minLength={2} maxLength={100} value={menuForm.name} onChange={(event) => setMenuForm({ ...menuForm, name: event.target.value })} className="mt-1 w-full rounded-xl border border-[#E8CBB8] px-3 py-2.5" /></label>
              <label className="block text-sm font-medium">Description<textarea maxLength={500} value={menuForm.description} onChange={(event) => setMenuForm({ ...menuForm, description: event.target.value })} className="mt-1 w-full rounded-xl border border-[#E8CBB8] px-3 py-2.5" rows={3} /></label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm font-medium">Price (₹)<input required type="number" min="1" step="0.01" value={menuForm.price} onChange={(event) => setMenuForm({ ...menuForm, price: event.target.value })} className="mt-1 w-full rounded-xl border border-[#E8CBB8] px-3 py-2.5" /></label>
                <label className="block text-sm font-medium">Prep minutes<input required type="number" min="1" max="180" value={menuForm.preparationTime} onChange={(event) => setMenuForm({ ...menuForm, preparationTime: event.target.value })} className="mt-1 w-full rounded-xl border border-[#E8CBB8] px-3 py-2.5" /></label>
              </div>
              <label className="block text-sm font-medium">Category<select value={menuForm.category} onChange={(event) => setMenuForm({ ...menuForm, category: event.target.value as MenuCategory })} className="mt-1 w-full rounded-xl border border-[#E8CBB8] px-3 py-2.5">{categories.map((category) => <option key={category} value={category}>{category}</option>)}</select></label>
              <button type="submit" disabled={isSaving} className="rounded-full bg-[#963F2B] px-5 py-3 font-semibold text-white disabled:opacity-60">{isSaving ? 'Creating…' : 'Create menu item'}</button>
            </form>
          </div>

          <div className="rounded-[28px] border border-[#F0D5C8] bg-white p-5 shadow-sm sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#963F2B]">Availability</p>
                <h2 className="mt-1 font-display text-2xl font-semibold">Active menu</h2>
              </div>
              <span className="text-sm text-[#674946]">{menu.length} items loaded</span>
            </div>
            {menu.length === 0 && !isLoading ? <p className="mt-6 text-sm text-[#674946]">No active menu items found.</p> : null}
            <div className="mt-5 divide-y divide-[#F2D8CC]">
              {menu.map((item) => (
                <article key={item._id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center">
                  <img src={item.image?.url || 'https://images.unsplash.com/photo-1788602564560-9bcbf0f9acb6?auto=format&fit=crop&w=300&q=80'} alt="" className="h-16 w-16 rounded-xl object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{item.name}</p>
                    <p className="text-sm capitalize text-[#674946]">{item.category} · ₹{item.price} · {item.preparationTime} min</p>
                  </div>
                  <button type="button" onClick={() => void setAvailability(item)} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${item.isAvailable ? 'bg-green-100 text-green-900' : 'bg-gray-100 text-gray-700'}`}>
                    {item.isAvailable ? 'Available' : 'Unavailable'}
                  </button>
                  <button type="button" onClick={() => beginEdit(item)} className="text-sm font-semibold text-[#963F2B] underline">Edit</button>
                  <label className="cursor-pointer rounded-full border border-[#D99579] px-3 py-1.5 text-center text-sm font-semibold">
                    Upload image (max 5 MB)<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => void uploadMenuImage(item._id, event.target.files?.[0])} />
                  </label>
                  {isAdmin ? <button type="button" onClick={() => void removeMenuItem(item)} className="text-sm font-semibold text-red-800 underline">Remove</button> : null}
                  {editingMenuId === item._id ? (
                    <form onSubmit={(event) => void saveMenuEdit(event)} className="grid w-full gap-3 rounded-xl bg-[#FFF9F4] p-4 sm:grid-cols-2">
                      <label className="text-sm font-medium">Name<input required minLength={2} maxLength={100} value={editForm.name} onChange={(event) => setEditForm({ ...editForm, name: event.target.value })} className="mt-1 w-full rounded-lg border border-[#E8CBB8] px-3 py-2" /></label>
                      <label className="text-sm font-medium">Description<input maxLength={500} value={editForm.description} onChange={(event) => setEditForm({ ...editForm, description: event.target.value })} className="mt-1 w-full rounded-lg border border-[#E8CBB8] px-3 py-2" /></label>
                      <label className="text-sm font-medium">Price (₹)<input required type="number" min="1" step="0.01" value={editForm.price} onChange={(event) => setEditForm({ ...editForm, price: event.target.value })} className="mt-1 w-full rounded-lg border border-[#E8CBB8] px-3 py-2" /></label>
                      <label className="text-sm font-medium">Preparation time<input required type="number" min="1" max="180" value={editForm.preparationTime} onChange={(event) => setEditForm({ ...editForm, preparationTime: event.target.value })} className="mt-1 w-full rounded-lg border border-[#E8CBB8] px-3 py-2" /></label>
                      <label className="text-sm font-medium">Category<select value={editForm.category} onChange={(event) => setEditForm({ ...editForm, category: event.target.value as MenuCategory })} className="mt-1 w-full rounded-lg border border-[#E8CBB8] px-3 py-2">{categories.map((category) => <option key={category} value={category}>{category}</option>)}</select></label>
                      <div className="flex items-end gap-3">
                        <button type="submit" disabled={isSaving} className="rounded-full bg-[#963F2B] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">Save changes</button>
                        <button type="button" onClick={() => setEditingMenuId(null)} className="text-sm font-semibold underline">Cancel</button>
                      </div>
                    </form>
                  ) : null}
                </article>
              ))}
            </div>
          </div>
        </section>

        {isAdmin ? (
          <>
            <SpecialMenuManager />
            <ReviewModeration />

            <section className="mt-10 rounded-[28px] border border-[#F0D5C8] bg-white p-5 shadow-sm sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#963F2B]">Sales analytics</p>
                  <h2 className="mt-1 font-display text-2xl font-semibold">Paid sales by day</h2>
                </div>
                <label className="text-sm font-medium">Period
                  <select value={salesDays} onChange={(event) => setSalesDays(Number(event.target.value))} className="ml-2 rounded-xl border border-[#E8CBB8] px-3 py-2">
                    {[7, 14, 30, 90].map((days) => <option key={days} value={days}>{days} days</option>)}
                  </select>
                </label>
              </div>
              {sales.length ? (
                <div className="mt-5 overflow-x-auto">
                  <table className="w-full min-w-[400px] text-left text-sm">
                    <thead><tr className="border-b border-[#F2D8CC] text-[#674946]"><th className="py-3">Date</th><th className="py-3">Paid orders</th><th className="py-3">Revenue</th></tr></thead>
                    <tbody>{sales.map((day) => <tr key={day.date} className="border-b border-[#F8E9E1]"><td className="py-3">{day.date}</td><td className="py-3">{day.orders}</td><td className="py-3 font-semibold">₹{day.revenue}</td></tr>)}</tbody>
                  </table>
                </div>
              ) : <p className="mt-5 text-sm text-[#674946]">No paid sales were recorded in this period.</p>}
            </section>

            <section className="mt-10 rounded-[28px] border border-[#F0D5C8] bg-white p-5 shadow-sm sm:p-7">
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#963F2B]">Account administration</p>
              <h2 className="mt-1 font-display text-2xl font-semibold">Create staff or admin account</h2>
              <form onSubmit={(event) => void createStaffAccount(event)} className="mt-5 grid gap-4 sm:grid-cols-2">
                <label className="text-sm font-medium">Full name<input required minLength={3} maxLength={60} value={accountForm.fullName} onChange={(event) => setAccountForm({ ...accountForm, fullName: event.target.value })} className="mt-1 w-full rounded-xl border border-[#E8CBB8] px-3 py-2.5" /></label>
                <label className="text-sm font-medium">Email<input required type="email" value={accountForm.email} onChange={(event) => setAccountForm({ ...accountForm, email: event.target.value })} className="mt-1 w-full rounded-xl border border-[#E8CBB8] px-3 py-2.5" /></label>
                <label className="text-sm font-medium">Temporary password<input required type="password" minLength={8} maxLength={72} value={accountForm.password} onChange={(event) => setAccountForm({ ...accountForm, password: event.target.value })} className="mt-1 w-full rounded-xl border border-[#E8CBB8] px-3 py-2.5" /></label>
                <label className="text-sm font-medium">Role<select value={accountForm.role} onChange={(event) => setAccountForm({ ...accountForm, role: event.target.value as 'canteen_staff' | 'admin' })} className="mt-1 w-full rounded-xl border border-[#E8CBB8] px-3 py-2.5"><option value="canteen_staff">Canteen staff</option><option value="admin">Admin</option></select></label>
                <button type="submit" disabled={isSaving} className="w-fit rounded-full bg-[#4A2922] px-5 py-3 font-semibold text-white disabled:opacity-60">{isSaving ? 'Creating…' : 'Create account'}</button>
              </form>
            </section>
          </>
        ) : null}
      </main>
    </div>
  );
}
