import { supabaseAdmin } from '@/lib/supabase/admin';
import { sendInAppNotification } from '@/lib/notifications';

interface MatchInput {
  requestId: string;
  customerId: string;
  categoryId: string;
  areaId: string;
  title: string;
  urgency: string;
  allowSelfMatch?: boolean; // লোকাল ডেভেলপমেন্টে নিজের অ্যাকাউন্ট দিয়ে টেস্ট করার জন্য
}

interface CandidateProvider {
  id: string;
  user_id: string;
  verification_level: number;
  average_rating: number;
  completion_rate: number;
  response_rate: number;
  experience_years: number;
}

function calculateMatchScore(provider: CandidateProvider): number {
  const verificationScore = (Number(provider.verification_level || 0) / 3) * 30; // সর্বোচ্চ 30
  const ratingScore = (Number(provider.average_rating || 0) / 5) * 25; // সর্বোচ্চ 25
  const completionScore = (Number(provider.completion_rate || 0) / 100) * 20; // সর্বোচ্চ 20
  const responseScore = (Number(provider.response_rate || 0) / 100) * 15; // সর্বোচ্চ 15
  const experienceScore = (Math.min(Number(provider.experience_years || 0), 10) / 10) * 10; // সর্বোচ্চ 10

  const total = verificationScore + ratingScore + completionScore + responseScore + experienceScore;
  return Number(total.toFixed(2));
}

export async function matchProvidersForRequest({
  requestId,
  customerId,
  categoryId,
  areaId,
  title,
  urgency,
  allowSelfMatch = false,
}: MatchInput) {
  let query = supabaseAdmin
    .from('providers')
    .select('id, user_id, verification_level, average_rating, completion_rate, response_rate, experience_years, profiles!inner(phone_verified)')
    .eq('verification_status', 'approved')
    .eq('profiles.phone_verified', true)
    .eq('availability', 'available')
    .contains('categories', [categoryId])
    .contains('service_area_ids', [areaId]);

  if (!allowSelfMatch) {
    query = query.neq('user_id', customerId);
  }

  const { data: candidates, error } = await query;

  if (error || !candidates || candidates.length === 0) {
    return [];
  }

  // স্কোর অনুযায়ী র‍্যাংক করে সেরা ৫ জন Provider নির্বাচন
  const ranked = candidates
    .map((provider) => ({
      ...provider,
      match_score: calculateMatchScore(provider),
    }))
    .sort((a, b) => b.match_score - a.match_score)
    .slice(0, 5);

  const matchRows = ranked.map((p) => ({
    request_id: requestId,
    provider_id: p.id,
    match_score: p.match_score,
    status: 'notified',
  }));

  const { data: insertedMatches, error: insertError } = await supabaseAdmin
    .from('request_matches')
    .insert(matchRows)
    .select('id, provider_id, match_score, status, notified_at');

  if (insertError) {
    console.error('Match insert error:', insertError.message);
    return [];
  }

  // রিকোয়েস্টের স্ট্যাটাস 'matched' করা
  await supabaseAdmin
    .from('service_requests')
    .update({ status: 'matched', updated_at: new Date().toISOString() })
    .eq('id', requestId);

  // ম্যাচ হওয়া প্রতিটি Provider-কে In-App নোটিফিকেশন পাঠানো
  const urgencyBadge = urgency === 'urgent' ? '🚨 জরুরি কাজ' : '🛠 নতুন কাজের রিকোয়েস্ট';

  await Promise.all(
    ranked.map((provider) =>
      sendInAppNotification({
        userId: provider.user_id,
        title: `${urgencyBadge}: ${title}`,
        body: `আপনার এলাকায় একটি নতুন সার্ভিস রিকোয়েস্ট এসেছে। দ্রুত কোটেশন দিন বা একসেপ্ট করুন।`,
        type: 'service_request_match',
        referenceId: requestId,
      })
    )
  );

  return insertedMatches || [];
}