'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState, type ReactNode } from 'react';

interface MetaItem {
  id: string;
  name_bn?: string;
  name_en?: string;
  name?: string;
}

interface ProviderCard {
  id: string;
  bio: string | null;
  skills: string[];
  experience_years: number;
  categories: string[];
  service_area_ids: string[];
  availability: 'available' | 'busy' | 'offline';
  verification_level: number;
  average_rating: number;
  completed_count: number;
  profiles: { full_name: string | null; avatar_url: string | null } | null;
}

const labelOf = (item?: MetaItem | null) =>
  item?.name_bn || item?.name_en || item?.name || 'অনির্ধারিত';

function Icon({ name, className = 'h-5 w-5' }: { name: 'search' | 'arrow' | 'shield' | 'clock' | 'star' | 'pin' | 'check' | 'spark'; className?: string }) {
  const paths: Record<string, ReactNode> = {
    search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
    arrow: <><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    star: <path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z" />,
    pin: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    spark: <><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z" /><path d="m19 14 1.2 2.8L23 18l-2.8 1.2L19 22l-1.2-2.8L15 18l2.8-1.2L19 14Z" /></>,
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">{paths[name]}</svg>;
}

export default function HomePage() {
  const [areas, setAreas] = useState<MetaItem[]>([]);
  const [categories, setCategories] = useState<MetaItem[]>([]);
  const [providers, setProviders] = useState<ProviderCard[]>([]);
  const [selectedArea, setSelectedArea] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(true);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [metaError, setMetaError] = useState('');
  const [providerError, setProviderError] = useState('');

  useEffect(() => {
    let active = true;
    fetch('/api/meta')
      .then(async (res) => {
        if (!res.ok) throw new Error('এলাকা ও ক্যাটাগরি লোড করা যায়নি।');
        return res.json();
      })
      .then((data) => {
        if (!active) return;
        setAreas(data.areas || []);
        setCategories(data.categories || []);
      })
      .catch(() => { if (active) setMetaError('এলাকা ও ক্যাটাগরি লোড করা যায়নি। পেজটি রিফ্রেশ করুন।'); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    async function loadProviders() {
      setLoading(true);
      setProviderError('');
      try {
        const params = new URLSearchParams();
        if (selectedArea) params.set('area_id', selectedArea);
        if (selectedCategory) params.set('category_id', selectedCategory);
        if (onlyAvailable) params.set('available', 'true');
        const res = await fetch(`/api/providers?${params.toString()}`, { signal: controller.signal });
        const data = await res.json();
        if (!res.ok || data.status !== 'ok') throw new Error(data.message || 'প্রোভাইডার লোড করা যায়নি।');
        if (active) setProviders(data.providers || []);
      } catch (error) {
        if (active && !(error instanceof DOMException && error.name === 'AbortError')) {
          setProviderError('প্রোভাইডার তালিকা লোড করা যায়নি। আবার চেষ্টা করুন।');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadProviders();
    return () => { active = false; controller.abort(); };
  }, [selectedArea, selectedCategory, onlyAvailable]);

  const filteredProviders = useMemo(() => {
    const q = search.trim().toLocaleLowerCase();
    if (!q) return providers;
    return providers.filter((provider) => {
      const name = provider.profiles?.full_name || '';
      return [name, provider.bio || '', ...(provider.skills || [])].join(' ').toLocaleLowerCase().includes(q);
    });
  }, [providers, search]);

  const resetFilters = () => {
    setSelectedArea('');
    setSelectedCategory('');
    setOnlyAvailable(false);
    setSearch('');
  };

  return (
    <div className="space-y-16 pb-12">
      <section className="hero-shell relative isolate overflow-hidden rounded-[2rem] px-6 py-12 text-white sm:px-10 sm:py-16 lg:px-14 lg:py-20">
        <div className="hero-orb hero-orb-one" />
        <div className="hero-orb hero-orb-two" />
        <div className="relative z-10 grid items-center gap-12 lg:grid-cols-[1.15fr_.85fr]">
          <div className="max-w-2xl">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold tracking-wide text-emerald-50 backdrop-blur">
              <span className="h-2 w-2 rounded-full bg-lime-300 shadow-[0_0_14px_#bef264]" />
              গাজীপুরে লোকাল হেল্প, এখন আরও সহজ
            </div>
            <h1 className="max-w-2xl text-4xl font-extrabold leading-[1.15] tracking-tight sm:text-5xl lg:text-[3.65rem]">
              দরকারি সাহায্য <span className="text-lime-300">হাতের কাছেই।</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-8 text-emerald-50/85 sm:text-lg">
              কাজের কথা জানান। আপনার এলাকার উপযুক্ত সার্ভিস প্রোভাইডারদের কাছ থেকে অফার পান—তারপর নিজের পছন্দে বেছে নিন।
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/requests/new" className="group inline-flex items-center justify-center gap-3 rounded-2xl bg-lime-300 px-6 py-4 text-sm font-bold text-emerald-950 shadow-[0_12px_32px_rgba(190,242,100,.2)] transition hover:-translate-y-0.5 hover:bg-lime-200">
                কাজের রিকোয়েস্ট দিন <Icon name="arrow" className="h-4 w-4 transition group-hover:translate-x-1" />
              </Link>
              <Link href="/provider" className="inline-flex items-center justify-center rounded-2xl border border-white/25 bg-white/10 px-6 py-4 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/15">
                প্রোভাইডার হিসেবে যুক্ত হোন
              </Link>
            </div>
            <div className="mt-9 flex flex-wrap gap-x-6 gap-y-3 text-xs font-medium text-emerald-50/80">
              <span className="inline-flex items-center gap-2"><Icon name="shield" className="h-4 w-4 text-lime-300" /> যাচাইকৃত প্রোফাইল</span>
              <span className="inline-flex items-center gap-2"><Icon name="check" className="h-4 w-4 text-lime-300" /> অফার তুলনা করে বাছাই</span>
              <span className="inline-flex items-center gap-2"><Icon name="pin" className="h-4 w-4 text-lime-300" /> নিজের এলাকার সার্ভিস</span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-md">
            <div className="hero-glass-card rounded-[1.75rem] border border-white/20 bg-white/10 p-5 shadow-2xl backdrop-blur-xl sm:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-emerald-100/80">সহজ ৩টি ধাপ</p>
                  <h2 className="mt-1 text-xl font-bold">সাহায্য পেতে যা করবেন</h2>
                </div>
                <div className="rounded-2xl bg-lime-300/15 p-3 text-lime-200"><Icon name="spark" className="h-6 w-6" /></div>
              </div>
              <div className="mt-7 space-y-5">
                {[
                  ['01', 'কাজের বিবরণ দিন', 'কী সাহায্য দরকার, কোথায় এবং কখন—জানিয়ে দিন।'],
                  ['02', 'অফার পান', 'ম্যাচ হওয়া প্রোভাইডাররা তাদের প্রস্তাব পাঠাবেন।'],
                  ['03', 'পছন্দ করে নিশ্চিত করুন', 'দর ও প্রোফাইল দেখে আপনার পছন্দের মানুষ বেছে নিন।'],
                ].map(([number, title, description]) => (
                  <div key={number} className="flex gap-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-lime-200/20 bg-lime-300/10 text-sm font-extrabold text-lime-200">{number}</div>
                    <div><h3 className="text-sm font-bold text-white">{title}</h3><p className="mt-1 text-xs leading-6 text-emerald-50/70">{description}</p></div>
                  </div>
                ))}
              </div>
              <div className="mt-7 rounded-2xl border border-white/10 bg-slate-950/15 p-4">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-emerald-50/80">আপনার নিয়ন্ত্রণে</span>
                  <span className="rounded-full bg-lime-300/15 px-2.5 py-1 font-semibold text-lime-200">আপনিই বাছাই করবেন</span>
                </div>
                <p className="mt-2 text-xs leading-6 text-emerald-50/70">কোনো প্রোভাইডার স্বয়ংক্রিয়ভাবে আপনার কাজ পেয়ে যাবেন না। আপনার নিশ্চিতকরণের পরই বুকিং চূড়ান্ত হবে।</p>
              </div>
            </div>
            <div className="absolute -bottom-5 -left-5 -z-10 h-28 w-28 rounded-full bg-lime-300/20 blur-3xl" />
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {[
          { icon: 'shield' as const, title: 'যাচাইকৃত প্রোফাইল', text: 'ভেরিফিকেশন স্ট্যাটাস দেখে সিদ্ধান্ত নিন।' },
          { icon: 'clock' as const, title: 'সময় বাঁচান', text: 'একটি রিকোয়েস্ট থেকেই একাধিক অফার পান।' },
          { icon: 'star' as const, title: 'নিজের পছন্দে বাছাই', text: 'প্রোফাইল, অভিজ্ঞতা ও প্রস্তাবিত দর তুলনা করুন।' },
        ].map((item) => (
          <div key={item.title} className="feature-card flex gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700"><Icon name={item.icon} /></div>
            <div><h3 className="font-bold text-slate-900">{item.title}</h3><p className="mt-1 text-sm leading-6 text-slate-500">{item.text}</p></div>
          </div>
        ))}
      </section>

      <section className="space-y-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="section-kicker">LOCAL TALENT DIRECTORY</p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">আপনার এলাকার প্রোভাইডার</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">প্রোফাইল, দক্ষতা ও availability দেখে উপযুক্ত মানুষ খুঁজে নিন।</p>
          </div>
          <span className="inline-flex w-fit items-center gap-2 rounded-full bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-800"><span className="h-2 w-2 rounded-full bg-emerald-500" /> {filteredProviders.length} জন প্রোভাইডার</span>
        </div>

        <div className="filter-panel rounded-3xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="grid gap-3 md:grid-cols-[1fr_1fr_1.2fr_auto]">
            <label className="block">
              <span className="mb-2 block text-xs font-bold text-slate-600">এলাকা নির্বাচন</span>
              <select value={selectedArea} onChange={(e) => setSelectedArea(e.target.value)} className="field-control">
                <option value="">সব এলাকা</option>
                {areas.map((area) => <option key={area.id} value={area.id}>{labelOf(area)}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="mb-2 block text-xs font-bold text-slate-600">সার্ভিস ক্যাটাগরি</span>
              <select value={selectedCategory} onChange={(e) => setSelectedCategory(e.target.value)} className="field-control">
                <option value="">সব ক্যাটাগরি</option>
                {categories.map((cat) => <option key={cat.id} value={cat.id}>{labelOf(cat)}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="mb-2 block text-xs font-bold text-slate-600">নাম বা দক্ষতা দিয়ে খুঁজুন</span>
              <div className="relative">
                <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="যেমন: ইলেকট্রিশিয়ান" className="field-control pl-10" />
              </div>
            </label>
            <div className="flex items-end">
              <button type="button" onClick={() => setOnlyAvailable((value) => !value)} aria-pressed={onlyAvailable} className={`h-11 w-full rounded-xl border px-4 text-xs font-bold transition md:w-auto ${onlyAvailable ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}>
                {onlyAvailable ? '✓ Available' : 'সব স্ট্যাটাস'}
              </button>
            </div>
          </div>
          {(selectedArea || selectedCategory || search || !onlyAvailable) && (
            <div className="mt-3 flex justify-end"><button onClick={resetFilters} className="text-xs font-semibold text-slate-500 transition hover:text-emerald-700">ফিল্টার রিসেট করুন ↗</button></div>
          )}
          {metaError && <p className="mt-3 text-xs text-rose-600">{metaError}</p>}
        </div>

        {providerError ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-700">{providerError}</div>
        ) : loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map((n) => <div key={n} className="h-64 animate-pulse rounded-3xl bg-slate-200/70" />)}</div>
        ) : filteredProviders.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500"><Icon name="search" className="h-6 w-6" /></div>
            <h3 className="mt-4 font-bold text-slate-900">কোনো প্রোভাইডার পাওয়া যায়নি</h3>
            <p className="mt-2 text-sm text-slate-500">অন্য ফিল্টার দিয়ে চেষ্টা করুন, অথবা আপনার কাজের রিকোয়েস্ট পোস্ট করুন।</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3"><button onClick={resetFilters} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">ফিল্টার মুছুন</button><Link href="/requests/new" className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800">কাজ পোস্ট করুন</Link></div>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProviders.map((provider) => {
              const name = provider.profiles?.full_name || 'ShipBondhu Provider';
              const available = provider.availability === 'available';
              return (
                <article key={provider.id} className="provider-card group flex min-h-[270px] flex-col rounded-3xl border border-slate-200/80 bg-white p-5 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-emerald-200 hover:shadow-xl hover:shadow-emerald-950/5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      {provider.profiles?.avatar_url ? <img src={provider.profiles.avatar_url} alt={name} referrerPolicy="no-referrer" className="h-12 w-12 rounded-2xl object-cover ring-4 ring-slate-50" /> : <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-100 to-lime-100 text-lg font-extrabold text-emerald-800 ring-4 ring-slate-50">{name.charAt(0).toUpperCase()}</div>}
                      <div className="min-w-0"><h3 className="truncate font-bold text-slate-900">{name}</h3><p className="mt-1 text-xs text-slate-500">{provider.experience_years || 0} বছর অভিজ্ঞতা</p></div>
                    </div>
                    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold ${available ? 'bg-emerald-50 text-emerald-700' : provider.availability === 'busy' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-500'}`}><span className={`h-1.5 w-1.5 rounded-full ${available ? 'bg-emerald-500' : provider.availability === 'busy' ? 'bg-amber-500' : 'bg-slate-400'}`} />{available ? 'Available' : provider.availability === 'busy' ? 'Busy' : 'Offline'}</span>
                  </div>
                  <div className="mt-5 flex items-center gap-4 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1 font-bold text-amber-600"><Icon name="star" className="h-3.5 w-3.5 fill-amber-400" />{Number(provider.average_rating || 0).toFixed(1)}</span>
                    <span>{provider.completed_count || 0}টি কাজ সম্পন্ন</span>
                    <span className="ml-auto inline-flex items-center gap-1 text-emerald-700"><Icon name="shield" className="h-3.5 w-3.5" /> Level {provider.verification_level}</span>
                  </div>
                  <p className="mt-4 line-clamp-2 min-h-10 text-sm leading-6 text-slate-500">{provider.bio || 'দক্ষতা ও অভিজ্ঞতার মাধ্যমে আপনাকে মানসম্মত সার্ভিস দিতে প্রস্তুত।'}</p>
                  <div className="mt-4 flex flex-wrap gap-1.5">{(provider.skills || []).slice(0, 4).map((skill) => <span key={skill} className="rounded-lg bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600">{skill}</span>)}</div>
                  <div className="mt-auto grid grid-cols-2 gap-2 border-t border-slate-100 pt-5">
                    <Link href={`/providers/${provider.id}`} className="rounded-xl border border-slate-200 px-3 py-2.5 text-center text-xs font-bold text-slate-700 transition hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-800">প্রোফাইল দেখুন</Link>
                    <Link href={`/requests/new${selectedArea ? `?area_id=${selectedArea}` : ''}${selectedCategory ? `${selectedArea ? '&' : '?'}category_id=${selectedCategory}` : ''}`} className="rounded-xl bg-emerald-700 px-3 py-2.5 text-center text-xs font-bold text-white transition hover:bg-emerald-800">কাজের অফার দিন</Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="rounded-[2rem] border border-emerald-100 bg-gradient-to-br from-emerald-50 via-white to-lime-50 p-7 sm:p-10">
        <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <div className="max-w-xl"><p className="section-kicker">GROW WITH YOUR COMMUNITY</p><h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-950 sm:text-3xl">আপনার দক্ষতাই হতে পারে অন্যের সমাধান।</h2><p className="mt-3 text-sm leading-7 text-slate-600">আপনি যদি কোনো কাজে দক্ষ হন, ShipBondhu-তে Provider হিসেবে যুক্ত হয়ে নিজের এলাকার মানুষের কাছে পৌঁছান।</p></div>
          <Link href="/provider" className="inline-flex shrink-0 items-center gap-3 rounded-2xl bg-slate-950 px-6 py-4 text-sm font-bold text-white transition hover:bg-emerald-900">দক্ষতা দিয়ে শুরু করুন <Icon name="arrow" className="h-4 w-4" /></Link>
        </div>
      </section>
    </div>
  );
}
