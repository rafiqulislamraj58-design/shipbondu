import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const categoryId = searchParams.get('category_id');
  const areaId = searchParams.get('area_id');
  const onlyAvailable = searchParams.get('available') === 'true';

  let query = supabaseAdmin
    .from('providers')
    .select(`
      id,
      bio,
      skills,
      experience_years,
      categories,
      service_area_ids,
      availability,
      verification_level,
      average_rating,
      completed_count,
      profiles!inner (full_name, avatar_url, phone_verified)
    `)
    .eq('verification_status', 'approved')
    .eq('profiles.phone_verified', true)
    .order('average_rating', { ascending: false })
    .order('completed_count', { ascending: false })
    .limit(30);

  if (categoryId) {
    query = query.contains('categories', [categoryId]);
  }

  if (areaId) {
    query = query.contains('service_area_ids', [areaId]);
  }

  if (onlyAvailable) {
    query = query.eq('availability', 'available');
  }

  const { data: providers, error } = await query;

  if (error) {
    return NextResponse.json({ status: 'error', message: error.message }, { status: 500 });
  }

  // available প্রোভাইডারদের তালিকার উপরে রাখা
  const sorted = (providers || []).sort((a, b) => {
    if (a.availability === 'available' && b.availability !== 'available') return -1;
    if (a.availability !== 'available' && b.availability === 'available') return 1;
    return 0;
  });

  return NextResponse.json({
    status: 'ok',
    count: sorted.length,
    providers: sorted,
  });
}