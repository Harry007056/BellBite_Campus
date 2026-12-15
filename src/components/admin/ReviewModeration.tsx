import { useCallback, useEffect, useState } from 'react';
import { apiClient, getApiErrorMessage } from '../../services/api';

type ModerationReview = {
  _id: string;
  rating: number;
  comment: string;
  createdAt: string;
  user: { fullName: string; email: string } | null;
  menuItem: { name: string } | null;
};

export function ReviewModeration() {
  const [reviews, setReviews] = useState<ModerationReview[]>([]);
  const [totalReviews, setTotalReviews] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const loadReviews = useCallback(async () => {
    setError('');
    setIsLoading(true);
    try {
      const { data } = await apiClient.get<{
        reviews: ModerationReview[];
        totalReviews: number;
        pages: number;
      }>('/reviews/admin', { params: { page, limit: 20 } });
      setReviews(data.reviews);
      setTotalReviews(data.totalReviews);
      setPages(Math.max(data.pages, 1));
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setIsLoading(false);
    }
  }, [page]);

  useEffect(() => { void loadReviews(); }, [loadReviews]);

  async function removeReview(review: ModerationReview) {
    if (!window.confirm(`Delete this review for ${review.menuItem?.name ?? 'the removed item'}?`)) return;
    setError('');
    setNotice('');
    try {
      await apiClient.delete(`/reviews/${review._id}`);
      setNotice('Review removed.');
      if (reviews.length === 1 && page > 1) {
        setPage((currentPage) => currentPage - 1);
      } else {
        await loadReviews();
      }
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    }
  }

  return (
    <section className="mt-10 rounded-[28px] border border-[#F0D5C8] bg-white p-5 shadow-sm sm:p-7">
      <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#963F2B]">Community feedback</p>
      <div className="mt-1 flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="font-display text-2xl font-semibold">Review moderation</h2>
        <span className="text-sm text-[#674946]">{totalReviews} total reviews</span>
      </div>
      {error ? <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p> : null}
      {notice ? <p role="status" className="mt-4 rounded-xl bg-green-50 px-4 py-3 text-sm text-green-900">{notice}</p> : null}
      {isLoading ? <p role="status" className="py-6 text-sm text-[#674946]">Loading reviews…</p> : null}
      {!isLoading && reviews.length === 0 ? <p className="py-6 text-sm text-[#674946]">There are no product reviews to moderate.</p> : null}
      <div className="mt-4 divide-y divide-[#F2D8CC]">
        {reviews.map((review) => (
          <article key={review._id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <p className="font-semibold">{review.menuItem?.name ?? 'Removed menu item'} · <span className="text-[#963F2B]">{review.rating}/5 stars</span></p>
              <p className="mt-1 text-sm text-[#674946]">{review.user?.fullName ?? 'Unknown customer'}{review.user?.email ? ` · ${review.user.email}` : ''} · {new Date(review.createdAt).toLocaleDateString('en-IN')}</p>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6">{review.comment}</p>
            </div>
            <button type="button" onClick={() => void removeReview(review)} className="shrink-0 text-sm font-semibold text-red-800 underline">Delete review</button>
          </article>
        ))}
      </div>
      {pages > 1 ? (
        <div className="mt-5 flex items-center justify-center gap-4">
          <button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="rounded-full border border-[#D99579] px-4 py-2 text-sm font-semibold disabled:opacity-50">Previous</button>
          <span className="text-sm text-[#674946]">Page {page} of {pages}</span>
          <button type="button" disabled={page >= pages} onClick={() => setPage((value) => value + 1)} className="rounded-full border border-[#D99579] px-4 py-2 text-sm font-semibold disabled:opacity-50">Next</button>
        </div>
      ) : null}
    </section>
  );
}
