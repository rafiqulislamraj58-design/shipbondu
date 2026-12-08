'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

interface MatchItem {
  id: string;
  provider_id: string;
  match_score: number;
  status: string;
  quoted_price: number | null;
  provider_note: string | null;
  notified_at: string;
  providers?: {
    id: string;
    user_id: string;
    experience_years?: number;
    verification_level?: number;
    average_rating?: number;
    completed_count?: number;
    profiles?: {
      full_name: string | null;
      avatar_url?: string | null;
      phone: string | null;
    };
  };
}

interface ServiceRequestItem {
  id: string;
  customer_id: string;
  title: string;
  description: string;
  address_details: string | null;
  urgency: string;
  budget_min: number | null;
  budget_max: number | null;
  status: string;
  assigned_provider_id: string | null;
  agreed_price: number | null;
  created_at: string;
  categories?: { name_bn?: string; name_en?: string; name?: string } | null;
  areas?: { name_bn?: string; name_en?: string; name?: string } | null;
  customer?: { full_name: string | null; phone: string | null } | null;
  request_matches: MatchItem[];
}

export default function DashboardPage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [providerId, setProviderId] = useState<string | null>(null);
  const [requests, setRequests] = useState<ServiceRequestItem[]>([]);
  const [activeTab, setActiveTab] = useState<'customer' | 'provider'>('customer');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // কোটেশন ও রিভিউ ইনপুট স্টেট
  const [quoteInputs, setQuoteInputs] = useState<Record<string, { price: string; note: string }>>({});
  const [reviewInputs, setReviewInputs] = useState<Record<string, { rating: number; comment: string }>>({});
  const [submittedReviews, setSubmittedReviews] = useState<Record<string, boolean>>({});
  const [contactDetails, setContactDetails] = useState<Record<string, ServiceRequestItem>>({});

  const loadDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      const [profileRes, providerRes, reqRes] = await Promise.all([
        fetch('/api/profile'),
        fetch('/api/provider'),
        fetch('/api/requests'),
      ]);

      if (profileRes.ok) {
        const pData = await profileRes.json();
        setUserId(pData.profile?.id || null);
      }

      if (providerRes.ok) {
        const provData = await providerRes.json();
        setProviderId(provData.provider?.id || null);
      }

      if (reqRes.ok) {
        const rData = await reqRes.json();
        setRequests(rData.requests || []);
      }
    } catch {
      setFeedback({ type: 'err', text: 'ড্যাশবোর্ড তথ্য লোড করতে সমস্যা হয়েছে।' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  // রিকোয়েস্টের বিস্তারিত ও ফোন নম্বর লোড করা (accepted হওয়ার পর ফোন দেখা যাবে)
  async function handleLoadContactDetails(requestId: string) {
    setActionLoading(`details-${requestId}`);
    try {
      const res = await fetch(`/api/requests/${requestId}`);
      const data = await res.json();
      if (res.ok && data.request) {
        setContactDetails((prev) => ({ ...prev, [requestId]: data.request }));
      } else {
        setFeedback({ type: 'err', text: data.message || 'বিস্তারিত তথ্য আনা যায়নি।' });
      }
    } finally {
      setActionLoading(null);
    }
  }

  // Provider: কোটেশন পাঠানো বা Decline করা
  async function handleProviderRespond(requestId: string, action: 'quote' | 'decline') {
    const input = quoteInputs[requestId] || { price: '', note: '' };
    if (action === 'quote' && (!input.price || Number(input.price) <= 0)) {
      setFeedback({ type: 'err', text: 'সঠিক কাজের চার্জ (টাকা) লিখুন।' });
      return;
    }

    setActionLoading(`respond-${requestId}`);
    setFeedback(null);
    try {
      const res = await fetch(`/api/requests/${requestId}/respond`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          quoted_price: action === 'quote' ? Number(input.price) : undefined,
          provider_note: input.note,
        }),
      });
      const data = await res.json();
      if (res.ok && data.status === 'ok') {
        setFeedback({ type: 'ok', text: data.message });
        await loadDashboardData();
      } else {
        setFeedback({ type: 'err', text: data.message || 'রেসপন্স পাঠানো যায়নি।' });
      }
    } finally {
      setActionLoading(null);
    }
  }

  // Customer / Provider: স্ট্যাটাস পরিবর্তন (accept_provider, start_job, complete_job, cancel)
  async function handleLifecycleAction(
    requestId: string,
    action: 'accept_provider' | 'start_job' | 'complete_job' | 'cancel',
    matchId?: string
  ) {
    setActionLoading(`${action}-${requestId}`);
    setFeedback(null);
    try {
      const res = await fetch(`/api/requests/${requestId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...(matchId ? { match_id: matchId } : {}) }),
      });
      const data = await res.json();
      if (res.ok && data.status === 'ok') {
        setFeedback({ type: 'ok', text: data.message });
        await loadDashboardData();
      } else {
        setFeedback({ type: 'err', text: data.message || 'অ্যাকশন সম্পন্ন করা যায়নি।' });
      }
    } finally {
      setActionLoading(null);
    }
  }

  // Customer: কাজ শেষে রিভিউ জমা দেওয়া
  async function handleSubmitReview(requestId: string) {
    const input = reviewInputs[requestId] || { rating: 5, comment: '' };
    setActionLoading(`review-${requestId}`);
    setFeedback(null);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          request_id: requestId,
          rating: input.rating,
          comment: input.comment,
        }),
      });
      const data = await res.json();
      if (res.ok && data.status === 'ok') {
        setFeedback({ type: 'ok', text: data.message });
        setSubmittedReviews((prev) => ({ ...prev, [requestId]: true }));
      } else {
        setFeedback({ type: 'err', text: data.message || 'রিভিউ জমা দেওয়া যায়নি।' });
      }
    } finally {
      setActionLoading(null);
    }
  }

  function getMetaLabel(obj?: { name_bn?: string; name_en?: string; name?: string } | null) {
    if (!obj) return '';
    return obj.name_bn || obj.name_en || obj.name || '';
  }

  function getStatusBadge(status: string) {
    const styles: Record<string, string> = {
      open: 'bg-sky-100 text-sky-800',
      matched: 'bg-indigo-100 text-indigo-800',
      accepted: 'bg-amber-100 text-amber-800',
      in_progress: 'bg-purple-100 text-purple-800',
      completed: 'bg-emerald-100 text-emerald-800',
      cancelled: 'bg-rose-100 text-rose-800',
    };
    return (
      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase ${styles[status] || 'bg-slate-100 text-slate-700'}`}>
        {status.replace('_', ' ')}
      </span>
    );
  }

  const customerRequests = requests.filter((r) => r.customer_id === userId);
  const providerRequests = providerId
    ? requests.filter((r) => r.request_matches?.some((m) => m.provider_id === providerId))
    : [];

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-12 w-64 animate-pulse rounded-xl bg-slate-200" />
        <div className="h-44 animate-pulse rounded-2xl bg-white p-6" />
        <div className="h-44 animate-pulse rounded-2xl bg-white p-6" />
      </div>
    );
  }

  if (!userId) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
        <p className="text-base font-semibold text-slate-800">ড্যাশবোর্ড দেখতে আগে লগইন করুন</p>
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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">আমার ড্যাশবোর্ড</h1>
          <p className="text-sm text-slate-600">আপনার পোস্ট করা কাজ এবং আসা সার্ভিস রিকোয়েস্ট পরিচালনা করুন।</p>
        </div>
        <Link
          href="/requests/new"
          className="rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          + নতুন কাজ পোস্ট করুন
        </Link>
      </div>

      {/* Feedback Banner */}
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

      {/* Role Switcher Tabs */}
      <div className="flex gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('customer')}
          className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
            activeTab === 'customer'
              ? 'bg-emerald-600 text-white'
              : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          আমার রিকোয়েস্ট ({customerRequests.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('provider')}
          className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${
            activeTab === 'provider'
              ? 'bg-emerald-600 text-white'
              : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          প্রোভাইডার জবস ({providerRequests.length})
        </button>
      </div>

      {/* TAB 1: CUSTOMER REQUESTS */}
      {activeTab === 'customer' && (
        <div className="space-y-4">
          {customerRequests.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="text-sm font-medium text-slate-600">আপনি এখনো কোনো সার্ভিস রিকোয়েস্ট পোস্ট করেননি।</p>
              <Link
                href="/requests/new"
                className="mt-3 inline-block text-sm font-semibold text-emerald-600 hover:underline"
              >
                প্রথম কাজ পোস্ট করুন →
              </Link>
            </div>
          ) : (
            customerRequests.map((req) => {
              const detailed = contactDetails[req.id];
              const reviewState = reviewInputs[req.id] || { rating: 5, comment: '' };

              return (
                <div key={req.id} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-lg font-bold text-slate-900">{req.title}</h2>
                        {getStatusBadge(req.status)}
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {getMetaLabel(req.categories)} • {getMetaLabel(req.areas)} • {req.address_details ? `ঠিকানা: ${req.address_details}` : 'নির্বাচিত হওয়ার পর ঠিকানা দেখা যাবে'}
                      </p>
                    </div>
                    {req.agreed_price && (
                      <span className="rounded-lg bg-emerald-50 px-3 py-1 text-sm font-bold text-emerald-700">
                        চূড়ান্ত দর: ৳{req.agreed_price}
                      </span>
                    )}
                  </div>

                  <p className="text-sm text-slate-700">{req.description}</p>

                  {/* Matched Providers & Quotes */}
                  {req.request_matches?.length > 0 && (
                    <div className="space-y-2 rounded-xl bg-slate-50 p-4">
                      <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">
                        ম্যাচ হওয়া প্রোভাইডার ও কোটেশন ({req.request_matches.length})
                      </h3>
                      <div className="divide-y divide-slate-200">
                        {req.request_matches.map((m) => (
                          <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                            <div className="space-y-0.5 text-xs">
                              <p className="font-semibold text-slate-800">
                                {m.providers?.profiles?.full_name || 'যাচাইকৃত প্রোভাইডার'}
                                {m.providers?.verification_level ? ` • Verified Level ${m.providers.verification_level}` : ''}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {m.providers?.experience_years ?? 0} বছর অভিজ্ঞতা
                                {typeof m.providers?.average_rating === 'number' ? ` • ★ ${Number(m.providers.average_rating).toFixed(1)}` : ''}
                                {typeof m.providers?.completed_count === 'number' ? ` • ${m.providers.completed_count}টি কাজ` : ''}
                                {' • '}ম্যাচ স্কোর {m.match_score}
                              </p>
                              {m.quoted_price && (
                                <p className="font-bold text-emerald-700">প্রস্তাবিত দর: ৳{m.quoted_price}</p>
                              )}
                              {m.provider_note && <p className="text-slate-600">নোট: &ldquo;{m.provider_note}&rdquo;</p>}
                            </div>

                            {m.providers?.id && (
                              <Link href={`/providers/${m.providers.id}`} className="text-xs font-semibold text-emerald-700 hover:underline">
                                প্রোফাইল দেখুন
                              </Link>
                            )}
                            {['open', 'matched'].includes(req.status) && m.status === 'quoted' && (
                              <button
                                type="button"
                                disabled={actionLoading === `accept_provider-${req.id}`}
                                onClick={() => handleLifecycleAction(req.id, 'accept_provider', m.id)}
                                className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                              >
                                প্রোভাইডার নির্বাচন করুন
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Accepted / In Progress Actions & Contact Reveal */}
                  {['accepted', 'in_progress', 'completed'].includes(req.status) && (
                    <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => handleLoadContactDetails(req.id)}
                        disabled={actionLoading === `details-${req.id}`}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {detailed ? 'তথ্য রিফ্রেশ করুন' : 'প্রোভাইডারের নাম ও ফোন দেখুন'}
                      </button>

                      {['accepted', 'in_progress'].includes(req.status) && (
                        <>
                          <button
                            type="button"
                            disabled={actionLoading === `complete_job-${req.id}`}
                            onClick={() => handleLifecycleAction(req.id, 'complete_job')}
                            className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            ✓ কাজ সম্পন্ন হয়েছে
                          </button>
                          <button
                            type="button"
                            disabled={actionLoading === `cancel-${req.id}`}
                            onClick={() => handleLifecycleAction(req.id, 'cancel')}
                            className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                          >
                            বাতিল করুন
                          </button>
                        </>
                      )}
                    </div>
                  )}

                  {/* Revealed Provider Contact Info */}
                  {detailed && (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 text-xs text-slate-800">
                      {detailed.request_matches
                        ?.filter((m) => m.provider_id === req.assigned_provider_id)
                        .map((m) => (
                          <p key={m.id}>
                            <span className="font-semibold">নির্বাচিত প্রোভাইডার:</span>{' '}
                            {m.providers?.profiles?.full_name || 'Provider'} |{' '}
                            <span className="font-semibold">মোবাইল:</span>{' '}
                            {m.providers?.profiles?.phone || 'নম্বর পাওয়া যায়নি'}
                          </p>
                        ))}
                    </div>
                  )}

                  {/* Completed Job Review Form */}
                  {req.status === 'completed' && !submittedReviews[req.id] && (
                    <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/50 p-4">
                      <p className="text-xs font-bold text-slate-800">কাজটি কেমন ছিল? প্রোভাইডারকে রেটিং দিন:</p>
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={reviewState.rating}
                          onChange={(e) =>
                            setReviewInputs((prev) => ({
                              ...prev,
                              [req.id]: { ...reviewState, rating: Number(e.target.value) },
                            }))
                          }
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
                        >
                          {[5, 4, 3, 2, 1].map((star) => (
                            <option key={star} value={star}>
                              ★ {star} স্টার
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          placeholder="সংক্ষিপ্ত মন্তব্য লিখুন (ঐচ্ছিক)..."
                          value={reviewState.comment}
                          onChange={(e) =>
                            setReviewInputs((prev) => ({
                              ...prev,
                              [req.id]: { ...reviewState, comment: e.target.value },
                            }))
                          }
                          className="min-w-[200px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          disabled={actionLoading === `review-${req.id}`}
                          onClick={() => handleSubmitReview(req.id)}
                          className="rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                        >
                          রিভিউ জমা দিন
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: PROVIDER JOBS */}
      {activeTab === 'provider' && (
        <div className="space-y-4">
          {!providerId ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="text-sm font-medium text-slate-600">আপনি এখনো প্রোভাইডার হিসেবে রেজিস্ট্রেশন করেননি।</p>
              <Link
                href="/provider"
                className="mt-3 inline-block text-sm font-semibold text-emerald-600 hover:underline"
              >
                প্রোভাইডার হিসেবে যুক্ত হোন →
              </Link>
            </div>
          ) : providerRequests.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <p className="text-sm font-medium text-slate-600">আপনার এলাকায় এখনো কোনো নতুন কাজের অফার আসেনি।</p>
            </div>
          ) : (
            providerRequests.map((req) => {
              const myMatch = req.request_matches.find((m) => m.provider_id === providerId);
              const isAssignedToMe = req.assigned_provider_id === providerId;
              const qInput = quoteInputs[req.id] || { price: '', note: '' };
              const detailed = contactDetails[req.id];

              return (
                <div key={req.id} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-lg font-bold text-slate-900">{req.title}</h2>
                        {getStatusBadge(req.status)}
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {getMetaLabel(req.categories)} • {getMetaLabel(req.areas)} • {req.address_details ? `ঠিকানা: ${req.address_details}` : 'নির্বাচিত হওয়ার পর ঠিকানা দেখা যাবে'}
                      </p>
                    </div>
                    {(req.budget_min || req.budget_max) && (
                      <span className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                        বাজেট: ৳{req.budget_min || 0} - ৳{req.budget_max || '∞'}
                      </span>
                    )}
                  </div>

                  <p className="text-sm text-slate-700">{req.description}</p>

                  {/* Quotation Form for Notified Provider */}
                  {['open', 'matched'].includes(req.status) && myMatch?.status === 'notified' && (
                    <div className="space-y-3 rounded-xl bg-slate-50 p-4">
                      <p className="text-xs font-bold text-slate-700">এই কাজের জন্য আপনার দর (Quotation) পাঠান:</p>
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="number"
                          min={1}
                          placeholder="কাজের চার্জ (৳)"
                          value={qInput.price}
                          onChange={(e) =>
                            setQuoteInputs((prev) => ({
                              ...prev,
                              [req.id]: { ...qInput, price: e.target.value },
                            }))
                          }
                          className="w-40 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                        />
                        <input
                          type="text"
                          placeholder="কাস্টমারের জন্য নোট (যেমন: কখন আসতে পারবেন)"
                          value={qInput.note}
                          onChange={(e) =>
                            setQuoteInputs((prev) => ({
                              ...prev,
                              [req.id]: { ...qInput, note: e.target.value },
                            }))
                          }
                          className="min-w-[200px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                        />
                        <button
                          type="button"
                          disabled={actionLoading === `respond-${req.id}`}
                          onClick={() => handleProviderRespond(req.id, 'quote')}
                          className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          কোটেশন পাঠান
                        </button>
                        <button
                          type="button"
                          disabled={actionLoading === `respond-${req.id}`}
                          onClick={() => handleProviderRespond(req.id, 'decline')}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  )}

                  {myMatch?.status === 'quoted' && ['open', 'matched'].includes(req.status) && (
                    <p className="text-xs font-semibold text-emerald-700">
                      ✓ আপনি ৳{myMatch.quoted_price} কোটেশন পাঠিয়েছেন। কাস্টমারের অনুমোদনের জন্য অপেক্ষমাণ।
                    </p>
                  )}

                  {/* Job Execution Actions for Assigned Provider */}
                  {isAssignedToMe && (
                    <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => handleLoadContactDetails(req.id)}
                        className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        কাস্টমারের নাম ও ফোন দেখুন
                      </button>

                      {req.status === 'accepted' && (
                        <button
                          type="button"
                          disabled={actionLoading === `start_job-${req.id}`}
                          onClick={() => handleLifecycleAction(req.id, 'start_job')}
                          className="rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                        >
                          🔧 কাজ শুরু করুন (Start Job)
                        </button>
                      )}

                      {req.status === 'in_progress' && (
                        <button
                          type="button"
                          disabled={actionLoading === `complete_job-${req.id}`}
                          onClick={() => handleLifecycleAction(req.id, 'complete_job')}
                          className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          ✓ কাজ সম্পন্ন করুন
                        </button>
                      )}
                    </div>
                  )}

                  {detailed && isAssignedToMe && (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 text-xs text-slate-800">
                      <span className="font-semibold">কাস্টমার:</span> {detailed.customer?.full_name || 'Customer'} |{' '}
                      <span className="font-semibold">মোবাইল:</span> {detailed.customer?.phone || 'নম্বর দেওয়া নেই'}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}