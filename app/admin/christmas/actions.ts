'use server';

import { revalidatePath } from 'next/cache';
import { createSupabaseSSR } from '@/lib/supabase-ssr';
import { requireAdmin } from '@/lib/dtk/server';

export async function cancelChristmasReservation(formData: FormData) {
  const reservationId = formData.get('reservationId');
  if (typeof reservationId !== 'string' || !reservationId) return;

  await requireAdmin();
  const supabase = await createSupabaseSSR();

  const { error } = await supabase.rpc('cancel_christmas_reservation', {
    p_reservation_id: reservationId,
  });

  if (error) {
    console.error('[Christmas Admin Cancel Error]', error);
    throw new Error('Unable to cancel this reservation.');
  }

  revalidatePath('/admin/christmas');
  revalidatePath('/christmas');
}
