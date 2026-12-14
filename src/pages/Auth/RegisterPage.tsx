import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiClient, getApiErrorMessage } from '../../services/api';
import { useAuthStore, type UserRole } from '../../store/authStore';

type RegistrationRole = Exclude<UserRole, 'canteen_staff'>;

const baseRoles: { value: RegistrationRole; label: string }[] = [
  { value: 'student', label: 'Student' },
  { value: 'faculty', label: 'Faculty' }
];

export function RegisterPage() {
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    role: 'student' as RegistrationRole
  });
  const [collegeId, setCollegeId] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [adminRegistrationAvailable, setAdminRegistrationAvailable] = useState(false);
  const [availabilityError, setAvailabilityError] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const register = useAuthStore((state) => state.register);
  const navigate = useNavigate();
  const roles = adminRegistrationAvailable
    ? [...baseRoles, { value: 'admin' as const, label: 'Admin' }]
    : baseRoles;

  useEffect(() => {
    let active = true;
    apiClient.get<{ available: boolean }>('/auth/admin-registration-availability')
      .then(({ data }) => {
        if (active) {
          setAdminRegistrationAvailable(data.available);
          setAvailabilityError('');
        }
      })
      .catch(() => {
        if (active) setAvailabilityError('Admin registration availability could not be checked.');
      });
    return () => { active = false; };
  }, []);

  function update<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const role = form.role;
    if (role === 'student' && !collegeId.trim()) {
      setError('Enter your College ID.');
      return;
    }
    if (role === 'admin' && form.password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setIsSubmitting(true);
    try {
      const registration = role === 'student'
        ? { ...form, role, collegeId: collegeId.trim() }
        : role === 'admin'
          ? { ...form, role, confirmPassword }
          : { ...form, role };
      const user = await register(registration);
      navigate(user.role === 'admin' ? '/admin' : user.role === 'canteen_staff' ? '/staff' : '/menu', { replace: true });
    } catch (submitError) {
      setError(getApiErrorMessage(submitError));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FFF3E7] px-4 py-8">
      <div className="w-full max-w-2xl rounded-[32px] border border-[#F0D5C8] bg-white p-6 shadow-[0_28px_70px_rgba(74,41,34,0.08)] sm:p-10">
        <p className="text-sm font-bold uppercase tracking-[0.2em] text-[#963F2B]">Join BellBite</p>
        <h1 className="mt-3 font-display text-3xl font-semibold text-[#4A2922]">Create your campus account</h1>
        <p className="mt-2 text-sm leading-6 text-[#674946]">Students and faculty can register here. Admin registration is available only when there is no active Admin account.</p>
        {availabilityError ? <p role="status" className="mt-3 text-sm text-[#674946]">{availabilityError}</p> : null}

        <form className="mt-7 grid gap-5 sm:grid-cols-2" onSubmit={handleSubmit}>
          <label className="block sm:col-span-2">
            <span className="mb-2 block text-sm font-medium text-[#4A2922]">Full name</span>
            <input required minLength={3} maxLength={60} autoComplete="name" value={form.fullName} onChange={(event) => update('fullName', event.target.value)} className="w-full rounded-2xl border border-[#E8CBB8] bg-[#FFF7F5] px-4 py-3 outline-none focus:border-[#963F2B]" />
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-[#4A2922]">College email</span>
            <input required type="email" autoComplete="email" value={form.email} onChange={(event) => update('email', event.target.value)} className="w-full rounded-2xl border border-[#E8CBB8] bg-[#FFF7F5] px-4 py-3 outline-none focus:border-[#963F2B]" />
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-[#4A2922]">I am a</span>
            <select value={form.role} onChange={(event) => update('role', event.target.value as RegistrationRole)} className="w-full rounded-2xl border border-[#E8CBB8] bg-[#FFF7F5] px-4 py-3 outline-none focus:border-[#963F2B]">
              {roles.map((role) => <option key={role.value} value={role.value}>{role.label}</option>)}
            </select>
          </label>
          {form.role === 'student' ? (
            <p className="rounded-xl bg-[#FFF3E7] px-4 py-3 text-sm text-[#674946] sm:col-span-2">
              Student accounts require a College ID.
            </p>
          ) : null}
          {form.role === 'admin' ? (
            <label className="block sm:col-span-2">
              <span className="mb-2 block text-sm font-medium text-[#4A2922]">Confirm password</span>
              <input required type="password" autoComplete="new-password" minLength={8} maxLength={72} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="w-full rounded-2xl border border-[#E8CBB8] bg-[#FFF7F5] px-4 py-3 outline-none focus:border-[#963F2B]" />
            </label>
          ) : null}
          {form.role === 'student' ? (
            <label className="block sm:col-span-2">
              <span className="mb-2 block text-sm font-medium text-[#4A2922]">College ID</span>
              <input
                required
                autoComplete="off"
                value={collegeId}
                onChange={(event) => setCollegeId(event.target.value)}
                className="w-full rounded-2xl border border-[#E8CBB8] bg-[#FFF7F5] px-4 py-3 outline-none focus:border-[#963F2B]"
              />
            </label>
          ) : null}
          <label className="block sm:col-span-2">
            <span className="mb-2 block text-sm font-medium text-[#4A2922]">Password (8–72 characters)</span>
            <input required type="password" autoComplete="new-password" minLength={8} maxLength={72} value={form.password} onChange={(event) => update('password', event.target.value)} className="w-full rounded-2xl border border-[#E8CBB8] bg-[#FFF7F5] px-4 py-3 outline-none focus:border-[#963F2B]" />
          </label>
          {error ? <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800 sm:col-span-2">{error}</p> : null}
          <button type="submit" disabled={isSubmitting} className="rounded-full bg-[#963F2B] px-5 py-3.5 font-semibold text-white shadow-lg shadow-[#963F2B]/20 transition hover:bg-[#7F3424] active:scale-[0.99] disabled:opacity-60 sm:col-span-2">
            {isSubmitting ? 'Creating account…' : form.role === 'admin' ? 'Register Admin account' : 'Create account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-[#674946]">Already registered? <Link to="/login" className="font-semibold text-[#963F2B] hover:underline">Log in</Link></p>
      </div>
    </div>
  );
}
