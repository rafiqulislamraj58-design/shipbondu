'use client';

import { useCallback, useEffect, useState } from 'react';

interface MetaItem {
  id: string;
  name_bn?: string;
  name_en?: string;
  name?: string;
}

interface ProviderData {
  id: string;
  user_id: string;
  bio: string | null;
  skills: string[];
  experience_years: number;
  categories: string[];
  service_area_ids: string[];
  availability: 'available' | 'busy' | 'offline';
  verification_level: number;
  verification_status: 'pending' | 'approved' | 'rejected';
  average_rating: number;
  completed_count: number;
}

interface VerificationRecord {
  id: string;
  verification_type: 'phone' | 'identity' | 'skill';
  status: 'pending' | 'approved' | 'rejected';
  rejection_reason: string | null;
  reviewed_at: string | null;
  created_at: string;
}

export default function ProviderPanelPage() {
  const [authChecked, setAuthChecked] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [areas, setAreas] = useState<MetaItem[]>([]);
  const [categories, setCategories] = useState<MetaItem[]>([]);

  const [provider, setProvider] = useState<ProviderData | null>(null);
  const [verifications, setVerifications] = useState<VerificationRecord[]>([]);

  // ফর্ম স্টেট (Onboarding ও Profile Update উভয়ের জন্য)
  const [phone, setPhone] = useState('');
  const [bio, setBio] = useState('');
  const [skillsText, setSkillsText] = useState('');
  const [experienceYears, setExperienceYears] = useState(0);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedAreas, setSelectedAreas] = useState<string[]>([]);

  // ডকুমেন্ট আপলোড স্টেট
  const [verType, setVerType] = useState<'phone' | 'identity' | 'skill'>('identity');
  const [docFile, setDocFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [availUpdating, setAvailUpdating] = useState(false);
  const [verSubmitting, setVerSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [profileRes, metaRes, providerRes] = await Promise.all([
        fetch('/api/profile'),
        fetch('/api/meta'),
        fetch('/api/provider'),
      ]);

      if (metaRes.ok) {
        const metaData = await metaRes.json();
        setAreas(metaData.areas || []);
        setCategories(metaData.categories || []);
      }

      if (!profileRes.ok) {
        setIsLoggedIn(false);
        setAuthChecked(true);
        return;
      }

      const pData = await profileRes.json();
      setIsLoggedIn(true);
      if (pData.profile?.phone) {
        setPhone(pData.profile.phone);
      }

      if (providerRes.ok) {
        const provData = await providerRes.json();
        if (provData.is_provider && provData.provider) {
          const p: ProviderData = provData.provider;
          setProvider(p);
          setBio(p.bio || '');
          setSkillsText((p.skills || []).join(', '));
          setExperienceYears(p.experience_years || 0);
          setSelectedCategories(p.categories || []);
          setSelectedAreas(p.service_area_ids || []);

          const verRes = await fetch('/api/provider/verification');
          if (verRes.ok) {
            const verData = await verRes.json();
            setVerifications(verData.verifications || []);
          }
        }
      }
    } catch {
      setFeedback({ type: 'err', text: 'তথ্য লোড করতে সমস্যা হয়েছে।' });
    } finally {
      setAuthChecked(true);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function getLabel(item: MetaItem) {
    return item.name_bn || item.name_en || item.name || 'অনির্ধারিত';
  }

  function toggleArrayValue(list: string[], value: string) {
    return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
  }

  // ১. নতুন Provider Onboarding অথবা বিদ্যমান প্রোফাইল আপডেট
  async function handleSaveProvider(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    const parsedSkills = skillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (parsedSkills.length === 0) {
      setFeedback({ type: 'err', text: 'কমপক্ষে একটি দক্ষতা (Skill) লিখুন।' });
      return;
    }
    if (selectedCategories.length === 0) {
      setFeedback({ type: 'err', text: 'কমপক্ষে একটি ক্যাটাগরি নির্বাচন করুন।' });
      return;
    }
    if (selectedAreas.length === 0) {
      setFeedback({ type: 'err', text: 'কমপক্ষে একটি সার্ভিস এলাকা নির্বাচন করুন।' });
      return;
    }

    setSubmitting(true);
    try {
      const isNew = !provider;
      const res = await fetch('/api/provider', {
        method: isNew ? 'POST' : 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(isNew ? { phone: phone.trim() } : {}),
          bio: bio.trim(),
          skills: parsedSkills,
          experience_years: Number(experienceYears) || 0,
          categories: selectedCategories,
          service_area_ids: selectedAreas,
        }),
      });

      const data = await res.json();
      if (res.ok && data.status === 'ok') {
        setFeedback({ type: 'ok', text: data.message });
        await loadData();
      } else {
        setFeedback({ type: 'err', text: data.message || 'সংরক্ষণ করা যায়নি।' });
      }
    } finally {
      setSubmitting(false);
    }
  }

  // ২. Availability স্ট্যাটাস পরিবর্তন
  async function handleAvailabilityChange(nextStatus: 'available' | 'busy' | 'offline') {
    if (!provider || provider.availability === nextStatus) return;
    setAvailUpdating(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/provider', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ availability: nextStatus }),
      });
      const data = await res.json();
      if (res.ok && data.status === 'ok') {
        setProvider(data.provider);
        setFeedback({ type: 'ok', text: `Availability এখন "${nextStatus}" করা হয়েছে।` });
      } else {
        setFeedback({ type: 'err', text: data.message || 'Availability আপডেট করা যায়নি।' });
      }
    } finally {
      setAvailUpdating(false);
    }
  }

  // ৩. Verification Document আপলোড
  async function handleVerificationSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    if (verType !== 'phone' && !docFile) {
      setFeedback({ type: 'err', text: 'Identity বা Skill ভেরিফিকেশনের জন্য ফাইল নির্বাচন করুন।' });
      return;
    }

    setVerSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('verification_type', verType);
      if (docFile) {
        formData.append('document', docFile);
      }

      const res = await fetch('/api/provider/verification', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (res.ok && data.status === 'ok') {
        setFeedback({ type: 'ok', text: data.message });
        setDocFile(null);
        await loadData();
      } else {
        setFeedback({ type: 'err', text: data.message || 'ভেরিফিকেশন জমা দেওয়া যায়নি।' });
      }
    } finally {
      setVerSubmitting(false);
    }
  }

  if (!authChecked) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-60 animate-pulse rounded-xl bg-slate-200" />
        <div className="h-64 animate-pulse rounded-2xl bg-white p-6" />
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
        <p className="text-base font-semibold text-slate-800">প্রোভাইডার প্যানেল ব্যবহার করতে আগে লগইন করুন</p>
        <a
          href="/api/auth/google"
          className="mt-4 inline-block rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          Google দিয়ে লগইন করুন
        </a>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {provider ? 'প্রোভাইডার প্যানেল' : 'প্রোভাইডার হিসেবে নিবন্ধন করুন'}
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {provider
            ? 'আপনার কাজের অবস্থা (Availability), ভেরিফিকেশন ডকুমেন্ট ও সার্ভিস এলাকা পরিচালনা করুন।'
            : 'আপনার দক্ষতা ও এলাকার তথ্য দিন—Admin যাচাই করার পরই কাজের রিকোয়েস্ট পাবেন।'}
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

      {/* রেজিস্টার্ড প্রোভাইডারের স্ট্যাটাস ও Availability কার্ড */}
      {provider && (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-slate-500">অ্যাকাউন্ট স্ট্যাটাস</span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase ${
                  provider.verification_status === 'approved'
                    ? 'bg-emerald-100 text-emerald-800'
                    : provider.verification_status === 'rejected'
                    ? 'bg-rose-100 text-rose-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {provider.verification_status}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1 text-center">
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-lg font-bold text-slate-900">Level {provider.verification_level}</p>
                <p className="text-[11px] text-slate-500">ভেরিফিকেশন</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-lg font-bold text-amber-600">★ {Number(provider.average_rating || 0).toFixed(1)}</p>
                <p className="text-[11px] text-slate-500">গড় রেটিং</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3">
                <p className="text-lg font-bold text-emerald-700">{provider.completed_count}</p>
                <p className="text-[11px] text-slate-500">সম্পন্ন কাজ</p>
              </div>
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
              কাজের প্রাপ্যতা (Availability)
            </span>
            <p className="text-xs text-slate-600">
              শুধুমাত্র <strong>Available</strong> থাকলে নতুন কাজের রিকোয়েস্টের নোটিফিকেশন পাবেন।
            </p>
            <div className="grid grid-cols-3 gap-2 pt-1">
              {(
                [
                  { value: 'available', label: 'Available', activeClass: 'border-emerald-600 bg-emerald-600 text-white' },
                  { value: 'busy', label: 'Busy', activeClass: 'border-amber-600 bg-amber-600 text-white' },
                  { value: 'offline', label: 'Offline', activeClass: 'border-slate-700 bg-slate-700 text-white' },
                ] as const
              ).map((item) => {
                const isActive = provider.availability === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    disabled={availUpdating}
                    onClick={() => handleAvailabilityChange(item.value)}
                    className={`rounded-xl border py-2.5 text-xs font-semibold transition ${
                      isActive
                        ? item.activeClass
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* ডকুমেন্ট ভেরিফিকেশন সেকশন (রেজিস্টার্ড প্রোভাইডারের জন্য) */}
      {provider && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div>
            <h2 className="text-lg font-bold text-slate-900">ভেরিফিকেশন ডকুমেন্ট আপলোড</h2>
            <p className="text-xs text-slate-600">
              Level 2 (Identity/NID) এবং Level 3 (Skill Certificate) ভেরিফিকেশন সম্পন্ন করলে ম্যাচিং স্কোর বাড়ে।
            </p>
          </div>

          <form onSubmit={handleVerificationSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">ভেরিফিকেশনের ধরন</label>
              <select
                value={verType}
                onChange={(e) => setVerType(e.target.value as 'phone' | 'identity' | 'skill')}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800"
              >
                <option value="identity">Identity (NID / Passport - Level 2)</option>
                <option value="skill">Skill Certificate (Level 3)</option>
                <option value="phone">Phone Verification (Level 1)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                ডকুমেন্ট ফাইল {verType === 'phone' ? '(প্রয়োজন নেই)' : '(JPG/PNG/PDF, সর্বোচ্চ 5MB)'}
              </label>
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.pdf"
                disabled={verType === 'phone'}
                onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700 disabled:opacity-50"
              />
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                disabled={verSubmitting}
                className="w-full rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {verSubmitting ? 'আপলোড হচ্ছে...' : 'ভেরিফিকেশন জমা দিন'}
              </button>
            </div>
          </form>

          {verifications.length > 0 && (
            <div className="space-y-2 border-t border-slate-100 pt-3">
              <p className="text-xs font-bold text-slate-700">জমা দেওয়া ভেরিফিকেশন তালিকা:</p>
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {verifications.map((v) => (
                  <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
                    <div>
                      <span className="font-semibold uppercase text-slate-800">{v.verification_type}</span>
                      {v.rejection_reason && (
                        <p className="text-rose-600">কারণ: {v.rejection_reason}</p>
                      )}
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                        v.status === 'approved'
                          ? 'bg-emerald-100 text-emerald-800'
                          : v.status === 'rejected'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {v.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Onboarding / Profile Update Form */}
      <form
        onSubmit={handleSaveProvider}
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <h2 className="text-lg font-bold text-slate-900">
          {provider ? 'প্রোভাইডার প্রোফাইল তথ্য আপডেট' : 'প্রোভাইডার তথ্য পূরণ করুন'}
        </h2>

        {!provider && (
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              মোবাইল নম্বর (১১ ডিজিট) *
            </label>
            <input
              type="tel"
              required
              placeholder="017XXXXXXXX"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none"
            />
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              দক্ষতা / Skills (কমা দিয়ে আলাদা করুন) *
            </label>
            <input
              type="text"
              required
              placeholder="যেমন: Electrician, Fan Repair, Wiring"
              value={skillsText}
              onChange={(e) => setSkillsText(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              অভিজ্ঞতা (বছর) *
            </label>
            <input
              type="number"
              min={0}
              max={50}
              required
              value={experienceYears}
              onChange={(e) => setExperienceYears(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-700">
            সংক্ষিপ্ত পরিচিতি (Bio)
          </label>
          <textarea
            rows={3}
            placeholder="আপনার কাজের অভিজ্ঞতা ও বিশেষত্ব সম্পর্কে সংক্ষেপে লিখুন..."
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-800 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        {/* Categories Multi-Select */}
        <div>
          <label className="mb-2 block text-xs font-semibold text-slate-700">
            সার্ভিস ক্যাটাগরি নির্বাচন করুন *
          </label>
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => {
              const checked = selectedCategories.includes(cat.id);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategories((prev) => toggleArrayValue(prev, cat.id))}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    checked
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {checked ? '✓ ' : '+ '}
                  {getLabel(cat)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Service Areas Multi-Select */}
        <div>
          <label className="mb-2 block text-xs font-semibold text-slate-700">
            সার্ভিস এলাকা নির্বাচন করুন *
          </label>
          <div className="flex flex-wrap gap-2">
            {areas.map((area) => {
              const checked = selectedAreas.includes(area.id);
              return (
                <button
                  key={area.id}
                  type="button"
                  onClick={() => setSelectedAreas((prev) => toggleArrayValue(prev, area.id))}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    checked
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {checked ? '✓ ' : '+ '}
                  {getLabel(area)}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-60"
        >
          {submitting
            ? 'সংরক্ষণ হচ্ছে...'
            : provider
            ? 'প্রোফাইল তথ্য আপডেট করুন'
            : 'প্রোভাইডার আবেদন জমা দিন'}
        </button>
      </form>
    </div>
  );
}