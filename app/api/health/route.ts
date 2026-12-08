import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase/admin';

export async function GET() {
  try {
    // A lightweight database check avoids calling the Auth Admin API for health probes.
    const { error } = await supabaseAdmin.from('areas').select('id').limit(1);

    if (error) {
      return NextResponse.json({ status: 'error', message: 'Database connection failed.' }, { status: 503 });
    }

    return NextResponse.json({
      status: 'ok',
      message: 'ShipBondhu database connection is healthy.',
    });
  } catch {
    return NextResponse.json(
      { status: 'error', message: 'Unexpected server error.' },
      { status: 503 }
    );
  }
}
