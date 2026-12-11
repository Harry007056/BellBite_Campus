import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, RefreshCw } from 'lucide-react';
import { Navbar } from '../../components/layout/Navbar';
import { getApiErrorMessage } from '../../services/api';
import {
  cancelSubscription,
  getBillingHistory,
  getSubscriptionStatus,
  reactivateSubscription,
  type Subscription,
  type SubscriptionPayment
} from '../../services/subscriptions';

export function SubscriptionPage() {
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [payments, setPayments] = useState<SubscriptionPayment[]>([]);
  const [trialUsed, setTrialUsed] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  async function load() {
    setIsLoading(true);
    setError('');
    try {
      const [status, history] = await Promise.all([getSubscriptionStatus(), getBillingHistory()]);
      setSubscription(status.subscription);
      setTrialUsed(status.trialUsed);
      setPayments(history);
    } catch (loadError) {
      setError(getApiErrorMessage(loadError));
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => { void load(); }, []);

  async function updateCancellation(cancel: boolean) {
    setError('');
    setNotice('');
    try {
      if (cancel) await cancelSubscription();
      else await reactivateSubscription();
      setNotice(cancel ? 'Cancellation scheduled at the end of your period.' : 'Cancellation reversed.');
      await load();
    } catch (updateError) {
      setError(getApiErrorMessage(updateError));
    }
  }

  return (
    <div className="min-h-screen bg-[#F5EBDD] text-[#292725]">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <p className="text-sm font-bold uppercase tracking-[0.2em] text-[#C96F4A]">Subscription</p>
        <h1 className="mt-2 font-display text-4xl font-semibold">Manage your plan</h1>
        {error ? <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p> : null}
        {notice ? <p role="status" className="mt-5 rounded-xl bg-green-50 px-4 py-3 text-sm text-green-900">{notice}</p> : null}
        {isLoading ? <p className="mt-8">Loading subscription…</p> : null}

        {!isLoading ? (
          <section className="mt-8 grid gap-6 lg:grid-cols-[1fr,0.6fr]">
            <article className="rounded-[28px] border border-[#DFCDBA] bg-white p-6 shadow-sm">
              <p className="text-sm text-[#675F59]">Current plan</p>
              <h2 className="mt-2 font-display text-3xl font-semibold">{subscription?.plan?.name || 'No active plan'}</h2>
              {subscription ? (
                <>
                  <p className="mt-3 text-sm capitalize text-[#675F59]">Status: {subscription.status.replace(/_/g, ' ')}</p>
                  <p className="mt-1 text-sm text-[#675F59]">Current period ends {new Date(subscription.currentPeriodEnd).toLocaleDateString('en-IN')}</p>
                  {subscription.cancelAtPeriodEnd ? <p className="mt-3 rounded-xl bg-[#FFF3E7] px-4 py-3 text-sm text-[#7A4A38]">Cancellation is scheduled for the end of this period.</p> : null}
                  <div className="mt-6 flex flex-wrap gap-3">
                    {subscription.cancelAtPeriodEnd ? (
                      <button type="button" onClick={() => void updateCancellation(false)} className="rounded-full border border-[#C96F4A] px-5 py-2.5 font-bold text-[#C96F4A]">Keep subscription</button>
                    ) : (
                      <button type="button" onClick={() => void updateCancellation(true)} className="rounded-full border border-red-300 px-5 py-2.5 font-bold text-red-800">Cancel at period end</button>
                    )}
                    <Link to="/pricing" className="rounded-full bg-[#C96F4A] px-5 py-2.5 font-bold text-white">Change plan</Link>
                  </div>
                </>
              ) : (
                <Link to="/pricing" className="mt-6 inline-block rounded-full bg-[#C96F4A] px-5 py-3 font-bold text-white">View pricing plans</Link>
              )}
              {trialUsed ? <p className="mt-5 text-xs text-[#675F59]">A free trial has already been recorded for this account or eligible student identity.</p> : null}
            </article>

            <aside className="rounded-[28px] border border-[#DFCDBA] bg-[#292725] p-6 text-white">
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#EAB397]">Billing</p>
              <p className="mt-3 text-3xl font-bold">{payments.length}</p>
              <p className="text-sm text-white/70">billing records</p>
              <button type="button" onClick={() => void load()} className="mt-6 flex items-center gap-2 rounded-full border border-white/30 px-4 py-2 text-sm font-bold">
                <RefreshCw size={15} /> Refresh
              </button>
            </aside>
          </section>
        ) : null}

        <section className="mt-8 rounded-[28px] border border-[#DFCDBA] bg-white p-6 shadow-sm">
          <h2 className="font-display text-2xl font-semibold">Billing history</h2>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-sm">
              <thead><tr className="border-b border-[#E6D8C8] text-[#675F59]"><th className="py-3">Receipt</th><th>Plan</th><th>Date</th><th>Amount</th><th>Status</th><th>Record</th></tr></thead>
              <tbody>
                {payments.map((payment) => (
                  <tr key={payment._id} className="border-b border-[#F1E7DA]">
                    <td className="py-4 font-semibold">{payment.receiptNumber}</td>
                    <td>{payment.plan?.name || 'Subscription'}</td>
                    <td>{new Date(payment.createdAt).toLocaleDateString('en-IN')}</td>
                    <td>₹{(payment.amountInPaise / 100).toFixed(2)}</td>
                    <td className="capitalize">{payment.status}</td>
                    <td><a href={`/api/subscriptions/receipt/${payment._id}`} className="inline-flex items-center gap-1 font-bold text-[#C96F4A]" onClick={(event) => event.preventDefault()}><Download size={14} /> Receipt</a></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!payments.length && !isLoading ? <p className="py-8 text-sm text-[#675F59]">No billing records yet.</p> : null}
          </div>
        </section>
      </main>
    </div>
  );
}
