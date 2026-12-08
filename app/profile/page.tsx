'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

interface MetaArea {
  id: string;
  name_bn?: string;
  name_en?: string;
  name?: string;
}

interface ProfileInfo {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  phone: string | null;
  phone_verified: boolean;
  default_area_id: string | null;
  account_status: string;
  is_admin: boolean;
  created_at: string;
}

export default function ProfilePage() {
  const [email, setEmail] = useState<string | null>(null);
  const [profile, setProfile] = useState<ProfileInfo | null>(null);
  const [areas, setAreas] = useState<MetaArea[]>([]);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [defaultAreaId, setDefaultAreaId] = useState('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    let active = true;

    async function loadProfileAndAreas() {
      try {
        const [profileRes, metaRes] = await Promise.all([
          fetch('/api/profile'),
          fetch('/api/meta'),
        ]);

        if (metaRes.ok) {
          const metaData = await metaRes.json();
          if (active) setAreas(metaData.areas || []);
        }

        if (profileRes.ok) {
          const data = await profileRes.json();
          if (active && data.status === 'ok' && data.profile) {
            setEmail(data.email || null);
            setProfile(data.profile);
            setFullName(data.profile.full_name || '');
            setPhone(data.profile.phone || '');
            setDefaultAreaId(data.profile.default_area_id || '');
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadProfileAndAreas();
    return () => {
      active = false;
    };
  }, []);

  function getAreaLabel(area: MetaArea) {
    return area.name_bn || area.name_en || area.name || 'অনির্ধারিত';
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName,
          phone: phone.trim() || null,
          default_area_id: defaultAreaId || null,
        }),
      });

      const data = await res.json();
      if (res.ok && data.status === 'ok') {
        setProfile(data.profile);
        setFeedback({ type: 'ok', text: data.message });
      } else {
        setFeedback({ type: 'err', text: data.message || 'প্রোফাইল আপডেট করা যায়নি।' });
      }
    } catch {
      setFeedback({ type: 'err', text: 'সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।' });
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <div className="h-36 animate-pulse rounded-2xl bg-white p-6" />
        <div className="h-64 animate-pulse rounded-2xl bg-white p-6" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-slate-200 bg-white p-10 text-center">
        <p className="text-base font-semibold text-slate-800">প্রোফাইল দেখতে আগে লগইন করুন</p>
        <a
          href="/api/auth/google"
          className="mt-4 inline-block rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          Google দিয়ে লগইন করুন
        </a>
      </div>
    );
  }

  const displayName = profile.full_name || 'ShipBondhu User';

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Profile Header Card */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-4">
          {profile.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt={displayName}
              referrerPolicy="no-referrer"
              className="h-16 w-16 rounded-full border border-slate-200 object-cover"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-xl font-bold text-emerald-700">
              {displayName.charAt(0).toUpperCase()}
            </div>
          )}

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900">{displayName}</h1>
              {profile.is_admin && (
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                  Admin
                </span>
              )}
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-emerald-800">
                {profile.account_status}
              </span>
            </div>
            {email && <p className="mt-0.5 text-sm text-slate-500">{email}</p>}
            <p className="mt-1 text-xs text-slate-400">
              সদস্য হয়েছেন:{' '}
              {new Date(profile.created_at).toLocaleDateString('bn-BD', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </p>
          </div>
        </div>
      </section>

      {/* Quick Navigation Links */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Link
          href="/dashboard"
          className="rounded-xl border border-slate-200 bg-white p-4 text-center shadow-sm transition hover:border-emerald-300"
        >
          <p className="text-sm font-bold text-slate-800">আমার ড্যাশবোর্ড</p>
          <p className="mt-0.5 text-xs text-slate-500">কাজ ও কোটেশন দেখুন</p>
        </Link>
        <Link
          href="/requests/new"
          className="rounded-xl border border-slate-200 bg-white p-4 text-center shadow-sm transition hover:border-emerald-300"
        >
          <p className="text-sm font-bold text-emerald-700">+ কাজ পোস্ট করুন</p>
          <p className="mt-0.5 text-xs text-slate-500">নতুন সার্ভিস রিকোয়েস্ট</p>
        </Link>
        <Link
          href="/provider"
          className="rounded-xl border border-slate-200 bg-white p-4 text-center shadow-sm transition hover:border-emerald-300"
        >
          <p className="text-sm font-bold text-slate-800">প্রোভাইডার প্যানেল</p>
          <p className="mt-0.5 text-xs text-slate-500">সার্ভিস প্রোভাইডার সেটিংস</p>
        </Link>
      </section>

      {/* Edit Profile Form */}
      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div>
          <h2 className="text-lg font-bold text-slate-900">ব্যক্তিগত তথ্য আপডেট করুন</h2>
          <p className="text-xs text-slate-500">
            কাজ চূড়ান্ত (Accepted) হলে নির্বাচিত প্রোভাইডার আপনার মোবাইল নম্বরে যোগাযোগ করতে পারবেন।
          </p>
        </div>

        {feedback && (
          <div
            className={`rounded-xl border px-4 py-3 text-sm font-medium ${
              feedback.type === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-rose-200 bg-rose-50 text-rose-700'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">পূর্ণ নাম *</label>
          <input
            type="text"
            required
            minLength={2}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            মোবাইল নম্বর (১১ ডিজিট)
          </label>
          <input
            type="tel"
            placeholder="017XXXXXXXX"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            ডিফল্ট এলাকা (Default Area)
          </label>
          <select
            value={defaultAreaId}
            onChange={(e) => setDefaultAreaId(e.target.value)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none"
          >
            <option value="">এলাকা নির্বাচন করুন</option>
            {areas.map((area) => (
              <option key={area.id} value={area.id}>
                {getAreaLabel(area)}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
        >
          {saving ? 'সংরক্ষণ হচ্ছে...' : 'পরিবর্তন সেভ করুন'}
        </button>
      </form>
    </div>
  );
}