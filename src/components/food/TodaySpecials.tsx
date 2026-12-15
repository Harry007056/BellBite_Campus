import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { FoodCard } from './FoodCard';
import { apiClient, getApiErrorMessage } from '../../services/api';
import type { MenuItem } from '../../types/api';

export function TodaySpecials() {
  const [specials, setSpecials] = useState<MenuItem[]>([]);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiClient.get<{ specials: MenuItem[] }>('/menu/specials/today')
      .then(({ data }) => {
        if (active) setSpecials(data.specials);
      })
      .catch((requestError: unknown) => {
        if (active) setError(getApiErrorMessage(requestError));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; };
  }, []);

  if (!isLoading && !error && specials.length === 0) return null;

  return (
    <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      <div className="mb-7 flex items-center gap-3">
        <Sparkles className="text-[#963F2B]" />
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#963F2B]">Fresh from the canteen</p>
          <h2 className="mt-1 font-display text-3xl font-semibold">Today’s specials</h2>
        </div>
      </div>
      {isLoading ? <p role="status" className="text-sm text-[#674946]">Loading today’s specials…</p> : null}
      {error ? <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p> : null}
      {!isLoading && !error ? (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
          {specials.map((special) => <FoodCard key={special._id} food={special} />)}
        </div>
      ) : null}
    </section>
  );
}
