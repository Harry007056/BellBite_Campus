import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Navbar } from '../../components/layout/Navbar';
import { useAuthStore } from '../../store/authStore';
import { getApiErrorMessage } from '../../services/api';
import { createSubscriptionCheckout, verifySubscriptionPayment } from '../../services/subscriptions';

export function CheckoutPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const planId = (location.state as { planId?: string } | null)?.planId;
  const [error, setError] = useState('');
  const [isOpening, setIsOpening] = useState(false);

  useEffect(() => {
    if (!planId) navigate('/pricing', { replace: true });
  }, [navigate, planId]);

  async function openCheckout() {
    if (!planId) return;
    setError('');
    setIsOpening(true);
    try {
      const checkout = await createSubscriptionCheckout(planId);
      if (!window.Razorpay) throw new Error('Razorpay checkout could not load. Refresh and try again.');
      await new Promise<void>((resolve, reject) => {
        const instance = new window.Razorpay!({
          key: checkout.key,
          amount: checkout.amount,
          currency: checkout.currency,
          name: 'BellBite Campus',
          description: `${checkout.plan.name} monthly subscription`,
          ...(checkout.checkoutType === 'subscription'
            ? { subscription_id: checkout.razorpaySubscriptionId }
            : { order_id: checkout.razorpayOrderId }),
          prefill: { name: user?.fullName || '', email: user?.email || '' },
          handler: (result) => {
            verifySubscriptionPayment(result)
              .then(() => navigate('/subscription/success'))
              .catch((verificationError) => reject(verificationError));
          },
          modal: { ondismiss: () => reject(new Error('Checkout was cancelled before payment completed.')) }
        });
        instance.on('payment.failed', (response) => reject(new Error(response.error?.description || 'Payment failed.')));
        instance.open();
      });
    } catch (checkoutError) {
      setError(getApiErrorMessage(checkoutError));
    } finally {
      setIsOpening(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F5EBDD] text-[#292725]">
      <Navbar />
      <main className="mx-auto max-w-2xl px-4 py-12">
        <section className="rounded-[28px] border border-[#DFCDBA] bg-white p-6 text-center shadow-sm sm:p-10">
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-[#C96F4A]">Secure checkout</p>
          <h1 className="mt-3 font-display text-3xl font-semibold">Confirm your subscription</h1>
          <p className="mt-3 text-sm leading-6 text-[#675F59]">Payment is verified and activated by the BellBite server. The displayed checkout amount is generated from the selected plan.</p>
          {error ? <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p> : null}
          <button type="button" onClick={() => void openCheckout()} disabled={isOpening} className="mt-7 rounded-full bg-[#C96F4A] px-6 py-3 font-bold text-white disabled:opacity-60">
            {isOpening ? 'Opening secure checkout…' : 'Pay securely with Razorpay'}
          </button>
        </section>
      </main>
    </div>
  );
}
