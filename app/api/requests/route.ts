
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { matchProvidersForRequest } from '@/lib/matching';

// ==========================================
// Types
// ==========================================

type RequestMatchIdRow = {
  request_id: string;
};

type ProviderMatchRow = {
  provider_id: string;
};

// ==========================================
// GET: Fetch customer requests / provider matches
// ==========================================

export async function GET() {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { status: 'error', message: 'Unauthorized' },
        { status: 401 }
      );
    }

    // Find provider profile.
    const { data: provider, error: providerError } = await supabaseAdmin
      .from('providers')
      .select('id')
      .eq('user_id', user.id)
      .maybeSingle();

    if (providerError) {
      console.error('Provider lookup error:', providerError.message);

      return NextResponse.json(
        {
          status: 'error',
          message: 'Provider information could not be loaded.',
        },
        { status: 500 }
      );
    }

    // Nullable provider ID.
    const providerId: string | null = provider?.id ?? null;

    // Find requests matched to this provider.
    let matchedRequestIds: string[] = [];

    if (providerId !== null) {
      const { data: matches, error: matchesError } = await supabaseAdmin
        .from('request_matches')
        .select('request_id')
        .eq('provider_id', providerId);

      if (matchesError) {
        console.error('Provider matches error:', matchesError.message);

        return NextResponse.json(
          {
            status: 'error',
            message: 'Provider matches could not be loaded.',
          },
          { status: 500 }
        );
      }

      matchedRequestIds = (matches ?? []).map(
        (match: RequestMatchIdRow) => match.request_id
      );
    }

    // Build request query.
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
          notified_at,
          providers (
            id,
            experience_years,
            verification_level,
            average_rating,
            completed_count,
            profiles (
              full_name,
              avatar_url
            )
          )
        )
      `)
      .order('created_at', { ascending: false });

    // Customer sees own requests.
    // Provider sees only requests matched to them.
    if (matchedRequestIds.length > 0) {
      query = query.or(
        `customer_id.eq.${user.id},id.in.(${matchedRequestIds.join(',')})`
      );
    } else {
      query = query.eq('customer_id', user.id);
    }

    const { data: requests, error: requestError } = await query;

    if (requestError) {
      console.error('Request fetch error:', requestError.message);

      return NextResponse.json(
        {
          status: 'error',
          message: 'Requests could not be loaded.',
        },
        { status: 500 }
      );
    }

    // Apply privacy rules.
    const safeRequests = (requests ?? []).map((item) => {
      const isCustomer = item.customer_id === user.id;

      const isAssignedProvider =
        providerId !== null &&
        item.assigned_provider_id === providerId &&
        ['accepted', 'in_progress', 'completed'].includes(item.status);

      // Customer can see all offers on their own request.
      if (isCustomer) {
        return item;
      }

      // Provider can only see their own match row.
      const ownMatches = (item.request_matches ?? []).filter(
        (match: ProviderMatchRow) =>
          providerId !== null && match.provider_id === providerId
      );

      return {
        ...item,

        // Hide exact address until provider is assigned.
        address_details: isAssignedProvider
          ? item.address_details
          : null,

        // Hide other providers' offers.
        request_matches: ownMatches,
      };
    });

    return NextResponse.json({
      status: 'ok',
      count: safeRequests.length,
      requests: safeRequests,
    });
  } catch (error) {
    console.error('GET requests error:', error);

    return NextResponse.json(
      {
        status: 'error',
        message: 'Internal server error.',
      },
      { status: 500 }
    );
  }
}

// ==========================================
// POST: Create a new service request
// ==========================================

export async function POST(request: Request) {
  try {
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { status: 'error', message: 'Unauthorized' },
        { status: 401 }
      );
    }

    // Safely parse JSON.
    let body: Record<string, unknown>;

    try {
      const parsedBody: unknown = await request.json();

      if (
        !parsedBody ||
        typeof parsedBody !== 'object' ||
        Array.isArray(parsedBody)
      ) {
        return NextResponse.json(
          { status: 'error', message: 'Invalid request body.' },
          { status: 400 }
        );
      }

      body = parsedBody as Record<string, unknown>;
    } catch {
      return NextResponse.json(
        { status: 'error', message: 'Invalid JSON body.' },
        { status: 400 }
      );
    }

    const {
      category_id,
      area_id,
      title,
      description,
      address_details,
      urgency: rawUrgency = 'normal',
      scheduled_at,
      budget_min,
      budget_max,
      allow_self_match,
    } = body;

    // Required fields.
    if (
      typeof category_id !== 'string' ||
      !category_id.trim() ||
      typeof area_id !== 'string' ||
      !area_id.trim()
    ) {
      return NextResponse.json(
        {
          status: 'error',
          message: 'category_id এবং area_id আবশ্যক।',
        },
        { status: 400 }
      );
    }

    // Title validation.
    if (
      typeof title !== 'string' ||
      title.trim().length < 5 ||
      title.trim().length > 120
    ) {
      return NextResponse.json(
        {
          status: 'error',
          message: 'কাজের শিরোনাম ৫ থেকে ১২০ অক্ষরের মধ্যে হতে হবে।',
        },
        { status: 400 }
      );
    }

    // Description validation.
    if (
      typeof description !== 'string' ||
      description.trim().length < 10 ||
      description.trim().length > 2000
    ) {
      return NextResponse.json(
        {
          status: 'error',
          message: 'কাজের বিবরণ ১০ থেকে ২০০০ অক্ষরের মধ্যে হতে হবে।',
        },
        { status: 400 }
      );
    }

    // Address validation.
    if (
      typeof address_details !== 'string' ||
      address_details.trim().length < 5 ||
      address_details.trim().length > 300
    ) {
      return NextResponse.json(
        {
          status: 'error',
          message: 'সঠিক ঠিকানা ৫ থেকে ৩০০ অক্ষরের মধ্যে লিখুন।',
        },
        { status: 400 }
      );
    }

    // Urgency validation.
    const validUrgencies = ['urgent', 'normal', 'scheduled'] as const;

    if (
      typeof rawUrgency !== 'string' ||
      !validUrgencies.includes(
        rawUrgency as (typeof validUrgencies)[number]
      )
    ) {
      return NextResponse.json(
        {
          status: 'error',
          message: 'urgency অবশ্যই urgent, normal অথবা scheduled হতে হবে।',
        },
        { status: 400 }
      );
    }

    const urgency =
      rawUrgency as (typeof validUrgencies)[number];

    // Budget validation.
    const minBudget =
      budget_min === null ||
      budget_min === undefined ||
      budget_min === ''
        ? null
        : Number(budget_min);

    const maxBudget =
      budget_max === null ||
      budget_max === undefined ||
      budget_max === ''
        ? null
        : Number(budget_max);

    if (
      (minBudget !== null &&
        (!Number.isFinite(minBudget) || minBudget < 0)) ||
      (maxBudget !== null &&
        (!Number.isFinite(maxBudget) || maxBudget < 0))
    ) {
      return NextResponse.json(
        {
          status: 'error',
          message: 'বাজেট শূন্য বা তার বেশি সঠিক সংখ্যা হতে হবে।',
        },
        { status: 400 }
      );
    }

    if (
      minBudget !== null &&
      maxBudget !== null &&
      minBudget > maxBudget
    ) {
      return NextResponse.json(
        {
          status: 'error',
          message: 'সর্বনিম্ন বাজেট সর্বোচ্চ বাজেটের চেয়ে বেশি হতে পারবে না।',
        },
        { status: 400 }
      );
    }

    // Scheduled date validation.
    let normalizedScheduledAt: string | null = null;

    if (urgency === 'scheduled') {
      if (typeof scheduled_at !== 'string') {
        return NextResponse.json(
          {
            status: 'error',
            message: 'ভবিষ্যতের সঠিক তারিখ ও সময় নির্বাচন করুন।',
          },
          { status: 400 }
        );
      }

      const scheduledDate = new Date(scheduled_at);

      if (
        Number.isNaN(scheduledDate.getTime()) ||
        scheduledDate.getTime() <= Date.now()
      ) {
        return NextResponse.json(
          {
            status: 'error',
            message: 'ভবিষ্যতের সঠিক তারিখ ও সময় নির্বাচন করুন।',
          },
          { status: 400 }
        );
      }

      normalizedScheduledAt = scheduledDate.toISOString();
    }

    // Create service request.
    const { data: createdRequest, error: createError } =
      await supabaseAdmin
        .from('service_requests')
        .insert({
          customer_id: user.id,
          category_id: category_id.trim(),
          area_id: area_id.trim(),
          title: title.trim(),
          description: description.trim(),
          address_details: address_details.trim(),
          urgency,
          scheduled_at: normalizedScheduledAt,
          budget_min: minBudget,
          budget_max: maxBudget,
        })
        .select('*')
        .single();

    if (createError || !createdRequest) {
      console.error('Create request error:', createError?.message);

      return NextResponse.json(
        {
          status: 'error',
          message: createError?.message || 'রিকোয়েস্ট তৈরি করা যায়নি।',
        },
        { status: 400 }
      );
    }

    // Self-match is allowed only in development.
    const canSelfMatch =
      process.env.NODE_ENV === 'development' &&
      allow_self_match === true;

    // Match available providers.
    const matches = await matchProvidersForRequest({
      requestId: createdRequest.id,
      customerId: user.id,
      categoryId: category_id.trim(),
      areaId: area_id.trim(),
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
  } catch (error) {
    console.error('POST requests error:', error);

    return NextResponse.json(
      {
        status: 'error',
        message: 'Internal server error while creating request.',
      },
      { status: 500 }
    );
  }
}
