import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ status: 'error', message: 'Unauthorized' }, { status: 401 });
  }

  const { data: provider } = await supabase
    .from('providers')
    .select('id, verification_level, verification_status')
    .eq('user_id', user.id)
    .maybeSingle();

  if (!provider) {
    return NextResponse.json({ status: 'error', message: 'Provider প্রোফাইল পাওয়া যায়নি।' }, { status: 404 });
  }

  const { data: verifications, error } = await supabase
    .from('verifications')
    .select('id, verification_type, status, rejection_reason, reviewed_at, created_at')
    .eq('provider_id', provider.id)
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ status: 'error', message: error.message }, { status: 500 });
  }

  return NextResponse.json({
    status: 'ok',
    verification_level: provider.verification_level,
    verification_status: provider.verification_status,
    verifications,
  });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ status: 'error', message: 'Unauthorized' }, { status: 401 });
  }

  const { data: provider } = await supabase
    .from('providers')
    .select('id')
    .eq('user_id', user.id)
    .maybeSingle();

  if (!provider) {
    return NextResponse.json({ status: 'error', message: 'আগে Provider প্রোফাইল তৈরি করুন।' }, { status: 404 });
  }

  const formData = await request.formData();
  const verificationType = formData.get('verification_type');
  const file = formData.get('document');

  if (typeof verificationType !== 'string' || !['phone', 'identity', 'skill'].includes(verificationType)) {
    return NextResponse.json(
      { status: 'error', message: 'verification_type অবশ্যই phone, identity অথবা skill হতে হবে।' },
      { status: 400 }
    );
  }

  // একই টাইপের pending রিকোয়েস্ট আছে কি না চেক
  const { data: existingPending } = await supabase
    .from('verifications')
    .select('id')
    .eq('provider_id', provider.id)
    .eq('verification_type', verificationType)
    .eq('status', 'pending')
    .maybeSingle();

  if (existingPending) {
    return NextResponse.json(
      { status: 'error', message: 'এই ক্যাটাগরিতে একটি ভেরিফিকেশন রিকোয়েস্ট ইতিমধ্যে অপেক্ষমাণ আছে।' },
      { status: 409 }
    );
  }

  let privateDocumentPath: string | null = null;

  if (file instanceof File && file.size > 0) {
    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      return NextResponse.json(
        { status: 'error', message: 'শুধুমাত্র JPG, PNG, WEBP অথবা PDF ফাইল আপলোড করা যাবে।' },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { status: 'error', message: 'ফাইলের সাইজ সর্বোচ্চ 5MB হতে পারবে।' },
        { status: 400 }
      );
    }

    const ext = file.name.split('.').pop() || 'bin';
    const filePath = `${user.id}/${verificationType}_${Date.now()}.${ext}`;
    const arrayBuffer = await file.arrayBuffer();

    const { error: uploadError } = await supabaseAdmin.storage
      .from('verification-docs')
      .upload(filePath, arrayBuffer, {
        contentType: file.type,
        upsert: false,
      });

    if (uploadError) {
      return NextResponse.json(
        { status: 'error', message: `ফাইল আপলোড ব্যর্থ: ${uploadError.message}` },
        { status: 500 }
      );
    }

    privateDocumentPath = filePath;
  } else if (verificationType !== 'phone') {
    return NextResponse.json(
      { status: 'error', message: 'Identity বা Skill ভেরিফিকেশনের জন্য ডকুমেন্ট আপলোড বাধ্যতামূলক।' },
      { status: 400 }
    );
  }

  const { data: verification, error } = await supabase
    .from('verifications')
    .insert({
      provider_id: provider.id,
      verification_type: verificationType,
      private_document_path: privateDocumentPath,
    })
    .select('id, verification_type, status, created_at')
    .single();

  if (error) {
    return NextResponse.json({ status: 'error', message: error.message }, { status: 400 });
  }

  return NextResponse.json(
    {
      status: 'ok',
      message: 'ভেরিফিকেশন রিকোয়েস্ট জমা হয়েছে। Admin যাচাই করে অনুমোদন দেবেন।',
      verification,
    },
    { status: 201 }
  );
}