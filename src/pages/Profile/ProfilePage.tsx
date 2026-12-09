import { useState, type FormEvent } from 'react';
import { Navbar } from '../../components/layout/Navbar';
import { apiClient, getApiErrorMessage } from '../../services/api';
import { useAuthStore } from '../../store/authStore';

export function ProfilePage() {
  const user = useAuthStore((state) => state.user);
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [image, setImage] = useState<File | null>(null);
  const [profileMessage, setProfileMessage] = useState('');
  const [passwordMessage, setPasswordMessage] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  async function updateProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setProfileMessage('');
    setIsSaving(true);
    try {
      const { data } = await apiClient.put<{ user: typeof user }>('/auth/profile', { fullName });
      if (data.user) useAuthStore.setState({ user: { ...user!, ...data.user } });
      setProfileMessage('Your profile has been updated.');
    } catch (submitError) {
      setError(getApiErrorMessage(submitError));
    } finally {
      setIsSaving(false);
    }
  }

  async function uploadImage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!image) return;
    setError('');
    setProfileMessage('');
    setIsSaving(true);
    try {
      const body = new FormData();
      body.append('profilePicture', image);
      const { data } = await apiClient.post<{ profileImage: NonNullable<typeof user>['profileImage'] }>('/auth/profile-picture', body);
      if (data.profileImage) useAuthStore.setState({ user: { ...user!, profileImage: data.profileImage } });
      setImage(null);
      setProfileMessage('Profile picture updated.');
    } catch (submitError) {
      setError(getApiErrorMessage(submitError));
    } finally {
      setIsSaving(false);
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setPasswordMessage('');
    setIsSaving(true);
    try {
      const { data } = await apiClient.put<{ message: string }>('/auth/password', {
        currentPassword,
        newPassword
      });
      setPasswordMessage(data.message);
      setCurrentPassword('');
      setNewPassword('');
    } catch (submitError) {
      setError(getApiErrorMessage(submitError));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FFF3E7] text-[#4A2922]">
      <Navbar />
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
        <p className="text-sm font-bold uppercase tracking-[0.2em] text-[#963F2B]">Your account</p>
        <h1 className="mt-2 font-display text-4xl font-semibold">Profile settings</h1>
        {error ? <p role="alert" className="mt-5 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p> : null}

        <section className="mt-8 rounded-[28px] border border-[#F0D5C8] bg-white p-6 shadow-sm sm:p-8">
          <h2 className="font-display text-2xl font-semibold">Personal details</h2>
          <div className="mt-5 flex items-center gap-4">
            {user?.profileImage?.url ? <img src={user.profileImage.url} alt="Profile" className="h-16 w-16 rounded-full object-cover" /> : <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#FDE7DE] text-2xl font-bold text-[#963F2B]">{user?.fullName.charAt(0)}</div>}
            <div>
              <p className="font-semibold">{user?.fullName}</p>
              <p className="text-sm capitalize text-[#674946]">{user?.role.replace(/_/g, ' ')}</p>
            </div>
          </div>
          <form className="mt-5 space-y-5" onSubmit={updateProfile}>
            <label className="block">
              <span className="mb-2 block text-sm font-medium">Full name</span>
              <input required minLength={3} maxLength={60} value={fullName} onChange={(event) => setFullName(event.target.value)} className="w-full rounded-2xl border border-[#E8CBB8] bg-[#FFF7F5] px-4 py-3 outline-none focus:border-[#963F2B]" />
            </label>
            <div>
              <p className="text-sm font-medium">Registered email</p>
              <p className="mt-1 break-all text-sm text-[#674946]">{user?.email}</p>
            </div>
            {profileMessage ? <p role="status" className="text-sm text-green-800">{profileMessage}</p> : null}
            <button disabled={isSaving} className="rounded-full bg-[#963F2B] px-5 py-3 font-semibold text-white transition hover:bg-[#7F3424] disabled:opacity-60">
              {isSaving ? 'Saving…' : 'Save name'}
            </button>
          </form>

          <form className="mt-6 border-t border-[#F2D8CC] pt-6" onSubmit={uploadImage}>
            <label className="block">
              <span className="mb-2 block text-sm font-medium">Profile picture (JPG, PNG or WEBP; max 2 MB)</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setImage(event.target.files?.[0] ?? null)} className="block w-full text-sm" />
            </label>
            <button type="submit" disabled={!image || isSaving} className="mt-4 rounded-full border border-[#D99579] px-5 py-3 font-semibold text-[#4A2922] transition hover:bg-[#FDE7DE] disabled:opacity-50">
              Upload picture
            </button>
          </form>
        </section>

        <section className="mt-6 rounded-[28px] border border-[#F0D5C8] bg-white p-6 shadow-sm sm:p-8">
          <h2 className="font-display text-2xl font-semibold">Change password</h2>
          <p className="mt-2 text-sm leading-6 text-[#674946]">Use a password between 8 and 72 characters.</p>
          <form className="mt-5 space-y-5" onSubmit={changePassword}>
            <label className="block">
              <span className="mb-2 block text-sm font-medium">Current password</span>
              <input required type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className="w-full rounded-2xl border border-[#E8CBB8] bg-[#FFF7F5] px-4 py-3 outline-none focus:border-[#963F2B]" />
            </label>
            <label className="block">
              <span className="mb-2 block text-sm font-medium">New password</span>
              <input required type="password" autoComplete="new-password" minLength={8} maxLength={72} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className="w-full rounded-2xl border border-[#E8CBB8] bg-[#FFF7F5] px-4 py-3 outline-none focus:border-[#963F2B]" />
            </label>
            {passwordMessage ? <p role="status" className="text-sm text-green-800">{passwordMessage}</p> : null}
            <button disabled={isSaving} className="rounded-full border border-[#D99579] px-5 py-3 font-semibold text-[#4A2922] transition hover:bg-[#FDE7DE] disabled:opacity-60">
              {isSaving ? 'Updating…' : 'Update password'}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
}
