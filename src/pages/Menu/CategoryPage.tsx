import { useEffect, useState } from 'react';
import { ArrowLeft, Filter, ShoppingCart } from 'lucide-react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { Footer } from '../../components/layout/Footer';
import { Navbar } from '../../components/layout/Navbar';
import { FoodCard } from '../../components/food/FoodCard';
import { categories } from '../../data/mockData';
import { apiClient, getApiErrorMessage } from '../../services/api';
import type { MenuItem } from '../../types/api';

export function CategoryPage() {
  const { categorySlug } = useParams();
  const category = categories.find((item) => item.slug === categorySlug);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!category) return;
    let active = true;
    setIsLoading(true);
    setError('');
    apiClient.get<{ menu: MenuItem[] }>('/menu', { params: { category: category.slug, limit: 50 } })
      .then(({ data }) => {
        if (active) setItems(data.menu);
      })
      .catch((requestError: unknown) => {
        if (active) setError(getApiErrorMessage(requestError));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; };
  }, [category]);

  if (!category) return <Navigate to="/menu" replace />;

  return (
    <div className="min-h-screen bg-[#FFF3E7] text-[#4A2922]">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className={`rounded-[30px] border border-[#F0D5C8] ${category.accent} p-8 shadow-sm`}>
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <Link to="/menu" className="inline-flex items-center gap-2 text-sm font-semibold text-[#963F2B]">
                <ArrowLeft size={16} /> Back to menu
              </Link>
              <div className="mt-4 flex items-center gap-4">
                <span className="text-4xl">{category.emoji}</span>
                <div>
                  <p className="text-sm font-bold uppercase tracking-[0.2em] text-[#963F2B]">Category</p>
                  <h1 className="font-display text-4xl font-semibold">{category.name}</h1>
                </div>
              </div>
            </div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/80 px-4 py-2 text-sm font-semibold text-[#4A2922] shadow-sm">
              <Filter size={16} /> {items.length} items
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
          <p className="text-base text-[#614B46]">{category.description}</p>
          <Link to="/cart" className="inline-flex items-center gap-2 rounded-full bg-[#963F2B] px-4 py-2.5 font-semibold text-white">
            <ShoppingCart size={16} /> View cart
          </Link>
        </div>

        {isLoading ? <p role="status" className="py-8 text-[#674946]">Loading {category.name.toLowerCase()}…</p> : null}
        {error ? <p role="alert" className="mt-8 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p> : null}
        {!isLoading && !error && items.length === 0 ? <p className="py-8 text-[#674946]">No items are currently listed in this category.</p> : null}
        {!error && items.length > 0 ? (
          <section className="mt-10 grid gap-6 md:grid-cols-2 xl:grid-cols-4">
            {items.map((food) => <FoodCard key={food._id} food={food} />)}
          </section>
        ) : null}
      </main>
      <Footer />
    </div>
  );
}
