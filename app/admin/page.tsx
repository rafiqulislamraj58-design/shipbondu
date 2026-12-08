'use client';

import { useCallback, useEffect, useState } from 'react';

interface VerificationItem {
  id: string;
  verification_type: 'phone' | 'identity' | 'skill';
  private_document_path: string | null;
  signed_document_url: string | null;
  status: 'pending' | 'approved' | 'rejected';
  rejection_reason: string | null;
  created_at: string;
  providers: {
    id: string;
    user_id: string;
    skills: string[];
    verification_level: number;
    verification_status: string;
    profiles: {
      full_name: string | null;
      phone: string | null;
    } | null;
  } | null;
}

export default function AdminVerificationPage() {
  const [verifications, setVerifications] = useState<VerificationItem[]>([]);
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending');
  const [loading, setLoading] = useState(true);
  const [accessError, setAccessError] = useState<string | null>(null);

  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadVerifications = useCallback(async () => {
    setLoading(true);
    setAccessError(null);
    try {
      const res = await fetch('/api/admin/verifications');
      const data = await res.json();

      if (!res.ok || data.status !== 'ok') {
        setAccessError(data.message || 'Admin প্যানেল দেখার অনুমতি নেই।');
        setLoading(false);
        return;
      }

      setVerifications(data.verifications || []);
    } catch {
      setAccessError('সার্ভার থেকে তথ্য লোড করা যায়নি।');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadVerifications();
  }, [loadVerifications]);

  async function handleDecision(verificationId: string, decision: 'approved' | 'rejected') {
    if (decision === 'rejected' && !rejectReason.trim()) {
      setFeedback({ type: 'err', text: 'Reject করার আগে কারণ (Reason) লিখুন।' });
      return;
    }

    setActionLoading(verificationId);
    setFeedback(null);
    try {
      const res = await fetch('/api/admin/verifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          verification_id: verificationId,
          decision,
          ...(decision === 'rejected' ? { rejection_reason: rejectReason.trim() } : {}),
        }),
      });

      const data = await res.json();
      if (res.ok && data.status === 'ok') {
        setFeedback({ type: 'ok', text: data.message });
        setRejectingId(null);
        setRejectReason('');
        await loadVerifications();
      } else {
        setFeedback({ type: 'err', text: data.message || 'অ্যাকশন সম্পন্ন করা যায়নি।' });
      }
    } finally {
      setActionLoading(null);
    }
  }

  const filteredItems = verifications.filter((item) =>
    filter === 'all' ? true : item.status === filter
  );

  const pendingCount = verifications.filter((v) => v.status === 'pending').length;

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-64 animate-pulse rounded-xl bg-slate-200" />
        <div className="h-44 animate-pulse rounded-2xl bg-white p-6" />
      </div>
    );
  }

  if (accessError) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center">
        <p className="text-base font-semibold text-rose-800">{accessError}</p>
        <p className="mt-1 text-xs text-rose-600">
          শুধুমাত্র Admin রোলযুক্ত অ্যাকাউন্ট দিয়েই এই পেজ অ্যাক্সেস করা যাবে।
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Admin ভেরিফিকেশন প্যানেল</h1>
          <p className="mt-1 text-sm text-slate-600">
            প্রোভাইডারদের জমা দেওয়া ফোন, NID এবং স্কিল ডকুমেন্ট যাচাই করে অনুমোদন দিন।
          </p>
        </div>
        <button
          type="button"
          onClick={loadVerifications}
          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          ↻ রিফ্রেশ করুন
        </button>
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

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {(
          [
            { key: 'pending', label: `অপেক্ষমাণ (${pendingCount})` },
            { key: 'approved', label: 'অনুমোদিত (Approved)' },
            { key: 'rejected', label: 'বাতিল (Rejected)' },
            { key: 'all', label: `সকল (${verifications.length})` },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              filter === tab.key
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-600 hover:bg-slate-100'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Verification Queue List */}
      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <p className="text-sm font-medium text-slate-600">এই ক্যাটাগরিতে কোনো ভেরিফিকেশন রিকোয়েস্ট নেই।</p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredItems.map((item) => {
            const providerName = item.providers?.profiles?.full_name || 'অজানা প্রোভাইডার';
            const providerPhone = item.providers?.profiles?.phone || 'নম্বর নেই';
            const isBusy = actionLoading === item.id;

            return (
              <div
                key={item.id}
                className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold text-slate-900">{providerName}</h2>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold uppercase text-slate-700">
                        {item.verification_type}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase ${
                          item.status === 'approved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : item.status === 'rejected'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600">
                      মোবাইল: <span className="font-medium">{providerPhone}</span> • বর্তমান লেভেল:{' '}
                      <span className="font-medium">Level {item.providers?.verification_level ?? 0}</span> • Skills:{' '}
                      {(item.providers?.skills || []).join(', ') || 'নেই'}
                    </p>
                  </div>

                  {/* Signed Document Link */}
                  {item.signed_document_url ? (
                    <a
                      href={item.signed_document_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-100"
                    >
                      📄 ডকুমেন্ট দেখুন (৫ মিনিট মেয়াদ)
                    </a>
                  ) : (
                    <span className="text-xs text-slate-400">কোনো ফাইল সংযুক্ত নেই</span>
                  )}
                </div>

                {item.rejection_reason && (
                  <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    <strong>Reject করার কারণ:</strong> {item.rejection_reason}
                  </p>
                )}

                {/* Pending Actions */}
                {item.status === 'pending' && (
                  <div className="space-y-3 border-t border-slate-100 pt-3">
                    {rejectingId === item.id ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          placeholder="Reject করার সুনির্দিষ্ট কারণ লিখুন (যেমন: অস্পষ্ট NID ছবি)..."
                          value={rejectReason}
                          onChange={(e) => setRejectReason(e.target.value)}
                          className="min-w-[240px] flex-1 rounded-lg border border-rose-300 px-3 py-2 text-xs focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDecision(item.id, 'rejected')}
                          className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                        >
                          Confirm Reject
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setRejectingId(null);
                            setRejectReason('');
                          }}
                          className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
                        >
                          বাতিল
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDecision(item.id, 'approved')}
                          className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          ✓ Approve করুন
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setRejectingId(item.id);
                            setRejectReason('');
                          }}
                          className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                        >
                          ✕ Reject করুন
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}