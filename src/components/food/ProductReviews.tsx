import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { apiClient, getApiErrorMessage } from '../../services/api';
import { useAuthStore } from '../../store/authStore';

type ReviewEntry = {
  _id: string;
  user: string | { fullName: string };
  rating: number;
  comment: string;
  createdAt: string;
};

type ReviewSummary = {
  averageRating: number;
  totalReviews: number;
  reviews: ReviewEntry[];
};

type OwnReviewResponse = {
  eligibleToReview: boolean;
  review: ReviewEntry | null;
};

type ProductReviewsProps = {
  menuItemId: string;
  onSummaryChange: (summary: Pick<ReviewSummary, 'averageRating' | 'totalReviews'>) => void;
};

export function ProductReviews({ menuItemId, onSummaryChange }: ProductReviewsProps) {
  const user = useAuthStore((state) => state.user);
  const canReview = user?.role === 'student' || user?.role === 'faculty';
  const [isOpen, setIsOpen] = useState(false);
  const [summary, setSummary] = useState<ReviewSummary | null>(null);
  const [ownReview, setOwnReview] = useState<ReviewEntry | null>(null);
  const [eligibleToReview, setEligibleToReview] = useState(false);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const loadReviews = useCallback(async () => {
    setError('');
    setIsLoading(true);
    try {
      const summaryRequest = apiClient.get<ReviewSummary>(`/reviews/menu/${menuItemId}`);
      const ownReviewRequest = canReview
        ? apiClient.get<OwnReviewResponse>(`/reviews/mine/${menuItemId}`)
        : Promise.resolve(null);
      const [summaryResponse, ownResponse] = await Promise.all([summaryRequest, ownReviewRequest]);
      setSummary(summaryResponse.data);
      onSummaryChange({
        averageRating: summaryResponse.data.averageRating,
        totalReviews: summaryResponse.data.totalReviews
      });
      if (ownResponse) {
        setOwnReview(ownResponse.data.review);
        setEligibleToReview(ownResponse.data.eligibleToReview);
        setRating(ownResponse.data.review?.rating ?? 5);
        setComment(ownResponse.data.review?.comment ?? '');
      }
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setIsLoading(false);
    }
  }, [canReview, menuItemId, onSummaryChange]);

  useEffect(() => {
    if (isOpen) void loadReviews();
  }, [isOpen, loadReviews]);

  async function saveReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setIsSaving(true);
    try {
      const payload = { rating, comment };
      if (ownReview) {
        await apiClient.patch(`/reviews/${ownReview._id}`, payload);
      } else {
        await apiClient.post(`/reviews/menu/${menuItemId}`, payload);
      }
      await loadReviews();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setIsSaving(false);
    }
  }

  async function deleteOwnReview() {
    if (!ownReview) return;
    setError('');
    setIsSaving(true);
    try {
      await apiClient.delete(`/reviews/${ownReview._id}`);
      await loadReviews();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="border-t border-[#F2D8CC] pt-3">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        className="text-sm font-semibold text-[#963F2B] underline"
      >
        {isOpen ? 'Hide reviews' : 'Read reviews or leave feedback'}
      </button>
      {isOpen ? (
        <div className="mt-4 space-y-4">
          {isLoading ? <p role="status" className="text-sm text-[#674946]">Loading reviews…</p> : null}
          {error ? <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p> : null}
          {!isLoading && summary ? (
            <div className="space-y-3">
              {summary.reviews.length === 0 ? <p className="text-sm text-[#674946]">No reviews yet.</p> : null}
              {summary.reviews.map((review) => {
                const reviewer = typeof review.user === 'string' ? 'Customer' : review.user.fullName;
                return (
                  <article key={review._id} className="rounded-xl bg-[#FFF9F4] p-3">
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-semibold">{reviewer}</p>
                      <p aria-label={`${review.rating} out of 5 stars`} className="text-sm font-semibold text-[#963F2B]">
                        {'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}
                      </p>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-[#5C3D37]">{review.comment}</p>
                    <p className="mt-1 text-xs text-[#80645D]">{new Date(review.createdAt).toLocaleDateString('en-IN')}</p>
                  </article>
                );
              })}
            </div>
          ) : null}

          {canReview && eligibleToReview ? (
            <form onSubmit={(event) => void saveReview(event)} className="space-y-3 rounded-xl border border-[#F0D5C8] p-3">
              <h4 className="font-semibold">{ownReview ? 'Edit your review' : 'Leave a review'}</h4>
              <label className="block text-sm font-medium">Rating
                <select value={rating} onChange={(event) => setRating(Number(event.target.value))} className="mt-1 block rounded-lg border border-[#E8CBB8] px-3 py-2">
                  {[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} star{value === 1 ? '' : 's'}</option>)}
                </select>
              </label>
              <label className="block text-sm font-medium">Comment
                <textarea required minLength={2} maxLength={1000} value={comment} onChange={(event) => setComment(event.target.value)} rows={3} className="mt-1 w-full rounded-lg border border-[#E8CBB8] px-3 py-2" />
              </label>
              <div className="flex flex-wrap gap-3">
                <button type="submit" disabled={isSaving} className="rounded-full bg-[#963F2B] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
                  {isSaving ? 'Saving…' : ownReview ? 'Update review' : 'Submit review'}
                </button>
                {ownReview ? <button type="button" disabled={isSaving} onClick={() => void deleteOwnReview()} className="text-sm font-semibold text-red-800 underline">Delete my review</button> : null}
              </div>
            </form>
          ) : null}
          {canReview && !eligibleToReview ? (
            <p className="text-sm text-[#674946]">You can review this item after an order containing it is completed.</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
