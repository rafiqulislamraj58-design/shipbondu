import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { sendInAppNotification } from '@/lib/notifications';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const providerId = searchParams.get('provider_id');

  let query = supabaseAdmin
    .from('reviews')
    .select(`
      id,
      request_id,
      provider_id,
      rating,
      comment,
      created_at,
      customer:profiles!reviews_customer_id_fkey (full_name, avatar_url)
    `)
    .order('created_at', { ascending: false })
    .limit(50);

  if (providerId) {
    query = query.eq('provider_id', providerId);
  }

  const { data: reviews, error } = await query;

  if (error) {
    return NextResponse.json({ status: 'error', message: error.message }, { status: 500 });
  }

  return NextResponse.json({
    status: 'ok',
    count: reviews?.length || 0,
    reviews,
  });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ status: 'error', message: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();
  const { request_id, rating, comment } = body;

  if (!request_id) {
    return NextResponse.json({ status: 'error', message: 'request_id আবশ্যক।' }, { status: 400 });
  }

  const numericRating = Number(rating);
  if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
    return NextResponse.json(
      { status: 'error', message: 'রেটিং অবশ্যই ১ থেকে ৫-এর মধ্যে পূর্ণসংখ্যা হতে হবে।' },
      { status: 400 }
    );
  }

  // ১. রিকোয়েস্ট যাচাই (কাস্টমার নিজেই কি না এবং কাজটি completed কি না)
  const { data: serviceRequest } = await supabaseAdmin
    .from('service_requests')
    .select('id, customer_id, assigned_provider_id, title, status')
    .eq('id', request_id)
    .single();

  if (!serviceRequest) {
    return NextResponse.json({ status: 'error', message: 'সার্ভিস রিকোয়েস্ট পাওয়া যায়নি।' }, { status: 404 });
  }

  if (serviceRequest.customer_id !== user.id) {
    return NextResponse.json(
      { status: 'error', message: 'শুধুমাত্র এই কাজের কাস্টমার রিভিউ দিতে পারবেন।' },
      { status: 403 }
    );
  }

  if (serviceRequest.status !== 'completed' || !serviceRequest.assigned_provider_id) {
    return NextResponse.json(
      { status: 'error', message: 'কাজ সম্পন্ন (completed) হওয়ার পরই কেবল রিভিউ দেওয়া যাবে।' },
      { status: 400 }
    );
  }

  // ২. আগে থেকেই রিভিউ দেওয়া হয়েছে কি না চেক
  const { data: existingReview } = await supabaseAdmin
    .from('reviews')
    .select('id')
    .eq('request_id', request_id)
    .maybeSingle();

  if (existingReview) {
    return NextResponse.json(
      { status: 'error', message: 'এই কাজের জন্য আপনি ইতিমধ্যে রিভিউ দিয়েছেন।' },
      { status: 409 }
    );
  }

  // ৩. রিভিউ সেভ করা (ট্রিগার অটোমেটিক average_rating আপডেট করবে)
  const { data: review, error: insertError } = await supabaseAdmin
    .from('reviews')
    .insert({
      request_id,
      customer_id: user.id,
      provider_id: serviceRequest.assigned_provider_id,
      rating: numericRating,
      comment: typeof comment === 'string' && comment.trim() ? comment.trim() : null,
    })
    .select('*')
    .single();

  if (insertError) {
    return NextResponse.json({ status: 'error', message: insertError.message }, { status: 400 });
  }

  // ৪. প্রোভাইডারকে নোটিফিকেশন পাঠানো
  const { data: provider } = await supabaseAdmin
    .from('providers')
    .select('user_id, average_rating')
    .eq('id', serviceRequest.assigned_provider_id)
    .single();

  if (provider?.user_id) {
    await sendInAppNotification({
      userId: provider.user_id,
      title: `⭐ নতুন ${numericRating}-স্টার রিভিউ পেয়েছেন!`,
      body: `"${serviceRequest.title}" কাজের জন্য কাস্টমার আপনাকে ${numericRating} স্টার রেটিং দিয়েছেন।`,
      type: 'new_review',
      referenceId: request_id,
    });
  }

  return NextResponse.json(
    {
      status: 'ok',
      message: 'আপনার রিভিউ সফলভাবে জমা হয়েছে!',
      review,
      provider_average_rating: provider?.average_rating ?? numericRating,
    },
    { status: 201 }
  );
}