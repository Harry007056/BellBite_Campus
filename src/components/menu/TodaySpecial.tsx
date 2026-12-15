import { useCallback, useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { FoodCard } from '../food/FoodCard';
import { apiClient, getApiErrorMessage } from '../../services/api';
import type { MenuItem } from '../../types/api';

const refreshIntervalMs = 30_000;

export function TodaySpecial() {
  const [specials, setSpecials] = useState<MenuItem[]>([]);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const loadSpecials = useCallback(async () => {
    setError('');
    try {
      const { data } = await apiClient.get<{ specials: MenuItem[] }>('/menu/specials/today');
      setSpecials(data.specials);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSpecials();
    const interval = window.setInterval(() => void loadSpecials(), refreshIntervalMs);
    return () => window.clearInterval(interval);
  }, [loadSpecials]);

  return (
    <section className="mt-10 rounded-[30px] border border-[#F0D5C8] bg-[#FFF9F4] p-5 shadow-sm sm:p-7">
      <div className="mb-6 flex items-center gap-3">
        <Sparkles className="text-[#963F2B]" />
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#963F2B]">Fresh from the canteen</p>
          <h2 className="mt-1 font-display text-3xl font-semibold">Today’s Special</h2>
        </div>
      </div>
      {isLoading ? <p role="status" className="py-4 text-sm text-[#674946]">Loading today’s special…</p> : null}
      {error ? <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p> : null}
      {!isLoading && !error && specials.length === 0 ? (
        <p className="rounded-xl border border-[#F0D5C8] bg-white px-4 py-5 text-sm text-[#674946]">
          No special items are available today.
        </p>
      ) : null}
      {specials.length > 0 ? (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
          {specials.map((special) => <FoodCard key={special._id} food={special} />)}
        </div>
      ) : null}
    </section>
  );
}
