'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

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
  profiles: {
    full_name: string | null;
    avatar_url: string | null;
  } | null;
}

export default function HomePage() {
  const [areas, setAreas] = useState<MetaItem[]>([]);
  const [categories, setCategories] = useState<MetaItem[]>([]);
  const [providers, setProviders] = useState<ProviderCard[]>([]);

  const [selectedArea, setSelectedArea] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [loading, setLoading] = useState(true);

  // ১. এলাকা ও ক্যাটাগরি লিস্ট লোড করা
  useEffect(() => {
    async function fetchMeta() {
      try {
        const res = await fetch('/api/meta');
        if (res.ok) {
          const data = await res.json();
          setAreas(data.areas || []);
          setCategories(data.categories || []);
        }
      } catch {
        // এরর ইগনোর করা হলো
      }
    }
    fetchMeta();
  }, []);

  // ২. ফিল্টার অনুযায়ী ভেরিফায়েড প্রোভাইডার লোড করা
  useEffect(() => {
    let active = true;

    async function fetchProviders() {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (selectedArea) params.set('area_id', selectedArea);
        if (selectedCategory) params.set('category_id', selectedCategory);
        if (onlyAvailable) params.set('available', 'true');

        const queryString = params.toString();
        const url = queryString ? `/api/providers?${queryString}` : '/api/providers';

        const res = await fetch(url);
        const data = await res.json();
        if (active && data.status === 'ok') {
          setProviders(data.providers || []);
        }
      } catch {
        if (active) setProviders([]);
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchProviders();
    return () => {
      active = false;
    };
  }, [selectedArea, selectedCategory, onlyAvailable]);

  function getLabel(item: MetaItem) {
    return item.name_bn || item.name_en || item.name || 'অনির্ধারিত';
  }

  function getAvailabilityBadge(status: ProviderCard['availability']) {
    if (status === 'available') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
          Available
        </span>
      );
    }
    if (status === 'busy') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-800">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-600" />
          Busy
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
        <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
        Offline
      </span>
    );
  }

  return (
    <div className="space-y-8">
      {/* Hero Banner */}
      <section className="rounded-2xl bg-gradient-to-r from-emerald-700 to-teal-600 p-6 text-white shadow-sm sm:p-10">
        <div className="max-w-2xl space-y-4">
          <h1 className="text-2xl font-bold leading-tight sm:text-4xl">
            আপনার এলাকার বিশ্বস্ত ও যাচাইকৃত সার্ভিস প্রোভাইডার খুঁজুন
          </h1>
          <p className="text-sm text-emerald-50 sm:text-base">
            ইলেকট্রিশিয়ান, প্লাম্বার, এসি টেকনিশিয়ান বা হোম সার্ভিস—কাজের বিবরণ পোস্ট করুন এবং দ্রুত কোটেশন পান।
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/requests/new"
              className="rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-emerald-700 shadow-sm hover:bg-emerald-50"
            >
              + নতুন কাজ পোস্ট করুন
            </Link>
            <Link
              href="/provider"
              className="rounded-xl border border-emerald-300/60 bg-emerald-800/40 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800/60"
            >
              প্রোভাইডার হিসেবে যুক্ত হোন
            </Link>
          </div>
        </div>
      </section>

      {/* Filter Bar */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 md:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">এলাকা (Area)</label>
            <select
              value={selectedArea}
              onChange={(e) => setSelectedArea(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none"
            >
              <option value="">সকল এলাকা</option>
              {areas.map((area) => (
                <option key={area.id} value={area.id}>
                  {getLabel(area)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-600">ক্যাটাগরি (Category)</label>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none"
            >
              <option value="">সকল ক্যাটাগরি</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {getLabel(cat)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50">
              <input
                type="checkbox"
                checked={onlyAvailable}
                onChange={(e) => setOnlyAvailable(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
              />
              <span>শুধু Available প্রোভাইডার</span>
            </label>
          </div>

          {(selectedArea || selectedCategory || onlyAvailable) && (
            <div className="flex items-end">
              <button
                type="button"
                onClick={() => {
                  setSelectedArea('');
                  setSelectedCategory('');
                  setOnlyAvailable(false);
                }}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                ফিল্টার রিসেট করুন
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Provider Directory Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-800">
            যাচাইকৃত প্রোভাইডার ({providers.length})
          </h2>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-48 animate-pulse rounded-xl border border-slate-200 bg-white p-5" />
            ))}
          </div>
        ) : providers.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <p className="text-sm font-medium text-slate-600">
              নির্বাচিত ফিল্টারে কোনো অনুমোদিত প্রোভাইডার পাওয়া যায়নি।
            </p>
            <p className="mt-1 text-xs text-slate-500">
              অন্য এলাকা বা ক্যাটাগরি নির্বাচন করে দেখুন অথবা সরাসরি কাজের রিকোয়েস্ট পোস্ট করুন।
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {providers.map((provider) => {
              const name = provider.profiles?.full_name || 'ShipBondhu Provider';
              return (
                <div
                  key={provider.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-emerald-300"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        {provider.profiles?.avatar_url ? (
                          <img
                            src={provider.profiles.avatar_url}
                            alt={name}
                            referrerPolicy="no-referrer"
                            className="h-11 w-11 rounded-full border border-slate-200 object-cover"
                          />
                        ) : (
                          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-700">
                            {name.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <h3 className="font-semibold text-slate-900">{name}</h3>
                          <p className="text-xs text-slate-500">
                            {provider.experience_years} বছর অভিজ্ঞতা • Level {provider.verification_level} Verified
                          </p>
                        </div>
                      </div>
                      {getAvailabilityBadge(provider.availability)}
                    </div>

                    {/* রেটিং ও সম্পন্ন কাজ */}
                    <div className="flex items-center gap-4 text-xs font-medium text-slate-600">
                      <span className="inline-flex items-center gap-1 text-amber-600">
                        ★ {Number(provider.average_rating || 0).toFixed(1)}
                      </span>
                      <span>•</span>
                      <span>{provider.completed_count} টি কাজ সম্পন্ন</span>
                    </div>

                    {/* Bio */}
                    {provider.bio && (
                      <p className="line-clamp-2 text-xs leading-relaxed text-slate-600">
                        {provider.bio}
                      </p>
                    )}

                    {/* Skills */}
                    <div className="flex flex-wrap gap-1.5">
                      {provider.skills.map((skill) => (
                        <span
                          key={skill}
                          className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3">
                    <Link
                      href={`/providers/${provider.id}`}
                      className="rounded-lg border border-slate-200 py-2 text-center text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      প্রোফাইল ও রিভিউ
                    </Link>
                    <Link
                      href={`/requests/new${selectedArea ? `?area_id=${selectedArea}` : ''}`}
                      className="rounded-lg bg-emerald-50 py-2 text-center text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                    >
                      রিকোয়েস্ট পাঠান
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}