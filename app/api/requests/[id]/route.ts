import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { sendInAppNotification } from '@/lib/notifications';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: requestId } = await params;
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ status: 'error', message: 'Unauthorized' }, { status: 401 });
  }

  const { data: serviceRequest, error } = await supabaseAdmin
    .from('service_requests')
    .select(`
      *,
      categories (*),
      areas (*),
      customer:profiles!service_requests_customer_id_fkey (id, full_name, avatar_url, phone),
      request_matches (
        id,
        provider_id,
        match_score,
        status,
        quoted_price,
        provider_note,
        notified_at,
        responded_at,
        providers (
          id,
          user_id,
          skills,
          experience_years,
          verification_level,
          average_rating,
          completed_count,
          profiles (full_name, avatar_url, phone)
        )
      )
    `)
    .eq('id', requestId)
    .single();

  if (error || !serviceRequest) {
    return NextResponse.json({ status: 'error', message: 'সার্ভিস রিকোয়েস্ট পাওয়া যায়নি।' }, { status: 404 });
  }

  // শুধুমাত্র রিকোয়েস্টের কাস্টমার বা ম্যাচ হওয়া প্রোভাইডার দেখতে পারবে
  const isCustomer = serviceRequest.customer_id === user.id;
  const isMatchedProvider = (serviceRequest.request_matches || []).some(
    (m: { providers?: { user_id?: string } }) => m.providers?.user_id === user.id
  );

  if (!isCustomer && !isMatchedProvider) {
    return NextResponse.json({ status: 'error', message: 'Forbidden' }, { status: 403 });
  }

  // প্রাইভেসি সুরক্ষা: কাজ accepted হওয়ার আগে ফোন নম্বর লুকানো থাকবে
  const revealPhones = ['accepted', 'in_progress', 'completed'].includes(serviceRequest.status);

  if (!revealPhones && serviceRequest.customer) {
    serviceRequest.customer.phone = null;
  }

  if (Array.isArray(serviceRequest.request_matches)) {
    serviceRequest.request_matches = serviceRequest.request_matches.map((m: Record<string, unknown>) => {
      const prov = m.providers as { profiles?: { phone?: string | null } } | undefined;
      if (!revealPhones && prov?.profiles) {
        prov.profiles.phone = null;
      }
      return m;
    });
  }

  return NextResponse.json({ status: 'ok', request: serviceRequest });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: requestId } = await params;
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ status: 'error', message: 'Unauthorized' }, { status: 401 });
  }

  const { data: serviceRequest } = await supabaseAdmin
    .from('service_requests')
    .select('*')
    .eq('id', requestId)
    .single();

  if (!serviceRequest) {
    return NextResponse.json({ status: 'error', message: 'সার্ভিস রিকোয়েস্ট পাওয়া যায়নি।' }, { status: 404 });
  }

  const { data: myProvider } = await supabaseAdmin
    .from('providers')
    .select('id, user_id, completed_count')
    .eq('user_id', user.id)
    .maybeSingle();

  const isCustomer = serviceRequest.customer_id === user.id;
  const isAssignedProvider =
    Boolean(myProvider) && serviceRequest.assigned_provider_id === myProvider?.id;

  const body = await request.json();
  const { action, match_id } = body;

  // ১. CUSTOMER: প্রোভাইডার ও কোটেশন চূড়ান্ত করা
  if (action === 'accept_provider') {
    if (!isCustomer) {
      return NextResponse.json({ status: 'error', message: 'শুধুমাত্র কাস্টমার প্রোভাইডার নির্বাচন করতে পারবেন।' }, { status: 403 });
    }
    if (!['open', 'matched'].includes(serviceRequest.status)) {
      return NextResponse.json({ status: 'error', message: 'এই রিকোয়েস্টে ইতিমধ্যে প্রোভাইডার নির্ধারিত আছে।' }, { status: 400 });
    }
    if (!match_id) {
      return NextResponse.json({ status: 'error', message: 'match_id আবশ্যক।' }, { status: 400 });
    }

    const { data: selectedMatch } = await supabaseAdmin
      .from('request_matches')
      .select('id, provider_id, quoted_price, status, providers(user_id)')
      .eq('id', match_id)
      .eq('request_id', requestId)
      .single();

    if (!selectedMatch || !['quoted', 'notified'].includes(selectedMatch.status)) {
      return NextResponse.json({ status: 'error', message: 'বৈধ কোটেশন বা ম্যাচ পাওয়া যায়নি।' }, { status: 400 });
    }

    const agreedPrice = selectedMatch.quoted_price || serviceRequest.budget_max || null;

    await supabaseAdmin
      .from('service_requests')
      .update({
        status: 'accepted',
        assigned_provider_id: selectedMatch.provider_id,
        agreed_price: agreedPrice,
        updated_at: new Date().toISOString(),
      })
      .eq('id', requestId);

    await supabaseAdmin
      .from('request_matches')
      .update({ status: 'accepted', responded_at: new Date().toISOString() })
      .eq('id', selectedMatch.id);

    await supabaseAdmin
      .from('request_matches')
      .update({ status: 'expired' })
      .eq('request_id', requestId)
      .neq('id', selectedMatch.id);

    const providerUserId = (selectedMatch.providers as unknown as { user_id?: string })?.user_id;
    if (providerUserId) {
      await sendInAppNotification({
        userId: providerUserId,
        title: '🎉 কাজটি আপনাকে দেওয়া হয়েছে!',
        body: `"${serviceRequest.title}" কাজের জন্য কাস্টমার আপনাকে নির্বাচন করেছেন।`,
        type: 'job_accepted',
        referenceId: requestId,
      });
    }

    return NextResponse.json({
      status: 'ok',
      message: 'প্রোভাইডার চূড়ান্ত করা হয়েছে। এখন সরাসরি যোগাযোগ করতে পারবেন।',
      request_status: 'accepted',
      agreed_price: agreedPrice,
    });
  }

  // ২. PROVIDER: কাজ শুরু করা
  if (action === 'start_job') {
    if (!isAssignedProvider) {
      return NextResponse.json({ status: 'error', message: 'শুধুমাত্র নির্ধারিত প্রোভাইডার কাজ শুরু করতে পারবেন।' }, { status: 403 });
    }
    if (serviceRequest.status !== 'accepted') {
      return NextResponse.json({ status: 'error', message: 'কাজ শুরু করার আগে accepted অবস্থায় থাকতে হবে।' }, { status: 400 });
    }

    await supabaseAdmin
      .from('service_requests')
      .update({ status: 'in_progress', updated_at: new Date().toISOString() })
      .eq('id', requestId);

    await supabaseAdmin
      .from('providers')
      .update({ availability: 'busy' })
      .eq('id', myProvider!.id);

    await sendInAppNotification({
      userId: serviceRequest.customer_id,
      title: '🔧 কাজ শুরু হয়েছে',
      body: `"${serviceRequest.title}" কাজটি প্রোভাইডার শুরু করেছেন।`,
      type: 'job_started',
      referenceId: requestId,
    });

    return NextResponse.json({
      status: 'ok',
      message: 'কাজ শুরু (in_progress) হিসেবে চিহ্নিত হয়েছে।',
      request_status: 'in_progress',
    });
  }

  // ৩. CUSTOMER বা PROVIDER: কাজ সম্পন্ন করা
  if (action === 'complete_job') {
    if (!isCustomer && !isAssignedProvider) {
      return NextResponse.json({ status: 'error', message: 'Forbidden' }, { status: 403 });
    }
    if (!['accepted', 'in_progress'].includes(serviceRequest.status)) {
      return NextResponse.json({ status: 'error', message: 'শুধুমাত্র চলমান কাজ সম্পন্ন করা যাবে।' }, { status: 400 });
    }

    await supabaseAdmin
      .from('service_requests')
      .update({ status: 'completed', updated_at: new Date().toISOString() })
      .eq('id', requestId);

    if (serviceRequest.assigned_provider_id) {
      const { data: assignedProv } = await supabaseAdmin
        .from('providers')
        .select('id, user_id, completed_count')
        .eq('id', serviceRequest.assigned_provider_id)
        .single();

      if (assignedProv) {
        await supabaseAdmin
          .from('providers')
          .update({
            completed_count: (assignedProv.completed_count || 0) + 1,
            availability: 'available',
          })
          .eq('id', assignedProv.id);

        if (isCustomer) {
          await sendInAppNotification({
            userId: assignedProv.user_id,
            title: '✅ কাজ সম্পন্ন হয়েছে!',
            body: `কাস্টমার "${serviceRequest.title}" কাজটি সম্পন্ন হিসেবে নিশ্চিত করেছেন।`,
            type: 'job_completed',
            referenceId: requestId,
          });
        } else {
          await sendInAppNotification({
            userId: serviceRequest.customer_id,
            title: '✅ কাজ সম্পন্ন হয়েছে!',
            body: `"${serviceRequest.title}" কাজটি সম্পন্ন হয়েছে। অনুগ্রহ করে প্রোভাইডারকে রিভিউ দিন।`,
            type: 'job_completed',
            referenceId: requestId,
          });
        }
      }
    }

    return NextResponse.json({
      status: 'ok',
      message: 'কাজটি সফলভাবে সম্পন্ন (completed) হয়েছে!',
      request_status: 'completed',
    });
  }

  // ৪. CANCEL: কাজ বাতিল করা
  if (action === 'cancel') {
    if (!isCustomer && !isAssignedProvider) {
      return NextResponse.json({ status: 'error', message: 'Forbidden' }, { status: 403 });
    }
    if (['completed', 'cancelled'].includes(serviceRequest.status)) {
      return NextResponse.json({ status: 'error', message: 'এই রিকোয়েস্টটি আর বাতিল করা যাবে না।' }, { status: 400 });
    }

    await supabaseAdmin
      .from('service_requests')
      .update({ status: 'cancelled', updated_at: new Date().toISOString() })
      .eq('id', requestId);

    if (serviceRequest.assigned_provider_id) {
      await supabaseAdmin
        .from('providers')
        .update({ availability: 'available' })
        .eq('id', serviceRequest.assigned_provider_id);
    }

    return NextResponse.json({
      status: 'ok',
      message: 'সার্ভিস রিকোয়েস্টটি বাতিল করা হয়েছে।',
      request_status: 'cancelled',
    });
  }

  return NextResponse.json(
    { status: 'error', message: 'বৈধ action দিন: accept_provider, start_job, complete_job অথবা cancel' },
    { status: 400 }
  );
}