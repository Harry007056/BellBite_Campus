import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, Coffee, Search, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Footer } from '../../components/layout/Footer';
import { Navbar } from '../../components/layout/Navbar';
import { FoodCard } from '../../components/food/FoodCard';
import { TodaySpecials } from '../../components/food/TodaySpecials';
import { categories } from '../../data/mockData';
import { apiClient, getApiErrorMessage } from '../../services/api';
import type { MenuItem } from '../../types/api';

type MenuResponse = { menu: MenuItem[]; pages: number; total: number };

export function ViewMenuPage() {
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError('');
    apiClient.get<MenuResponse>('/menu', { params: { search: search || undefined, page, limit: 12 } })
      .then(({ data }) => {
        if (!active) return;
        setMenu(data.menu);
        setPages(data.pages);
        setTotal(data.total);
      })
      .catch((requestError: unknown) => {
        if (active) setError(getApiErrorMessage(requestError));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => { active = false; };
  }, [page, search]);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  return (
    <div className="min-h-screen bg-[#FFF3E7] text-[#4A2922]">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="rounded-[32px] border border-[#F1D7C8] bg-[#FFF9F4] p-8 shadow-[0_20px_50px_rgba(74,41,34,0.06)]">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.2em] text-[#963F2B]">Live canteen menu</p>
              <h1 className="mt-3 font-display text-4xl font-semibold md:text-5xl">Find your next campus favourite</h1>
            </div>
            <Link to="/cart" className="inline-flex items-center gap-2 rounded-full bg-[#963F2B] px-5 py-3 font-semibold text-white shadow-lg shadow-[#963F2B]/20">
              View cart <ArrowRight size={18} />
            </Link>
          </div>
          <form onSubmit={submitSearch} className="mt-7 flex max-w-xl gap-3">
            <label className="flex min-w-0 flex-1 items-center gap-3 rounded-full border border-[#E8CBB8] bg-white px-4 py-3">
              <Search size={18} className="shrink-0 text-[#963F2B]" />
              <input
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search foods and drinks"
                aria-label="Search menu"
                className="w-full bg-transparent outline-none placeholder:text-[#8A655E]"
              />
            </label>
            <button type="submit" className="rounded-full bg-[#4A2922] px-5 py-3 font-semibold text-white">Search</button>
          </form>
        </div>

        <TodaySpecials />

        <section className="mt-10">
          <div className="mb-6 flex items-center justify-between gap-4">
            <h2 className="font-display text-3xl font-semibold text-[#4A2922]">Browse by category</h2>
            <div className="hidden items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-[#963F2B] shadow-sm md:flex">
              <Sparkles size={15} /> Fresh campus meals
            </div>
          </div>
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-5">
            {categories.map((category) => (
              <Link
                key={category.slug}
                to={`/menu/${category.slug}`}
                className={`rounded-[28px] border border-[#F0D5C8] ${category.accent} p-6 shadow-sm transition-transform hover:-translate-y-1`}
              >
                <span className="text-4xl">{category.emoji}</span>
                <h3 className="mt-4 text-xl font-bold text-[#4A2922]">{category.name}</h3>
                <p className="mt-2 text-sm leading-6 text-[#55413D]">{category.description}</p>
              </Link>
            ))}
          </div>
        </section>

        <section className="mt-16">
          <div className="mb-6 flex items-center gap-3">
            <Coffee className="text-[#963F2B]" />
            <h2 className="font-display text-3xl font-semibold text-[#4A2922]">All menu items</h2>
            {!isLoading ? <span className="text-sm text-[#674946]">{total} items</span> : null}
          </div>
          {isLoading ? <p role="status" className="py-8 text-[#674946]">Loading menu…</p> : null}
          {error ? <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p> : null}
          {!isLoading && !error && menu.length === 0 ? <p className="py-8 text-[#674946]">No menu items match your search.</p> : null}
          {!error && menu.length > 0 ? (
            <>
              <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
                {menu.map((food) => <FoodCard key={food._id} food={food} />)}
              </div>
              <div className="mt-8 flex items-center justify-center gap-4">
                <button type="button" disabled={page <= 1 || isLoading} onClick={() => setPage((value) => value - 1)} className="rounded-full border border-[#D99579] px-5 py-2.5 font-semibold disabled:opacity-50">Previous</button>
                <span className="text-sm text-[#674946]">Page {page} of {Math.max(pages, 1)}</span>
                <button type="button" disabled={page >= pages || isLoading} onClick={() => setPage((value) => value + 1)} className="rounded-full border border-[#D99579] px-5 py-2.5 font-semibold disabled:opacity-50">Next</button>
              </div>
            </>
          ) : null}
        </section>
      </main>
      <Footer />
    </div>
  );
}
