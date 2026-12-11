import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Utensils } from 'lucide-react';
import { Navbar } from '../../components/layout/Navbar';
import { useAuthStore } from '../../store/authStore';
import { getApiErrorMessage } from '../../services/api';
import { getPricingPlans, startSubscriptionTrial, type PricingPlan } from '../../services/subscriptions';

export function PricingPage() {
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  const [plans, setPlans] = useState<PricingPlan[]>([]);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isStartingTrial, setIsStartingTrial] = useState(false);
  const canManageSubscription = user?.role === 'admin';

  useEffect(() => {
    setIsLoading(true);
    getPricingPlans('canteen')
      .then(setPlans)
      .catch((loadError) => setError(getApiErrorMessage(loadError)))
      .finally(() => setIsLoading(false));
  }, []);

  async function subscribe(plan: PricingPlan, startTrial = false) {
    setError('');
    if (!user) {
      navigate('/login', { state: { from: '/pricing' } });
      return;
    }
    if (!canManageSubscription) {
      setError('Only a canteen administrator can manage its subscription. Staff inherit their canteen plan.');
      return;
    }
    if (startTrial) {
      setIsStartingTrial(true);
      try {
        await startSubscriptionTrial(plan._id);
        navigate('/subscription/success');
      } catch (subscribeError) {
        setError(getApiErrorMessage(subscribeError));
      } finally {
        setIsStartingTrial(false);
      }
      return;
    }
    navigate('/checkout', { state: { planId: plan._id } });
  }

  return (
    <div className="min-h-screen bg-[#F5EBDD] text-[#292725]">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-sm font-bold uppercase tracking-[0.24em] text-[#C96F4A]">Canteen subscriptions</p>
          <h1 className="mt-3 font-display text-4xl font-semibold sm:text-5xl">Choose a plan for your canteen</h1>
          <p className="mt-4 text-[#675F59]">Three monthly plans, transparent INR pricing, and a 30-day trial for eligible canteens.</p>
        </div>

        {error ? <p role="alert" className="mx-auto mt-6 max-w-2xl rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p> : null}
        {isLoading ? <p className="mt-10 text-center">Loading plans…</p> : null}

        <section className="mt-10 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {plans.map((plan, index) => (
            <article key={plan._id} className={`relative flex flex-col rounded-[28px] border bg-white p-6 shadow-sm ${index === 1 ? 'border-[#C96F4A] shadow-[0_18px_50px_rgba(201,111,74,0.16)]' : 'border-[#DFCDBA]'}`}>
              {index === 1 ? <span className="absolute right-5 top-5 rounded-full bg-[#292725] px-3 py-1 text-xs font-bold text-white">Popular</span> : null}
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F5EBDD] text-[#C96F4A]">
                <Utensils size={22} />
              </div>
              <h2 className="mt-5 font-display text-2xl font-semibold">{plan.name}</h2>
              <div className="mt-3 flex items-end gap-1">
                <span className="text-4xl font-bold text-[#C96F4A]">₹{plan.priceInr}</span>
                <span className="pb-1 text-sm text-[#675F59]">/ month</span>
              </div>
              <p className="mt-2 text-sm text-[#675F59]">Billed every {plan.billingPeriodDays} days</p>
              <ul className="mt-6 flex-1 space-y-3">
                {plan.features.map((feature) => (
                  <li key={feature.key} className="flex gap-3 text-sm">
                    <Check className="mt-0.5 shrink-0 text-[#C96F4A]" size={16} />
                    {feature.label}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                disabled={isStartingTrial || (Boolean(user) && !canManageSubscription)}
                onClick={() => void subscribe(plan)}
                className="mt-7 rounded-full bg-[#C96F4A] px-5 py-3 font-bold text-white transition hover:bg-[#A95638] disabled:opacity-60"
              >
                {user && !canManageSubscription ? 'For canteen admins' : 'Subscribe'}
              </button>
              {plan.trialEligible ? (
                <button
                  type="button"
                  disabled={isStartingTrial || (Boolean(user) && !canManageSubscription)}
                  onClick={() => void subscribe(plan, true)}
                  className="mt-3 rounded-full border border-[#C96F4A] px-5 py-3 font-bold text-[#C96F4A] disabled:opacity-60"
                >
                  {isStartingTrial ? 'Starting trial…' : `${plan.trialDays}-day free trial`}
                </button>
              ) : null}
            </article>
          ))}
        </section>

        <section className="mt-16 rounded-[28px] border border-[#DFCDBA] bg-white p-6 sm:p-8">
          <h2 className="font-display text-2xl font-semibold">Frequently asked questions</h2>
          <div className="mt-5 grid gap-5 md:grid-cols-2">
            {[
              ['Can I cancel anytime?', 'You can cancel at any time. Your current plan remains active until the end of the paid period.'],
              ['What happens after the trial?', 'The trial expires automatically. Subscribe before expiry to keep your canteen features active.'],
              ['Can I change plans?', 'Yes. Open Subscription, choose another plan, and complete secure checkout.'],
              ['Who is billed for canteen staff?', 'Canteen staff inherit the subscription owned by their canteen administrator. Students can continue ordering without a subscription.']
            ].map(([question, answer]) => (
              <article key={question} className="rounded-2xl bg-[#F8F2EA] p-5">
                <h3 className="font-bold">{question}</h3>
                <p className="mt-2 text-sm leading-6 text-[#675F59]">{answer}</p>
              </article>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
