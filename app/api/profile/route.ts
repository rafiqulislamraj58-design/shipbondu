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

  const { data: profile, error } = await supabase
    .from('profiles')
    .select('*, areas(id, name_bn, name_en)')
    .eq('id', user.id)
    .single();

  if (error) {
    return NextResponse.json({ status: 'error', message: error.message }, { status: 500 });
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
    return NextResponse.json(
      { status: 'error', message: 'Unauthorized. আগে লগইন করুন।' },
      { status: 401 }
    );
  }

  const body = await request.json();
  const updates: Record<string, unknown> = {};

  if (typeof body.full_name === 'string' && body.full_name.trim().length > 0) {
    updates.full_name = body.full_name.trim();
  }

  if (typeof body.phone === 'string') {
    const cleanPhone = body.phone.trim();
    if (cleanPhone && !/^01[3-9]\d{8}$/.test(cleanPhone)) {
      return NextResponse.json(
        { status: 'error', message: 'সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)' },
        { status: 400 }
      );
    }
    updates.phone = cleanPhone || null;
  }

  if (body.default_area_id !== undefined) {
    updates.default_area_id = body.default_area_id || null;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json(
      { status: 'error', message: 'আপডেট করার মতো কোনো বৈধ তথ্য পাওয়া যায়নি' },
      { status: 400 }
    );
  }

  const { data: profile, error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', user.id)
    .select('*, areas(id, name_bn, name_en)')
    .single();

  if (error) {
    return NextResponse.json({ status: 'error', message: error.message }, { status: 400 });
  }

  return NextResponse.json({
    status: 'ok',
    message: 'প্রোফাইল আপডেট হয়েছে',
    profile,
  });
}