import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ status: 'error', message: 'Unauthorized' }, { status: 401 });
  }

  const { data: profile, error } = await supabaseAdmin
    .from('profiles')
    .select('*, areas (*)')
    .eq('id', user.id)
    .single();

  if (error || !profile) {
    return NextResponse.json({ status: 'error', message: 'প্রোফাইল পাওয়া যায়নি।' }, { status: 404 });
  }

  return NextResponse.json({
    status: 'ok',
    email: user.email,
    profile,
  });
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ status: 'error', message: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();
  const { full_name, phone, default_area_id } = body;

  const updates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (typeof full_name === 'string') {
    const trimmedName = full_name.trim();
    if (trimmedName.length < 2) {
      return NextResponse.json(
        { status: 'error', message: 'নাম কমপক্ষে ২ অক্ষরের হতে হবে।' },
        { status: 400 }
      );
    }
    updates.full_name = trimmedName;
  }

  if (phone !== undefined) {
    if (phone === null || phone === '') {
      updates.phone = null;
    } else if (typeof phone === 'string') {
      const cleanedPhone = phone.trim();
      if (!/^01[3-9]\d{8}$/.test(cleanedPhone)) {
        return NextResponse.json(
          { status: 'error', message: 'সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।' },
          { status: 400 }
        );
      }
      updates.phone = cleanedPhone;
    }
  }

  if (default_area_id !== undefined) {
    updates.default_area_id = default_area_id || null;
  }

  const { data: updatedProfile, error } = await supabaseAdmin
    .from('profiles')
    .update(updates)
    .eq('id', user.id)
    .select('*, areas (*)')
    .single();

  if (error) {
    return NextResponse.json({ status: 'error', message: error.message }, { status: 400 });
  }

  return NextResponse.json({
    status: 'ok',
    message: 'প্রোফাইল তথ্য সফলভাবে আপডেট হয়েছে!',
    profile: updatedProfile,
  });
}