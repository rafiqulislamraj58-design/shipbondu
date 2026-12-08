import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';

async function verifyAdmin() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return { user: null, error: 'Unauthorized: আগে লগইন করুন।', status: 401 };
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, is_admin')
    .eq('id', user.id)
    .single();

  if (profileError) {
    return { user: null, error: `Profile error: ${profileError.message}`, status: 500 };
  }

  if (!profile?.is_admin) {
    return {
      user: null,
      error: `Forbidden: এই অ্যাকাউন্টে (is_admin=${profile?.is_admin}) Admin পারমিশন নেই।`,
      status: 403,
    };
  }

  return { user, error: null, status: 200 };
}

export async function GET() {
  const { user, error, status } = await verifyAdmin();
  if (!user) {
    return NextResponse.json({ status: 'error', message: error }, { status });
  }

  const { data: verifications, error: fetchError } = await supabaseAdmin
    .from('verifications')
    .select(`
      id,
      verification_type,
      private_document_path,
      status,
      rejection_reason,
      created_at,
      providers (
        id,
        user_id,
        skills,
        verification_level,
        verification_status,
        profiles (full_name, phone)
      )
    `)
    .order('created_at', { ascending: false });

  if (fetchError) {
    return NextResponse.json({ status: 'error', message: fetchError.message }, { status: 500 });
  }

  const enriched = await Promise.all(
    (verifications || []).map(async (item) => {
      let signed_document_url: string | null = null;
      if (item.private_document_path) {
        const { data: signed } = await supabaseAdmin.storage
          .from('verification-docs')
          .createSignedUrl(item.private_document_path, 300);
        signed_document_url = signed?.signedUrl || null;
      }
      return { ...item, signed_document_url };
    })
  );

  return NextResponse.json({ status: 'ok', verifications: enriched });
}

export async function PATCH(request: Request) {
  const { user: admin, error, status } = await verifyAdmin();
  if (!admin) {
    return NextResponse.json({ status: 'error', message: error }, { status });
  }

  const body = await request.json();
  const { verification_id, decision, rejection_reason } = body;

  if (!verification_id || !['approved', 'rejected'].includes(decision)) {
    return NextResponse.json(
      { status: 'error', message: 'verification_id এবং decision (approved/rejected) আবশ্যক।' },
      { status: 400 }
    );
  }

  if (decision === 'rejected' && (!rejection_reason || !rejection_reason.trim())) {
    return NextResponse.json(
      { status: 'error', message: 'Reject করলে rejection_reason উল্লেখ করতে হবে।' },
      { status: 400 }
    );
  }

  const { data: verification, error: fetchError } = await supabaseAdmin
    .from('verifications')
    .select('id, provider_id, verification_type, status')
    .eq('id', verification_id)
    .single();

  if (fetchError || !verification) {
    return NextResponse.json(
      { status: 'error', message: fetchError?.message || 'Verification record পাওয়া যায়নি।' },
      { status: 404 }
    );
  }

  if (verification.status !== 'pending') {
    return NextResponse.json(
      { status: 'error', message: 'এই রিকোয়েস্টটি ইতিমধ্যে রিভিউ করা হয়েছে।' },
      { status: 400 }
    );
  }

  const { error: updateVerError } = await supabaseAdmin
    .from('verifications')
    .update({
      status: decision,
      reviewed_by: admin.id,
      reviewed_at: new Date().toISOString(),
      rejection_reason: decision === 'rejected' ? rejection_reason.trim() : null,
    })
    .eq('id', verification_id);

  if (updateVerError) {
    return NextResponse.json({ status: 'error', message: updateVerError.message }, { status: 500 });
  }

  if (decision === 'approved') {
    const { data: provider } = await supabaseAdmin
      .from('providers')
      .select('id, user_id, verification_level')
      .eq('id', verification.provider_id)
      .single();

    if (provider) {
      const levelMap: Record<string, number> = { phone: 1, identity: 2, skill: 3 };
      const targetLevel = Math.max(provider.verification_level, levelMap[verification.verification_type] || 1);

      await supabaseAdmin
        .from('providers')
        .update({
          verification_status: 'approved',
          verification_level: targetLevel,
        })
        .eq('id', provider.id);

      if (verification.verification_type === 'phone') {
        await supabaseAdmin
          .from('profiles')
          .update({ phone_verified: true })
          .eq('id', provider.user_id);
      }
    }
  }

  await supabaseAdmin.from('admin_logs').insert({
    admin_id: admin.id,
    action: `verification_${decision}`,
    target_type: 'verification',
    target_id: verification_id,
    reason: decision === 'rejected' ? rejection_reason.trim() : `${verification.verification_type} verified`,
  });

  return NextResponse.json({
    status: 'ok',
    message: `Verification সফলভাবে ${decision} করা হয়েছে।`,
  });
}