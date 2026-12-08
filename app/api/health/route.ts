import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';

export async function GET() {
  try {
    const { error } = await supabaseAdmin.auth.admin.listUsers({
      page: 1,
      perPage: 1,
    });

    if (error) {
      return NextResponse.json(
        { status: 'error', message: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      status: 'ok',
      message: 'ShipBondhu backend & Supabase connected successfully!',
    });
  } catch {
    return NextResponse.json(
      { status: 'error', message: 'Unexpected server error' },
      { status: 500 }
    );
  }
}