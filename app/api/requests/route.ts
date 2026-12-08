import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { matchProvidersForRequest } from '@/lib/matching';

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ status: 'error', message: 'Unauthorized' }, { status: 401 });
  }

  // ইউজার যদি Provider হয়ে থাকেন, তবে তার ম্যাচ হওয়া request_id গুলো বের করা
  const { data: provider } = await supabaseAdmin
    .from('providers')
    .select('id')
    .eq('user_id', user.id)
    .maybeSingle();

  let matchedRequestIds: string[] = [];
  if (provider) {
    const { data: matches } = await supabaseAdmin
      .from('request_matches')
      .select('request_id')
      .eq('provider_id', provider.id);

    matchedRequestIds = (matches || []).map((m) => m.request_id);
  }

  let query = supabaseAdmin
    .from('service_requests')
    .select(`
      *,
      categories (*),
      areas (*),
      request_matches (
        id,
        provider_id,
        match_score,
        status,
        quoted_price,
        provider_note,
        notified_at
      )
    `)
    .order('created_at', { ascending: false });

  if (matchedRequestIds.length > 0) {
    query = query.or(`customer_id.eq.${user.id},id.in.(${matchedRequestIds.join(',')})`);
  } else {
    query = query.eq('customer_id', user.id);
  }

  const { data: requests, error } = await query;

  if (error) {
    return NextResponse.json({ status: 'error', message: error.message }, { status: 500 });
  }

  return NextResponse.json({
    status: 'ok',
    count: requests?.length || 0,
    requests,
  });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ status: 'error', message: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();
  const {
    category_id,
    area_id,
    title,
    description,
    address_details,
    urgency = 'normal',
    scheduled_at = null,
    budget_min = null,
    budget_max = null,
    allow_self_match = false,
  } = body;

  if (!category_id || !area_id) {
    return NextResponse.json(
      { status: 'error', message: 'category_id এবং area_id আবশ্যক।' },
      { status: 400 }
    );
  }

  if (typeof title !== 'string' || title.trim().length < 5) {
    return NextResponse.json(
      { status: 'error', message: 'কাজের শিরোনাম (title) কমপক্ষে ৫ অক্ষরের হতে হবে।' },
      { status: 400 }
    );
  }

  if (typeof description !== 'string' || description.trim().length < 10) {
    return NextResponse.json(
      { status: 'error', message: 'কাজের বিস্তারিত বিবরণ (description) কমপক্ষে ১০ অক্ষরের হতে হবে।' },
      { status: 400 }
    );
  }

  if (typeof address_details !== 'string' || address_details.trim().length < 5) {
    return NextResponse.json(
      { status: 'error', message: 'সঠিক ঠিকানা (address_details) লিখুন।' },
      { status: 400 }
    );
  }

  if (!['urgent', 'normal', 'scheduled'].includes(urgency)) {
    return NextResponse.json(
      { status: 'error', message: 'urgency অবশ্যই urgent, normal অথবা scheduled হতে হবে।' },
      { status: 400 }
    );
  }

  if (budget_min !== null && budget_max !== null && Number(budget_min) > Number(budget_max)) {
    return NextResponse.json(
      { status: 'error', message: 'budget_min কখনো budget_max-এর চেয়ে বড় হতে পারবে না।' },
      { status: 400 }
    );
  }

  const { data: createdRequest, error: createError } = await supabaseAdmin
    .from('service_requests')
    .insert({
      customer_id: user.id,
      category_id,
      area_id,
      title: title.trim(),
      description: description.trim(),
      address_details: address_details.trim(),
      urgency,
      scheduled_at,
      budget_min,
      budget_max,
    })
    .select('*')
    .single();

  if (createError || !createdRequest) {
    return NextResponse.json(
      { status: 'error', message: createError?.message || 'রিকোয়েস্ট তৈরি করা যায়নি।' },
      { status: 400 }
    );
  }

  const canSelfMatch = process.env.NODE_ENV === 'development' && Boolean(allow_self_match);

  const matches = await matchProvidersForRequest({
    requestId: createdRequest.id,
    customerId: user.id,
    categoryId: category_id,
    areaId: area_id,
    title: createdRequest.title,
    urgency: createdRequest.urgency,
    allowSelfMatch: canSelfMatch,
  });

  return NextResponse.json(
    {
      status: 'ok',
      message:
        matches.length > 0
          ? `সার্ভিস রিকোয়েস্ট তৈরি হয়েছে এবং ${matches.length} জন প্রোভাইডারকে নোটিফিকেশন পাঠানো হয়েছে।`
          : 'সার্ভিস রিকোয়েস্ট তৈরি হয়েছে, তবে এই মুহূর্তে এই এলাকায় কোনো available প্রোভাইডার পাওয়া যায়নি।',
      request: {
        ...createdRequest,
        status: matches.length > 0 ? 'matched' : 'open',
      },
      matched_count: matches.length,
      matches,
    },
    { status: 201 }
  );
}