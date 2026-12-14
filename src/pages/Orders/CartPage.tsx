import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Footer } from '../../components/layout/Footer';
import { Navbar } from '../../components/layout/Navbar';
import { apiClient, getApiErrorMessage } from '../../services/api';
import { payForOrder } from '../../services/payments';
import { useAuthStore } from '../../store/authStore';
import type { Cart, CartItem, Order } from '../../types/api';

type CartResponse = { cart: Cart };

export function CartPage() {
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  const [cart, setCart] = useState<Cart>({ items: [] });
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'online'>('cash');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [retryOrderId, setRetryOrderId] = useState('');

  const subtotal = useMemo(
    () => cart.items.reduce((sum, item) => sum + item.menuItem.price * item.quantity, 0),
    [cart.items]
  );

  async function loadCart() {
    const { data } = await apiClient.get<CartResponse>('/cart');
    setCart(data.cart);
  }

  useEffect(() => {
    let active = true;
    apiClient.get<CartResponse>('/cart')
      .then(({ data }) => {
        if (active) setCart(data.cart);
      })
      .catch((requestError: unknown) => {
        if (active) setError(getApiErrorMessage(requestError));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; };
  }, []);

  async function updateQuantity(item: CartItem, quantity: number) {
    setError('');
    try {
      const { data } = await apiClient.patch<CartResponse>(`/cart/update/${item._id}`, { quantity });
      setCart(data.cart);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    }
  }

  async function removeItem(item: CartItem) {
    setError('');
    try {
      const { data } = await apiClient.delete<CartResponse>(`/cart/remove/${item._id}`);
      setCart(data.cart);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    }
  }

  async function clearCart() {
    setError('');
    try {
      await apiClient.delete('/cart/clear');
      setCart({ items: [] });
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    }
  }

  async function checkout() {
    setError('');
    setRetryOrderId('');
    setIsCheckingOut(true);
    try {
      const { data } = await apiClient.post<{ order: Order }>('/orders', { paymentMethod });
      if (paymentMethod === 'online') {
        try {
          await payForOrder(data.order, user?.fullName ?? '', user?.email ?? '');
        } catch (paymentError) {
          setRetryOrderId(data.order._id);
          throw paymentError;
        }
      }
      navigate(`/orders/${data.order._id}`, { replace: true });
    } catch (requestError) {
      const message = getApiErrorMessage(requestError);
      setError(message);
      try {
        await loadCart();
      } catch (refreshError) {
        setError(`${message} Could not refresh the cart: ${getApiErrorMessage(refreshError)}`);
      }
    } finally {
      setIsCheckingOut(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FFF3E7] text-[#4A2922]">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <p className="text-sm font-bold uppercase tracking-[0.2em] text-[#963F2B]">Your basket</p>
        <h1 className="mt-2 font-display text-4xl font-semibold">Review your cart</h1>
        {error ? <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p> : null}
        {retryOrderId ? <Link to={`/orders/${retryOrderId}`} className="mt-3 inline-block font-semibold text-[#963F2B] underline">Open order to retry payment</Link> : null}

        <section className="mt-8 rounded-[28px] border border-[#F0D5C8] bg-white p-5 shadow-sm sm:p-8">
          {isLoading ? <p role="status" className="py-8 text-center">Loading cart…</p> : null}
          {!isLoading && cart.items.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-lg font-semibold">Your cart is empty.</p>
              <Link to="/menu" className="mt-4 inline-block rounded-full bg-[#963F2B] px-5 py-3 font-semibold text-white">Browse menu</Link>
            </div>
          ) : null}
          {!isLoading && cart.items.length > 0 ? (
            <>
              <div className="space-y-4">
                {cart.items.map((item) => (
                  <article key={item._id} className="flex flex-col gap-4 rounded-2xl bg-[#FFF9F4] p-4 sm:flex-row sm:items-center">
                    <img src={item.menuItem.image?.url || 'https://images.unsplash.com/photo-1788602564560-9bcbf0f9acb6?auto=format&fit=crop&w=300&q=80'} alt="" className="h-24 w-full rounded-xl object-cover sm:w-28" />
                    <div className="min-w-0 flex-1">
                      <h2 className="font-semibold">{item.menuItem.name}</h2>
                      <p className="mt-1 text-sm text-[#674946]">₹{item.menuItem.price} each</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <button type="button" aria-label={`Decrease ${item.menuItem.name} quantity`} disabled={item.quantity <= 1} onClick={() => void updateQuantity(item, item.quantity - 1)} className="h-9 w-9 rounded-full border border-[#D99579] font-bold disabled:opacity-40">−</button>
                      <span className="min-w-6 text-center font-semibold">{item.quantity}</span>
                      <button type="button" aria-label={`Increase ${item.menuItem.name} quantity`} disabled={item.quantity >= 20} onClick={() => void updateQuantity(item, item.quantity + 1)} className="h-9 w-9 rounded-full border border-[#D99579] font-bold disabled:opacity-40">+</button>
                    </div>
                    <p className="w-20 text-right font-bold text-[#963F2B]">₹{item.menuItem.price * item.quantity}</p>
                    <button type="button" onClick={() => void removeItem(item)} className="text-sm font-semibold text-[#963F2B] underline">Remove</button>
                  </article>
                ))}
              </div>

              <div className="mt-8 grid gap-8 border-t border-[#F2D8CC] pt-6 md:grid-cols-[1fr,320px]">
                <div>
                  <h2 className="font-display text-xl font-semibold">Payment method</h2>
                  <div className="mt-3 flex flex-wrap gap-3">
                    {(['cash', 'online'] as const).map((method) => (
                      <label key={method} className={`cursor-pointer rounded-full border px-4 py-2.5 text-sm font-semibold capitalize ${paymentMethod === method ? 'border-[#963F2B] bg-[#FDE7DE]' : 'border-[#E8CBB8]'}`}>
                        <input type="radio" name="paymentMethod" value={method} checked={paymentMethod === method} onChange={() => setPaymentMethod(method)} className="sr-only" />
                        {method === 'cash' ? 'Pay at pickup' : 'Pay online'}
                      </label>
                    ))}
                  </div>
                  <p className="mt-3 text-sm text-[#674946]">Orders are priced by the canteen menu. No extra fees are added.</p>
                  <button type="button" onClick={() => void clearCart()} className="mt-5 text-sm font-semibold text-[#963F2B] underline">Clear cart</button>
                </div>
                <div className="rounded-2xl bg-[#FFF3E7] p-5">
                  <div className="flex justify-between font-semibold"><span>Subtotal</span><span>₹{subtotal}</span></div>
                  <div className="mt-4 flex justify-between text-lg font-bold"><span>Total</span><span>₹{subtotal}</span></div>
                  <button type="button" disabled={isCheckingOut} onClick={() => void checkout()} className="mt-5 w-full rounded-full bg-[#963F2B] px-5 py-3 font-semibold text-white disabled:opacity-60">
                    {isCheckingOut ? 'Placing order…' : paymentMethod === 'online' ? 'Place order and pay' : 'Place cash order'}
                  </button>
                </div>
              </div>
            </>
          ) : null}
        </section>
      </main>
      <Footer />
    </div>
  );
}
