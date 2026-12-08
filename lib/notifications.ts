import { supabaseAdmin } from '@/lib/supabase/admin';

interface SendNotificationInput {
  userId: string;
  title: string;
  body: string;
  type?: string;
  referenceId?: string | null;
}

export async function sendInAppNotification({
  userId,
  title,
  body,
  type = 'general',
  referenceId = null,
}: SendNotificationInput) {
  const { error } = await supabaseAdmin.from('notifications').insert({
    user_id: userId,
    title,
    body,
    type,
    reference_id: referenceId,
  });

  if (error) {
    console.error('Notification insert failed:', error.message);
  }
}