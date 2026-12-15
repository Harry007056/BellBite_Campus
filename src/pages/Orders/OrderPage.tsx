import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Clock3, PackageCheck, ReceiptText, Truck } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { Footer } from '../../components/layout/Footer';
import { Navbar } from '../../components/layout/Navbar';
import { useOrderTracking } from '../../hooks/useOrderTracking';
import { apiClient, getApiErrorMessage } from '../../services/api';
import { payForOrder } from '../../services/payments';
import { useAuthStore } from '../../store/authStore';
import type { Order } from '../../types/api';

const statusSteps: Order['orderStatus'][] = ['placed', 'confirmed', 'preparing', 'ready', 'completed'];
const statusLabels: Record<Order['orderStatus'], string> = {
  placed: 'Placed',
  confirmed: 'Confirmed',
  preparing: 'Preparing',
  ready: 'Ready for pickup',
  completed: 'Completed',
  cancelled: 'Cancelled'
};

function formatDate(value: string) {
  return new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

export function OrderPage() {
  const { orderId } = useParams();
  const user = useAuthStore((state) => state.user);
  const [orders, setOrders] = useState<Order[]>([]);
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isWorking, setIsWorking] = useState(false);
  const [currentTime, setCurrentTime] = useState(Date.now());

  const loadOrder = useCallback(async () => {
    if (!orderId) return;
    const { data } = await apiClient.get<{ order: Order }>(`/orders/${orderId}`);
    setOrder(data.order);
  }, [orderId]);
  const handleOrderUpdate = useCallback(() => {
    void loadOrder().catch((requestError: unknown) => setError(getApiErrorMessage(requestError)));
  }, [loadOrder]);
  const { connectionError } = useOrderTracking(orderId, handleOrderUpdate);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError('');
    const request = orderId
      ? apiClient.get<{ order: Order }>(`/orders/${orderId}`).then(({ data }) => {
          if (active) setOrder(data.order);
        })
      : apiClient.get<{ orders: Order[] }>('/orders/my').then(({ data }) => {
          if (active) setOrders(data.orders);
        });
    request
      .catch((requestError: unknown) => {
        if (active) setError(getApiErrorMessage(requestError));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; };
  }, [orderId]);

  useEffect(() => {
    if (!orderId || !order || ['completed', 'cancelled'].includes(order.orderStatus)) return;
    const timer = window.setInterval(() => {
      void loadOrder().catch((requestError: unknown) => setError(getApiErrorMessage(requestError)));
    }, 10000);
    return () => window.clearInterval(timer);
  }, [loadOrder, order, orderId]);

  useEffect(() => {
    if (order?.orderStatus !== 'preparing' || !order.preparationEndsAt) return;
    const timer = window.setInterval(() => setCurrentTime(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [order?.orderStatus, order?.preparationEndsAt]);

  async function cancelOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!order) return;
    setError('');
    setIsWorking(true);
    try {
      const { data } = await apiClient.patch<{ order: Order }>(`/orders/${order._id}/cancel`, { reason: cancelReason });
      setOrder(data.order);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setIsWorking(false);
    }
  }

  async function retryPayment() {
    if (!order) return;
    setError('');
    setIsWorking(true);
    try {
      await payForOrder(order, user?.fullName ?? '', user?.email ?? '');
      await loadOrder();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
      await loadOrder().catch((refreshError: unknown) => setError(`${getApiErrorMessage(requestError)} ${getApiErrorMessage(refreshError)}`));
    } finally {
      setIsWorking(false);
    }
  }

  const preparationEndTime = order?.preparationEndsAt
    ? new Date(order.preparationEndsAt).getTime()
    : null;
  const remainingSeconds = preparationEndTime !== null && Number.isFinite(preparationEndTime)
    ? Math.max(0, Math.ceil((preparationEndTime - currentTime) / 1000))
    : null;
  const countdown = remainingSeconds === null
    ? null
    : `${String(Math.floor(remainingSeconds / 60)).padStart(2, '0')}:${String(remainingSeconds % 60).padStart(2, '0')}`;

  if (!orderId) {
    return (
      <div className="min-h-screen bg-[#FFF3E7] text-[#4A2922]">
        <Navbar />
        <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-[#963F2B]">Your orders</p>
          <h1 className="mt-2 font-display text-4xl font-semibold">Order history</h1>
          {error ? <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p> : null}
          {isLoading ? <p role="status" className="py-10">Loading orders…</p> : null}
          {!isLoading && !error && orders.length === 0 ? (
            <div className="mt-8 rounded-[28px] border border-[#F0D5C8] bg-white p-8 text-center">
              <p className="text-lg font-semibold">You have not placed an order yet.</p>
              <Link to="/menu" className="mt-4 inline-block rounded-full bg-[#963F2B] px-5 py-3 font-semibold text-white">Browse menu</Link>
            </div>
          ) : null}
          <div className="mt-8 space-y-4">
            {orders.map((entry) => (
              <Link key={entry._id} to={`/orders/${entry._id}`} className="block rounded-[24px] border border-[#F0D5C8] bg-white p-5 shadow-sm transition hover:-translate-y-0.5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="font-bold">{entry.orderNumber}</p>
                    <p className="mt-1 text-sm text-[#674946]">{formatDate(entry.createdAt)} · {entry.items.length} items</p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-[#963F2B]">₹{entry.totalAmount}</p>
                    <p className="mt-1 text-sm capitalize text-[#674946]">{statusLabels[entry.orderStatus]}</p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FFF3E7] text-[#4A2922]">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        {error ? <p role="alert" className="mb-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p> : null}
        {isLoading ? <p role="status" className="py-10">Loading order…</p> : null}
        {!isLoading && order ? (
          <>
            <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div>
                <Link to="/orders" className="text-sm font-semibold text-[#963F2B] underline">← Order history</Link>
                <p className="mt-4 text-sm font-bold uppercase tracking-[0.2em] text-[#963F2B]">Order tracking</p>
                <h1 className="mt-2 font-display text-4xl font-semibold md:text-5xl">{order.orderNumber}</h1>
                <p className="mt-2 text-sm text-[#674946]">Placed {formatDate(order.createdAt)}</p>
              </div>
              <div className="rounded-full bg-[#FDE7DE] px-4 py-2 text-sm font-bold capitalize text-[#963F2B]">
                {statusLabels[order.orderStatus]}
              </div>
            </div>

            <div className="grid gap-8 lg:grid-cols-[1.2fr,0.8fr]">
              <section className="space-y-6">
                <div className="rounded-[30px] border border-[#F0D5C8] bg-white p-6 shadow-sm">
                  <div className="mb-5 flex items-center gap-3">
                    <Truck className="text-[#963F2B]" />
                    <h2 className="font-display text-2xl font-semibold">Order progress</h2>
                  </div>
                  {order.orderStatus === 'cancelled' ? (
                    <p className="rounded-xl bg-red-50 p-4 text-sm text-red-800">This order was cancelled. {order.cancellationReason}</p>
                  ) : (
                    <ol className="grid gap-5 sm:grid-cols-5">
                      {statusSteps.map((step, index) => {
                        const currentIndex = statusSteps.indexOf(order.orderStatus);
                        const completed = index <= currentIndex;
                        return (
                          <li key={step} className="flex items-center gap-3 text-left sm:flex-col sm:text-center">
                            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 ${completed ? 'border-[#963F2B] bg-[#963F2B] text-white' : 'border-[#EFCDBB] bg-[#FFF3E7] text-[#7C5A52]'}`}>
                              {completed ? <CheckCircle2 size={18} /> : index + 1}
                            </span>
                            <span className="text-sm font-semibold">{statusLabels[step]}</span>
                          </li>
                        );
                      })}
                    </ol>
                  )}
                  {order.orderStatus === 'preparing' ? (
                    <p role="timer" aria-live="polite" className="mt-5 rounded-xl bg-[#FFF3E7] p-4 text-sm font-semibold text-[#674946]">
                      {countdown === null
                        ? 'Preparation countdown is unavailable for this order.'
                        : remainingSeconds === 0
                          ? 'Estimated preparation time elapsed. Waiting for the canteen status update.'
                          : `Estimated time remaining: ${countdown}`}
                    </p>
                  ) : order.orderStatus !== 'cancelled' ? (
                    <p className="mt-5 text-sm text-[#674946]">Estimated preparation: {order.estimatedPreparationTime} minutes · Updates arrive live when connected and refresh every 10 seconds.</p>
                  ) : null}
                  {connectionError ? <p className="mt-2 text-xs text-[#674946]">Live updates are unavailable; automatic status refresh is still active.</p> : null}
                </div>

                <div className="rounded-[30px] border border-[#F0D5C8] bg-white p-6 shadow-sm">
                  <div className="mb-5 flex items-center gap-3">
                    <PackageCheck className="text-[#963F2B]" />
                    <h2 className="font-display text-2xl font-semibold">Ordered items</h2>
                  </div>
                  <div className="space-y-4">
                    {order.items.map((item, index) => (
                      <div key={`${item.menuItem}-${index}`} className="flex items-center justify-between gap-4 rounded-2xl bg-[#FFF9F4] p-4">
                        <div>
                          <p className="font-semibold">{item.name}</p>
                          <p className="text-sm text-[#674946]">Qty: {item.quantity} × ₹{item.price}</p>
                        </div>
                        <p className="font-bold text-[#963F2B]">₹{item.price * item.quantity}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              <aside className="space-y-6">
                <div className="rounded-[30px] border border-[#F0D5C8] bg-white p-6 shadow-sm">
                  <div className="mb-4 flex items-center gap-3">
                    <ReceiptText className="text-[#963F2B]" />
                    <h2 className="font-display text-2xl font-semibold">Payment summary</h2>
                  </div>
                  <div className="space-y-3 text-sm text-[#573F3A]">
                    <div className="flex justify-between"><span>Subtotal</span><span>₹{order.subtotal}</span></div>
                    <hr className="my-2 border-[#F2D8CC]" />
                    <div className="flex justify-between text-base font-bold text-[#4A2922]"><span>Total</span><span>₹{order.totalAmount}</span></div>
                    <div className="flex justify-between"><span>Method</span><span className="capitalize">{order.paymentMethod === 'cash' ? 'Pay at pickup' : 'Online'}</span></div>
                    <div className="flex justify-between"><span>Payment status</span><span className="capitalize">{order.paymentStatus}</span></div>
                  </div>
                  {order.paymentMethod === 'online' && order.paymentStatus !== 'paid' && order.orderStatus !== 'cancelled' ? (
                    <button type="button" disabled={isWorking} onClick={() => void retryPayment()} className="mt-5 w-full rounded-full bg-[#963F2B] px-5 py-3 font-semibold text-white disabled:opacity-60">
                      {isWorking ? 'Opening checkout…' : 'Pay now / retry'}
                    </button>
                  ) : null}
                  {order.orderStatus === 'placed' && order.paymentStatus !== 'paid' ? (
                    <form onSubmit={(event) => void cancelOrder(event)} className="mt-5 border-t border-[#F2D8CC] pt-5">
                      <label className="block text-sm font-semibold" htmlFor="cancel-reason">Cancel order</label>
                      <input id="cancel-reason" maxLength={200} value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} placeholder="Reason (optional)" className="mt-2 w-full rounded-xl border border-[#E8CBB8] px-3 py-2" />
                      <button type="submit" disabled={isWorking} className="mt-3 text-sm font-semibold text-[#963F2B] underline disabled:opacity-50">Cancel this order</button>
                    </form>
                  ) : null}
                </div>

                <div className="rounded-[30px] bg-[#4A2922] p-6 text-white shadow-sm">
                  <div className="mb-4 flex items-center gap-3">
                    <Clock3 className="text-[#F5C2A8]" />
                    <h2 className="font-display text-2xl font-semibold">Pickup details</h2>
                  </div>
                  <p className="text-sm leading-7 text-[#F4D8CB]">
                    Collect your order at the canteen pickup counter. {order.orderStatus === 'ready' ? 'Your order is ready for pickup.' : 'We will update the status when it is ready.'}
                  </p>
                </div>
              </aside>
            </div>
          </>
        ) : null}
      </main>
      <Footer />
    </div>
  );
}
