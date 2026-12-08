import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function GET() {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ status: 'error', message: 'Unauthorized' }, { status: 401 });
  }

  const { data: notifications, error } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(30);

  if (error) {
    return NextResponse.json({ status: 'error', message: error.message }, { status: 500 });
  }

  const unreadCount = (notifications || []).filter((n) => !n.is_read).length;

  return NextResponse.json({
    status: 'ok',
    unread_count: unreadCount,
    notifications,
  });
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ status: 'error', message: 'Unauthorized' }, { status: 401 });
  }

  const body = await request.json();

  if (body.mark_all === true) {
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', user.id)
      .eq('is_read', false);

    if (error) {
      return NextResponse.json({ status: 'error', message: error.message }, { status: 400 });
    }

    return NextResponse.json({ status: 'ok', message: 'সব নোটিফিকেশন পড়া হয়েছে হিসেবে চিহ্নিত করা হয়েছে।' });
  }

  if (!body.notification_id) {
    return NextResponse.json(
      { status: 'error', message: 'notification_id অথবা mark_all: true দিন।' },
      { status: 400 }
    );
  }

  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', body.notification_id)
    .eq('user_id', user.id);

  if (error) {
    return NextResponse.json({ status: 'error', message: error.message }, { status: 400 });
  }

  return NextResponse.json({ status: 'ok', message: 'নোটিফিকেশন পড়া হয়েছে।' });
}