import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { apiClient, getApiErrorMessage } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { ProductReviews } from './ProductReviews';
import type { MenuItem } from '../../types/api';

type FoodCardProps = {
  food: MenuItem;
};

export function FoodCard({ food }: FoodCardProps) {
  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  const location = useLocation();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [reviewStats, setReviewStats] = useState({
    averageRating: food.averageRating ?? 0,
    totalReviews: food.reviewCount ?? 0
  });
  const canOrder = user?.role === 'student' || user?.role === 'faculty';

  useEffect(() => {
    setReviewStats({
      averageRating: food.averageRating ?? 0,
      totalReviews: food.reviewCount ?? 0
    });
  }, [food.averageRating, food.reviewCount]);

  const updateReviewStats = useCallback((stats: { averageRating: number; totalReviews: number }) => {
    setReviewStats(stats);
  }, []);

  async function addToCart() {
    if (!user) {
      navigate('/login', { state: { from: { pathname: location.pathname } } });
      return;
    }
    if (!canOrder) return;
    setError('');
    setMessage('');
    setIsAdding(true);
    try {
      await apiClient.post('/cart/add', { menuItemId: food._id, quantity: 1 });
      setMessage('Added to cart');
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setIsAdding(false);
    }
  }

  return (
    <article className="overflow-hidden rounded-[28px] border border-[#F2D8CC] bg-white shadow-[0_20px_40px_rgba(86,46,34,0.08)] transition-transform duration-200 hover:-translate-y-1">
      <div className="relative">
        <img
          src={food.image?.url || 'https://images.unsplash.com/photo-1788602564560-9bcbf0f9acb6?auto=format&fit=crop&w=900&q=80'}
          alt={food.name}
          className="h-52 w-full object-cover"
        />
        <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1 text-xs font-bold capitalize text-[#963F2B] shadow-sm">
          {food.preparationTime} min
        </span>
      </div>

      <div className="space-y-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#C96C4B]">{food.category}</p>
            <h3 className="mt-2 text-xl font-bold text-[#4A2922]">{food.name}</h3>
          </div>
          <span className="rounded-full bg-[#FFF3E7] px-3 py-1 text-sm font-semibold text-[#963F2B]">
            ₹{food.price}
          </span>
        </div>

        <p className="min-h-12 text-sm leading-6 text-[#5C3D37]">{food.description}</p>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-medium text-[#4A2922]">
            <span className={`inline-flex h-2.5 w-2.5 rounded-full ${food.isAvailable ? 'bg-emerald-500' : 'bg-gray-400'}`} />
            {food.isAvailable ? 'Available' : 'Unavailable'}
          </div>
          <button
            type="button"
            disabled={!food.isAvailable || isAdding || (!!user && !canOrder)}
            onClick={() => void addToCart()}
            className="rounded-full bg-[#963F2B] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-transform hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isAdding ? 'Adding…' : user && !canOrder ? 'Customer orders only' : 'Add to cart'}
          </button>
        </div>
        <p className="text-sm font-medium text-[#674946]">
          <span className="text-[#963F2B]" aria-hidden="true">★</span>{' '}
          {reviewStats.averageRating.toFixed(1)} · {reviewStats.totalReviews} reviews
        </p>
        <ProductReviews menuItemId={food._id} onSummaryChange={updateReviewStats} />
        {message ? <p role="status" className="text-sm text-green-800">{message}</p> : null}
        {error ? <p role="alert" className="text-sm text-red-800">{error}</p> : null}
      </div>
    </article>
  );
}
