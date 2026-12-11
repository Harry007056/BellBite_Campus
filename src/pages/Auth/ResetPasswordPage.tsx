import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { apiClient, getApiErrorMessage } from '../../services/api';

export function ResetPasswordPage() {
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      await apiClient.post('/auth/reset-password', { token, password });
      navigate('/login', { replace: true, state: { passwordReset: true } });
    } catch (submitError) {
      setError(getApiErrorMessage(submitError));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FFF3E7] px-4 py-8">
      <div className="w-full max-w-lg rounded-[32px] border border-[#F0D5C8] bg-white p-6 shadow-[0_28px_70px_rgba(74,41,34,0.08)] sm:p-10">
        <p className="text-sm font-bold uppercase tracking-[0.2em] text-[#963F2B]">Password recovery</p>
        <h1 className="mt-3 font-display text-3xl font-semibold text-[#4A2922]">Choose a new password</h1>
        <p className="mt-3 text-sm leading-6 text-[#674946]">Use a password between 8 and 72 characters. This reset link can only be used once.</p>

        <form className="mt-7 space-y-5" onSubmit={handleSubmit}>
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-[#4A2922]">New password</span>
            <input
              required
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={72}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full rounded-2xl border border-[#E8CBB8] bg-[#FFF7F5] px-4 py-3 outline-none focus:border-[#963F2B]"
            />
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-[#4A2922]">Confirm new password</span>
            <input
              required
              type="password"
              autoComplete="new-password"
              minLength={8}
              maxLength={72}
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              className="w-full rounded-2xl border border-[#E8CBB8] bg-[#FFF7F5] px-4 py-3 outline-none focus:border-[#963F2B]"
            />
          </label>
          {error ? <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p> : null}
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-full bg-[#963F2B] px-5 py-3.5 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Updating password…' : 'Reset password'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#674946]">
          <Link to="/login" className="font-semibold text-[#963F2B] hover:underline">Back to login</Link>
        </p>
      </div>
    </div>
  );
}
