'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';

interface ProviderDetail {
  id: string;
  bio: string | null;
  skills: string[];
  experience_years: number;
  availability: 'available' | 'busy' | 'offline';
  verification_level: number;
  average_rating: number;
  completed_count: number;
  profiles: {
    full_name: string | null;
    avatar_url: string | null;
  } | null;
}

interface ReviewItem {
  id: string;
  rating: number;
  comment: string | null;
  created_at: string;
  customer: {
    full_name: string | null;
    avatar_url: string | null;
  } | null;
}

function ProviderProfileContent() {
  const params = useParams<{ id: string }>();
  const providerId = params?.id;

  const [provider, setProvider] = useState<ProviderDetail | null>(null);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!providerId) return;
    let active = true;

    async function loadProviderAndReviews() {
      setLoading(true);
      try {
        const [provRes, revRes] = await Promise.all([
          fetch('/api/providers'),
          fetch(`/api/reviews?provider_id=${providerId}`),
        ]);

        if (provRes.ok) {
          const provData = await provRes.json();
          const found = (provData.providers || []).find(
            (p: ProviderDetail) => p.id === providerId
          );
          if (active) setProvider(found || null);
        }

        if (revRes.ok) {
          const revData = await revRes.json();
          if (active) setReviews(revData.reviews || []);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadProviderAndReviews();
    return () => {
      active = false;
    };
  }, [providerId]);

  if (loading) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="h-44 animate-pulse rounded-2xl bg-white p-6" />
        <div className="h-32 animate-pulse rounded-2xl bg-white p-6" />
      </div>
    );
  }

  if (!provider) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-10 text-center">
        <p className="text-base font-semibold text-slate-800">প্রোভাইডার প্রোফাইল পাওয়া যায়নি।</p>
        <Link href="/" className="mt-3 inline-block text-sm font-semibold text-emerald-600 hover:underline">
          ← হোমপেজে ফিরে যান
        </Link>
      </div>
    );
  }

  const name = provider.profiles?.full_name || 'ShipBondhu Provider';

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/" className="inline-block text-sm font-medium text-slate-500 hover:text-slate-800">
        ← সকল প্রোভাইডার
      </Link>

      {/* Provider Profile Header Card */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            {provider.profiles?.avatar_url ? (
              <img
                src={provider.profiles.avatar_url}
                alt={name}
                referrerPolicy="no-referrer"
                className="h-16 w-16 rounded-full border border-slate-200 object-cover"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-xl font-bold text-emerald-700">
                {name.charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <h1 className="text-xl font-bold text-slate-900">{name}</h1>
              <p className="mt-0.5 text-xs font-medium text-slate-500">
                {provider.experience_years} বছর অভিজ্ঞতা • Level {provider.verification_level} Verified
              </p>
              <div className="mt-2 flex items-center gap-3 text-xs font-semibold">
                <span className="text-amber-600">
                  ★ {Number(provider.average_rating || 0).toFixed(1)} ({reviews.length} রিভিউ)
                </span>
                <span className="text-slate-300">|</span>
                <span className="text-emerald-700">{provider.completed_count} টি কাজ সম্পন্ন</span>
              </div>
            </div>
          </div>

          <Link
            href="/requests/new"
            className="rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            কাজের রিকোয়েস্ট পাঠান
          </Link>
        </div>

        {provider.bio && <p className="text-sm leading-relaxed text-slate-700">{provider.bio}</p>}

        <div className="flex flex-wrap gap-2 pt-1">
          {provider.skills.map((skill) => (
            <span
              key={skill}
              className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700"
            >
              {skill}
            </span>
          ))}
        </div>
      </section>

      {/* Customer Reviews Section */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">
          কাস্টমার রিভিউ ({reviews.length})
        </h2>

        {reviews.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            এই প্রোভাইডারের জন্য এখনো কোনো রিভিউ জমা পড়েনি।
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {reviews.map((rev) => (
              <div key={rev.id} className="space-y-1.5 py-4 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-800">
                    {rev.customer?.full_name || 'Verified Customer'}
                  </span>
                  <span className="text-xs font-bold text-amber-600">
                    {'★'.repeat(rev.rating)}
                    <span className="text-slate-300">{'★'.repeat(5 - rev.rating)}</span>
                  </span>
                </div>
                {rev.comment && <p className="text-sm text-slate-600">{rev.comment}</p>}
                <p className="text-[11px] text-slate-400">
                  {new Date(rev.created_at).toLocaleDateString('bn-BD', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default function ProviderProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl space-y-4">
          <div className="h-44 animate-pulse rounded-2xl bg-white p-6" />
          <div className="h-32 animate-pulse rounded-2xl bg-white p-6" />
        </div>
      }
    >
      <ProviderProfileContent />
    </Suspense>
  );
}