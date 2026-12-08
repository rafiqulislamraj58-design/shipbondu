import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { sendInAppNotification } from '@/lib/notifications';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: requestId } = await params;
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ status: 'error', message: 'Unauthorized' }, { status: 401 });
  }

  // ১. ইউজারের Provider প্রোফাইল বের করা
  const { data: provider } = await supabaseAdmin
    .from('providers')
    .select('id, profiles(full_name)')
    .eq('user_id', user.id)
    .maybeSingle();

  if (!provider) {
    return NextResponse.json({ status: 'error', message: 'Provider প্রোফাইল পাওয়া যায়নি।' }, { status: 403 });
  }

  // ২. এই রিকোয়েস্টে Provider ম্যাচ হয়েছিল কি না যাচাই
  const { data: match } = await supabaseAdmin
    .from('request_matches')
    .select('id, status')
    .eq('request_id', requestId)
    .eq('provider_id', provider.id)
    .maybeSingle();

  if (!match || match.status !== 'notified') {
    return NextResponse.json(
      { status: 'error', message: 'এই সার্ভিস রিকোয়েস্টে আপনি অনুমোদিত নন।' },
      { status: 403 }
    );
  }

  // ৩. রিকোয়েস্টটি এখনো খোলা আছে কি না যাচাই
  const { data: serviceRequest } = await supabaseAdmin
    .from('service_requests')
    .select('id, customer_id, title, status')
    .eq('id', requestId)
    .single();

  if (!serviceRequest || !['open', 'matched'].includes(serviceRequest.status)) {
    return NextResponse.json(
      { status: 'error', message: 'এই রিকোয়েস্টটি ইতিমধ্যে অন্য কাউকে দেওয়া হয়েছে বা বন্ধ হয়ে গেছে।' },
      { status: 400 }
    );
  }

  const body = await request.json();
  const { action, quoted_price, provider_note } = body;

  if (!['quote', 'decline'].includes(action)) {
    return NextResponse.json(
      { status: 'error', message: 'action অবশ্যই quote অথবা decline হতে হবে।' },
      { status: 400 }
    );
  }

  if (action === 'quote') {
    const price = Number(quoted_price);
    if (!Number.isFinite(price) || price <= 0 || price > 10000000) {
      return NextResponse.json(
        { status: 'error', message: 'সঠিক কাজের চার্জ (quoted_price) উল্লেখ করুন।' },
        { status: 400 }
      );
    }

    const { data: updatedMatch, error } = await supabaseAdmin
      .from('request_matches')
      .update({
        status: 'quoted',
        quoted_price: price,
        provider_note: typeof provider_note === 'string' ? provider_note.trim() : null,
        responded_at: new Date().toISOString(),
      })
      .eq('id', match.id)
      .eq('status', 'notified')
      .select('*')
      .single();

    if (error || !updatedMatch) {
      return NextResponse.json({ status: 'error', message: error?.message || 'এই Offer আর পরিবর্তন করা যাচ্ছে না।' }, { status: 409 });
    }

    const providerName =
      (provider.profiles as unknown as { full_name?: string })?.full_name || 'একজন প্রোভাইডার';

    await sendInAppNotification({
      userId: serviceRequest.customer_id,
      title: `💬 নতুন কোটেশন: ৳${price}`,
      body: `"${serviceRequest.title}" কাজের জন্য ${providerName} ৳${price} দর দিয়েছেন।`,
      type: 'provider_quote',
      referenceId: requestId,
    });

    return NextResponse.json({
      status: 'ok',
      message: 'আপনার কোটেশন কাস্টমারের কাছে পাঠানো হয়েছে।',
      match: updatedMatch,
    });
  }

  // action === 'decline'
  const { data: declinedMatch, error } = await supabaseAdmin
    .from('request_matches')
    .update({
      status: 'declined',
      provider_note: typeof provider_note === 'string' ? provider_note.trim() : null,
      responded_at: new Date().toISOString(),
    })
    .eq('id', match.id)
    .eq('status', 'notified')
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ status: 'error', message: error.message }, { status: 500 });
  }

  return NextResponse.json({
    status: 'ok',
    message: 'রিকোয়েস্টটি প্রত্যাখ্যান (decline) করা হয়েছে।',
    match: declinedMatch,
  });
}