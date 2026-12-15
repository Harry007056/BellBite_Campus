import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { apiClient, getApiErrorMessage } from '../../services/api';
import type { MenuCategory, MenuItem } from '../../types/api';

type Special = MenuItem & { specialDate: string };
type SpecialForm = {
  name: string;
  description: string;
  price: string;
  category: MenuCategory;
  specialDate: string;
  isAvailable: boolean;
};

const categories: MenuCategory[] = ['breakfast', 'lunch', 'snacks', 'beverages', 'desserts'];

function todayInIndia() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function emptyForm(): SpecialForm {
  return {
    name: '',
    description: '',
    price: '',
    category: 'breakfast',
    specialDate: todayInIndia(),
    isAvailable: true
  };
}

export function SpecialMenuManager() {
  const [specials, setSpecials] = useState<Special[]>([]);
  const [form, setForm] = useState<SpecialForm>(emptyForm);
  const [image, setImage] = useState<File | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const loadSpecials = useCallback(async () => {
    setError('');
    try {
      const { data } = await apiClient.get<{ specials: Special[] }>('/menu/specials');
      setSpecials(data.specials);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { void loadSpecials(); }, [loadSpecials]);

  function beginEdit(special: Special) {
    setEditingId(special._id);
    setImage(null);
    setForm({
      name: special.name,
      description: special.description,
      price: String(special.price),
      category: special.category,
      specialDate: special.specialDate,
      isAvailable: special.isAvailable
    });
  }

  function resetForm() {
    setEditingId(null);
    setImage(null);
    setForm(emptyForm());
  }

  async function saveSpecial(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setNotice('');
    setIsSaving(true);
    try {
      const body = new FormData();
      body.append('name', form.name);
      body.append('description', form.description);
      body.append('price', form.price);
      body.append('category', form.category);
      body.append('specialDate', form.specialDate);
      body.append('isAvailable', String(form.isAvailable));
      if (image) body.append('image', image);

      if (editingId) {
        await apiClient.patch(`/menu/specials/${editingId}`, body);
        setNotice('Special updated.');
      } else {
        await apiClient.post('/menu/specials', body);
        setNotice('Special created.');
      }
      resetForm();
      await loadSpecials();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setIsSaving(false);
    }
  }

  async function removeSpecial(special: Special) {
    if (!window.confirm(`Remove ${special.name} from the special menu?`)) return;
    setError('');
    setNotice('');
    try {
      await apiClient.delete(`/menu/specials/${special._id}`);
      setNotice('Special removed.');
      if (editingId === special._id) resetForm();
      await loadSpecials();
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    }
  }

  return (
    <section className="mt-10 rounded-[28px] border border-[#F0D5C8] bg-white p-5 shadow-sm sm:p-7">
      <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#963F2B]">Daily menu</p>
      <h2 className="mt-1 font-display text-2xl font-semibold">Manage today’s specials</h2>
      {error ? <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p> : null}
      {notice ? <p role="status" className="mt-4 rounded-xl bg-green-50 px-4 py-3 text-sm text-green-900">{notice}</p> : null}

      <form onSubmit={(event) => void saveSpecial(event)} className="mt-5 grid gap-4 rounded-2xl bg-[#FFF9F4] p-4 sm:grid-cols-2 lg:grid-cols-3">
        <label className="text-sm font-medium">Name
          <input required minLength={2} maxLength={100} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} className="mt-1 w-full rounded-xl border border-[#E8CBB8] px-3 py-2.5" />
        </label>
        <label className="text-sm font-medium">Price (₹)
          <input required type="number" min="1" max="100000" step="0.01" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} className="mt-1 w-full rounded-xl border border-[#E8CBB8] px-3 py-2.5" />
        </label>
        <label className="text-sm font-medium">Category
          <select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value as MenuCategory })} className="mt-1 w-full rounded-xl border border-[#E8CBB8] px-3 py-2.5">
            {categories.map((category) => <option key={category} value={category}>{category}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium">Date
          <input required type="date" value={form.specialDate} onChange={(event) => setForm({ ...form, specialDate: event.target.value })} className="mt-1 w-full rounded-xl border border-[#E8CBB8] px-3 py-2.5" />
        </label>
        <label className="text-sm font-medium sm:col-span-2">Description
          <textarea maxLength={500} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} rows={2} className="mt-1 w-full rounded-xl border border-[#E8CBB8] px-3 py-2.5" />
        </label>
        <label className="text-sm font-medium">Image (JPG, PNG or WEBP; max 5 MB)
          <input type="file" accept="image/jpeg,image/png,image/webp" required={!editingId} onChange={(event) => setImage(event.target.files?.[0] ?? null)} className="mt-1 block w-full text-sm" />
        </label>
        <label className="flex items-center gap-2 self-center text-sm font-medium">
          <input type="checkbox" checked={form.isAvailable} onChange={(event) => setForm({ ...form, isAvailable: event.target.checked })} />
          Available to order
        </label>
        <div className="flex items-end gap-3">
          <button type="submit" disabled={isSaving} className="rounded-full bg-[#963F2B] px-5 py-3 font-semibold text-white disabled:opacity-60">
            {isSaving ? 'Saving…' : editingId ? 'Save special' : 'Add special'}
          </button>
          {editingId ? <button type="button" onClick={resetForm} className="text-sm font-semibold underline">Cancel</button> : null}
        </div>
      </form>

      <div className="mt-6 divide-y divide-[#F2D8CC]">
        {isLoading ? <p role="status" className="py-5 text-sm text-[#674946]">Loading specials…</p> : null}
        {!isLoading && specials.length === 0 ? <p className="py-5 text-sm text-[#674946]">No specials have been added.</p> : null}
        {specials.map((special) => (
          <article key={special._id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center">
            {special.image?.url ? <img src={special.image.url} alt="" className="h-16 w-16 rounded-xl object-cover" /> : null}
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{special.name} · ₹{special.price}</p>
              <p className="text-sm capitalize text-[#674946]">{special.category} · {special.specialDate} · {special.isAvailable ? 'Available' : 'Unavailable'}</p>
            </div>
            <button type="button" onClick={() => beginEdit(special)} className="text-sm font-semibold text-[#963F2B] underline">Edit</button>
            <button type="button" onClick={() => void removeSpecial(special)} className="text-sm font-semibold text-red-800 underline">Delete</button>
          </article>
        ))}
      </div>
    </section>
  );
}
