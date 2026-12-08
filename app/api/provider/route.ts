import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { status: 'error', message: 'Unauthorized. আগে লগইন করুন।' },
      { status: 401 }
    );
  }

  const { data: provider, error } = await supabase
    .from('providers')
    .select('*')
    .eq('user_id', user.id)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ status: 'error', message: error.message }, { status: 500 });
  }

  return NextResponse.json({
    status: 'ok',
    is_provider: Boolean(provider),
    provider,
  });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { status: 'error', message: 'Unauthorized. আগে লগইন করুন।' },
      { status: 401 }
    );
  }

  // আগে থেকেই Provider অ্যাকাউন্ট আছে কি না চেক
  const { data: existing } = await supabase
    .from('providers')
    .select('id')
    .eq('user_id', user.id)
    .maybeSingle();

  if (existing) {
    return NextResponse.json(
      { status: 'error', message: 'আপনার Provider প্রোফাইল ইতিমধ্যে তৈরি করা আছে।' },
      { status: 409 }
    );
  }

  const body = await request.json();
  const { phone, bio, skills, experience_years, categories, service_area_ids } = body;

  // ফোন নম্বর ভ্যালিডেশন ও প্রোফাইলে সেভ
  if (typeof phone === 'string' && phone.trim()) {
    const cleanPhone = phone.trim();
    if (!/^01[3-9]\d{8}$/.test(cleanPhone)) {
      return NextResponse.json(
        { status: 'error', message: 'সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)' },
        { status: 400 }
      );
    }
  } else {
    const { data: profile } = await supabase
      .from('profiles')
      .select('phone')
      .eq('id', user.id)
      .single();

    if (!profile?.phone) {
      return NextResponse.json(
        { status: 'error', message: 'Provider হওয়ার জন্য মোবাইল নম্বর বাধ্যতামূলক।' },
        { status: 400 }
      );
    }
  }

  if (!Array.isArray(skills) || skills.length === 0) {
    return NextResponse.json(
      { status: 'error', message: 'কমপক্ষে একটি skill নির্বাচন করুন।' },
      { status: 400 }
    );
  }

  if (!Array.isArray(categories) || categories.length === 0) {
    return NextResponse.json(
      { status: 'error', message: 'কমপক্ষে একটি category নির্বাচন করুন।' },
      { status: 400 }
    );
  }

  if (!Array.isArray(service_area_ids) || service_area_ids.length === 0) {
    return NextResponse.json(
      { status: 'error', message: 'কমপক্ষে একটি service area নির্বাচন করুন।' },
      { status: 400 }
    );
  }
  if (skills.length > 20 || categories.length > 10 || service_area_ids.length > 20) {
    return NextResponse.json(
      { status: 'error', message: 'দক্ষতা, ক্যাটাগরি বা এলাকার তালিকা অনুমোদিত সীমার বেশি।' },
      { status: 400 }
    );
  }
  if (
    experience_years !== undefined &&
    (typeof experience_years !== 'number' || !Number.isInteger(experience_years) || experience_years < 0 || experience_years > 60)
  ) {
    return NextResponse.json(
      { status: 'error', message: 'অভিজ্ঞতার বছর ০ থেকে ৬০-এর মধ্যে পূর্ণসংখ্যা হতে হবে।' },
      { status: 400 }
    );
  }

  if (typeof phone === 'string' && phone.trim()) {
    const { error: phoneUpdateError } = await supabase
      .from('profiles')
      .update({ phone: phone.trim() })
      .eq('id', user.id);
    if (phoneUpdateError) {
      return NextResponse.json({ status: 'error', message: 'মোবাইল নম্বর সংরক্ষণ করা যায়নি।' }, { status: 500 });
    }
  }

  const { data: provider, error } = await supabase
    .from('providers')
    .insert({
      user_id: user.id,
      bio: typeof bio === 'string' ? bio.trim() : null,
      skills,
      experience_years: typeof experience_years === 'number' && experience_years >= 0 ? experience_years : 0,
      categories,
      service_area_ids,
    })
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ status: 'error', message: error.message }, { status: 400 });
  }

  return NextResponse.json(
    {
      status: 'ok',
      message: 'Provider onboarding সম্পন্ন হয়েছে। Admin অনুমোদনের জন্য অপেক্ষমাণ।',
      provider,
    },
    { status: 201 }
  );
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json(
      { status: 'error', message: 'Unauthorized. আগে লগইন করুন।' },
      { status: 401 }
    );
  }

  const { data: currentProvider } = await supabase
    .from('providers')
    .select('id, verification_status')
    .eq('user_id', user.id)
    .maybeSingle();

  if (!currentProvider) {
    return NextResponse.json(
      { status: 'error', message: 'Provider প্রোফাইল পাওয়া যায়নি।' },
      { status: 404 }
    );
  }

  const body = await request.json();
  const updates: Record<string, unknown> = {};

  if (typeof body.bio === 'string') updates.bio = body.bio.trim();
  if (Array.isArray(body.skills) && body.skills.length > 0) updates.skills = body.skills;
  if (typeof body.experience_years === 'number' && body.experience_years >= 0) {
    updates.experience_years = body.experience_years;
  }
  if (Array.isArray(body.categories) && body.categories.length > 0) {
    updates.categories = body.categories;
  }
  if (Array.isArray(body.service_area_ids) && body.service_area_ids.length > 0) {
    updates.service_area_ids = body.service_area_ids;
  }

  if (body.availability !== undefined) {
    if (!['available', 'busy', 'offline'].includes(body.availability)) {
      return NextResponse.json(
        { status: 'error', message: 'Availability অবশ্যই available, busy অথবা offline হতে হবে।' },
        { status: 400 }
      );
    }
    if (body.availability === 'available' && currentProvider.verification_status !== 'approved') {
      return NextResponse.json(
        { status: 'error', message: 'Admin অনুমোদনের আগে Availability "available" করা যাবে না।' },
        { status: 403 }
      );
    }
    updates.availability = body.availability;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json(
      { status: 'error', message: 'আপডেট করার মতো কোনো তথ্য পাওয়া যায়নি।' },
      { status: 400 }
    );
  }

  const { data: provider, error } = await supabase
    .from('providers')
    .update(updates)
    .eq('user_id', user.id)
    .select('*')
    .single();

  if (error) {
    return NextResponse.json({ status: 'error', message: error.message }, { status: 400 });
  }

  return NextResponse.json({
    status: 'ok',
    message: 'Provider তথ্য আপডেট হয়েছে।',
    provider,
  });
}