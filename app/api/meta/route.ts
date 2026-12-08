import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET() {
  const supabase = await createClient();

  const [areasRes, categoriesRes] = await Promise.all([
    supabase.from('areas').select('id, name_bn, name_en, parent_id').order('created_at'),
    supabase.from('categories').select('id, name_bn, name_en, description, extra_fields'),
  ]);

  if (areasRes.error || categoriesRes.error) {
    return NextResponse.json(
      {
        status: 'error',
        message: areasRes.error?.message || categoriesRes.error?.message,
      },
      { status: 500 }
    );
  }

  return NextResponse.json({
    status: 'ok',
    areas: areasRes.data,
    categories: categoriesRes.data,
  });
}