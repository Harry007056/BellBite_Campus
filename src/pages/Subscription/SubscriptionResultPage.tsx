import { CheckCircle2, XCircle } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { Navbar } from '../../components/layout/Navbar';

export function SubscriptionResultPage() {
  const { result = 'success' } = useParams();
  const success = result === 'success';
  return (
    <div className="min-h-screen bg-[#F5EBDD] text-[#292725]">
      <Navbar />
      <main className="mx-auto max-w-xl px-4 py-16">
        <section className="rounded-[28px] border border-[#DFCDBA] bg-white p-8 text-center shadow-sm">
          {success ? <CheckCircle2 className="mx-auto text-green-700" size={64} /> : <XCircle className="mx-auto text-red-700" size={64} />}
          <h1 className="mt-5 font-display text-3xl font-semibold">{success ? 'Subscription confirmed' : 'Payment unsuccessful'}</h1>
          <p className="mt-3 text-sm text-[#675F59]">{success ? 'Your plan is active or your trial has started.' : 'No subscription change was confirmed. You can safely retry checkout.'}</p>
          <Link to="/subscription" className="mt-7 inline-block rounded-full bg-[#C96F4A] px-6 py-3 font-bold text-white">Open subscription</Link>
        </section>
      </main>
    </div>
  );
}
