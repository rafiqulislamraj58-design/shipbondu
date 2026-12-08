'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';

interface MetaItem {
  id: string;
  name_bn?: string;
  name_en?: string;
  name?: string;
}

function NewRequestForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialAreaId = searchParams.get('area_id') || '';
  const initialCategoryId = searchParams.get('category_id') || '';

  const [areas, setAreas] = useState<MetaItem[]>([]);
  const [categories, setCategories] = useState<MetaItem[]>([]);

  const [areaId, setAreaId] = useState(initialAreaId);
  const [categoryId, setCategoryId] = useState(initialCategoryId);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [addressDetails, setAddressDetails] = useState('');
  const [urgency, setUrgency] = useState<'normal' | 'urgent' | 'scheduled'>('normal');
  const [scheduledAt, setScheduledAt] = useState('');
  const [budgetMin, setBudgetMin] = useState('');
  const [budgetMax, setBudgetMax] = useState('');
  const [allowSelfMatch, setAllowSelfMatch] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    async function loadMeta() {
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
    loadMeta();
  }, []);

  function getLabel(item: MetaItem) {
    return item.name_bn || item.name_en || item.name || 'অনির্ধারিত';
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setSubmitting(true);

    try {
      const payload = {
        area_id: areaId,
        category_id: categoryId,
        title: title.trim(),
        description: description.trim(),
        address_details: addressDetails.trim(),
        urgency,
        scheduled_at: urgency === 'scheduled' && scheduledAt ? new Date(scheduledAt).toISOString() : null,
        budget_min: budgetMin ? Number(budgetMin) : null,
        budget_max: budgetMax ? Number(budgetMax) : null,
        allow_self_match: allowSelfMatch,
      };

      const res = await fetch('/api/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok || data.status !== 'ok') {
        if (res.status === 401) {
          setErrorMsg('কাজ পোস্ট করার আগে অনুগ্রহ করে Google দিয়ে লগইন করুন।');
        } else {
          setErrorMsg(data.message || 'রিকোয়েস্ট তৈরি করা যায়নি।');
        }
        setSubmitting(false);
        return;
      }

      setSuccessMsg(data.message || 'সার্ভিস রিকোয়েস্ট সফলভাবে তৈরি হয়েছে!');
      setTimeout(() => {
        router.push('/dashboard');
      }, 1500);
    } catch {
      setErrorMsg('সার্ভারের সাথে সংযোগ বিচ্ছিন্ন হয়েছে। আবার চেষ্টা করুন।');
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">নতুন সার্ভিস রিকোয়েস্ট পোস্ট করুন</h1>
          <p className="mt-1 text-sm text-slate-600">
            কাজের বিবরণ দিন—আপনার এলাকার যাচাইকৃত প্রোভাইডাররা দ্রুত কোটেশন পাঠাবেন।
          </p>
        </div>
        <Link href="/" className="text-sm font-medium text-slate-500 hover:text-slate-800">
          ← ফিরে যান
        </Link>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        {errorMsg && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {errorMsg}
          </div>
        )}

        {successMsg && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
            ✅ {successMsg} ড্যাশবোর্ডে নিয়ে যাওয়া হচ্ছে...
          </div>
        )}

        {/* এলাকা ও ক্যাটাগরি */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              এলাকা (Area) *
            </label>
            <select
              required
              value={areaId}
              onChange={(e) => setAreaId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none"
            >
              <option value="">এলাকা নির্বাচন করুন</option>
              {areas.map((area) => (
                <option key={area.id} value={area.id}>
                  {getLabel(area)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              সার্ভিস ক্যাটাগরি *
            </label>
            <select
              required
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none"
            >
              <option value="">ক্যাটাগরি নির্বাচন করুন</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {getLabel(cat)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* কাজের শিরোনাম */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            কাজের শিরোনাম (Title) *
          </label>
          <input
            type="text"
            required
            minLength={5}
            maxLength={120}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="যেমন: বাসার মেইন সুইচ বোর্ড ও ফ্যান মেরামত"
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        {/* বিস্তারিত বিবরণ */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            কাজের বিস্তারিত বিবরণ (Description) *
          </label>
          <textarea
            required
            minLength={10}
            maxLength={2000}
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="সমস্যাটি কী এবং কী ধরনের কাজ করতে হবে তা সংক্ষেপে লিখুন..."
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        {/* সম্পূর্ণ ঠিকানা */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            বাসার ঠিকানা (Address Details) *
          </label>
          <input
            type="text"
            required
            minLength={5}
            maxLength={300}
            value={addressDetails}
            onChange={(e) => setAddressDetails(e.target.value)}
            placeholder="যেমন: বাসা ১২, রোড ৪, জয়দেবপুর বাজার সংলগ্ন"
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        {/* জরুরি অবস্থা (Urgency) */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            কখন সার্ভিস প্রয়োজন?
          </label>
          <div className="grid grid-cols-3 gap-3">
            {[
              { value: 'normal', label: 'সাধারণ (Normal)' },
              { value: 'urgent', label: 'জরুরি (Urgent)' },
              { value: 'scheduled', label: 'নির্দিষ্ট সময়ে' },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setUrgency(option.value as 'normal' | 'urgent' | 'scheduled')}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                  urgency === option.value
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {urgency === 'scheduled' && (
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              নির্ধারিত তারিখ ও সময়
            </label>
            <input
              type="datetime-local"
              required
              min={new Date(Date.now() + 60_000).toISOString().slice(0, 16)}
              value={scheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none"
            />
          </div>
        )}

        {/* সম্ভাব্য বাজেট */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              সর্বনিম্ন বাজেট (৳) <span className="font-normal text-slate-400">(ঐচ্ছিক)</span>
            </label>
            <input
              type="number"
              min={0}
              value={budgetMin}
              onChange={(e) => setBudgetMin(e.target.value)}
              placeholder="যেমন: 500"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              সর্বোচ্চ বাজেট (৳) <span className="font-normal text-slate-400">(ঐচ্ছিক)</span>
            </label>
            <input
              type="number"
              min={0}
              value={budgetMax}
              onChange={(e) => setBudgetMax(e.target.value)}
              placeholder="যেমন: 1000"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Development Mode-এ নিজের অ্যাকাউন্ট দিয়ে টেস্ট করার অপশন */}
        {process.env.NODE_ENV === 'development' && (
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900">
            <input
              type="checkbox"
              checked={allowSelfMatch}
              onChange={(e) => setAllowSelfMatch(e.target.checked)}
              className="h-4 w-4 rounded border-amber-400 text-emerald-600 focus:ring-emerald-500"
            />
            <span>Dev Test: নিজের Provider অ্যাকাউন্টকেও ম্যাচিংয়ে অন্তর্ভুক্ত করুন</span>
          </label>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting ? 'রিকোয়েস্ট পাঠানো হচ্ছে...' : 'সার্ভিস রিকোয়েস্ট পোস্ট করুন'}
        </button>
      </form>
    </div>
  );
}

export default function NewRequestPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">লোড হচ্ছে...</div>}>
      <NewRequestForm />
    </Suspense>
  );
}