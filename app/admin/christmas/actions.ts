'use server';

import { revalidatePath } from 'next/cache';
import { createSupabaseSSR } from '@/lib/supabase-ssr';
import { requireAdmin } from '@/lib/dtk/server';

export type CancelReservationResult = { ok: true } | { ok: false; reason: 'session-ended' };

export async function cancelChristmasReservation(
  formData: FormData
): Promise<CancelReservationResult> {
  const reservationId = formData.get('reservationId');
  if (typeof reservationId !== 'string' || !reservationId) return { ok: true };

  // Next.js hides thrown messages in production, so return the denial as a value.
  try {
    await requireAdmin();
  } catch (e) {
    if (e instanceof Error && e.message === 'Not authorized') {
      return { ok: false, reason: 'session-ended' };
    }
    throw e;
  }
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
  return { ok: true };
}
